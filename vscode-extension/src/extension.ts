import * as path from 'node:path';
import * as vscode from 'vscode';
import { baselinePrompt, featurePrompt, resumePrompt } from './core/prompts';
import { isInitialized, scaffoldWorkspace } from './core/scaffold';
import { discoverIps } from './core/workspace';
import { launchAgent } from './launcher';
import { DashboardPanel } from './views/dashboard';
import { IpNode, SessionNode, SessionsTreeProvider } from './views/sessionsTree';
import { SkillsTreeProvider } from './views/skillsTree';

function workspaceRoot(): string | undefined {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
}

function workDir(): string {
  return vscode.workspace.getConfiguration('hwDesignAgent').get<string>('workDir', 'work');
}

async function pickIp(root: string, placeHolder: string): Promise<string | undefined> {
  const ips = discoverIps(root, workDir());
  if (ips.length === 0) {
    vscode.window.showWarningMessage(
      `No IP repositories found under ${workDir()}/. Clone the target IP there first.`,
    );
    return undefined;
  }
  const picked = await vscode.window.showQuickPick(
    ips.map((ip) => ({
      label: ip.name,
      description: ip.baselinePath ? 'baselined' : 'no baseline',
    })),
    { placeHolder },
  );
  return picked?.label;
}

async function runInitWorkspace(context: vscode.ExtensionContext, root: string): Promise<boolean> {
  const resourcesDir = path.join(context.extensionPath, 'resources');
  const result = scaffoldWorkspace(resourcesDir, root);
  if (result.alreadyInitialized) {
    vscode.window.showInformationMessage('Hardware Design Agent skills are already present in this workspace.');
    return false;
  }
  const parts = [`${result.skillsCopied} skill file(s)`, `${result.scriptsCopied} script(s)`];
  if (result.knowledgeCopied) parts.push('knowledge templates');
  vscode.window.showInformationMessage(`Hardware Design Agent initialized: copied ${parts.join(', ')} into this workspace.`);
  return true;
}

export function activate(context: vscode.ExtensionContext): void {
  const root = workspaceRoot();
  if (!root) return;

  const sessions = new SessionsTreeProvider(root);
  const skills = new SkillsTreeProvider(root);
  context.subscriptions.push(
    vscode.window.registerTreeDataProvider('hwAgent.sessions', sessions),
    vscode.window.registerTreeDataProvider('hwAgent.skills', skills),
  );

  if (!isInitialized(root)) {
    void vscode.window
      .showInformationMessage(
        'Hardware Design Agent skills were not found in this workspace. Initialize them now?',
        'Initialize',
      )
      .then(async (choice) => {
        if (choice !== 'Initialize') return;
        if (await runInitWorkspace(context, root)) {
          skills.refresh();
        }
      });
  }

  // Refresh trees when reports or baselines change on disk.
  const watcher = vscode.workspace.createFileSystemWatcher(
    new vscode.RelativePattern(root, '{**/AgenticWorkflow/**/*_REPORT.md,**/IP_BASELINE.md}'),
  );
  for (const event of [watcher.onDidCreate, watcher.onDidChange, watcher.onDidDelete]) {
    context.subscriptions.push(
      event(() => {
        sessions.refresh();
        DashboardPanel.refreshIfOpen();
      }),
    );
  }
  context.subscriptions.push(watcher);

  context.subscriptions.push(
    vscode.commands.registerCommand('hwAgent.refresh', () => {
      sessions.refresh();
      skills.refresh();
    }),

    vscode.commands.registerCommand('hwAgent.initWorkspace', async () => {
      if (await runInitWorkspace(context, root)) {
        skills.refresh();
      }
    }),

    vscode.commands.registerCommand('hwAgent.showDashboard', (node?: SessionNode) => {
      DashboardPanel.show(root, node instanceof SessionNode ? node.session.reportPath : undefined);
    }),

    vscode.commands.registerCommand('hwAgent.runFeature', async (node?: IpNode | string) => {
      const ip = node instanceof IpNode
        ? node.ip.name
        : typeof node === 'string'
          ? node
          : await pickIp(root, 'Target IP repository for the feature workflow');
      if (!ip) return;
      const request = await vscode.window.showInputBox({
        prompt: `Feature request for ${ip} (runs /hw-feature in SUPERVISED mode)`,
        placeHolder: 'e.g. Add a WFI sleep mode with wake-on-interrupt',
        ignoreFocusOut: true,
      });
      if (!request?.trim()) return;
      await launchAgent(featurePrompt(request, workDir(), ip), `${ip} feature`, root);
    }),

    vscode.commands.registerCommand('hwAgent.baselineIp', async (node?: IpNode | string) => {
      const ip = node instanceof IpNode
        ? node.ip.name
        : typeof node === 'string'
          ? node
          : await pickIp(root, 'IP repository to baseline');
      if (!ip) return;
      await launchAgent(baselinePrompt(workDir(), ip), `${ip} baseline`, root);
    }),

    vscode.commands.registerCommand('hwAgent.resumeSession', async (node?: SessionNode | string) => {
      const reportPath = node instanceof SessionNode
        ? node.session.reportPath
        : typeof node === 'string'
          ? node
          : undefined;
      if (!reportPath) return;
      const rel = sessions.relativeToRoot(reportPath);
      await launchAgent(resumePrompt(rel), `resume ${rel.split('/').pop() ?? rel}`, root);
    }),

    vscode.commands.registerCommand('hwAgent.openSummary', async (node?: SessionNode) => {
      if (node instanceof SessionNode && node.session.summaryPath) {
        await vscode.env.openExternal(vscode.Uri.file(node.session.summaryPath));
      }
    }),

    vscode.commands.registerCommand('hwAgent.openBaseline', async (node?: IpNode) => {
      if (node instanceof IpNode && node.ip.baselinePath) {
        await vscode.window.showTextDocument(vscode.Uri.file(node.ip.baselinePath));
      }
    }),

    vscode.commands.registerCommand('hwAgent.openReport', async (reportPath?: string) => {
      if (reportPath) await vscode.window.showTextDocument(vscode.Uri.file(reportPath));
    }),
  );
}

export function deactivate(): void {}
