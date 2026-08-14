import * as crypto from 'node:crypto';
import * as vscode from 'vscode';
import { discoverIps, discoverSessions } from '../core/workspace';
import { DashboardData, renderDashboardHtml } from './dashboardHtml';

interface DashboardMessage {
  type: 'openReport' | 'openSummary' | 'resume' | 'runFeature' | 'baseline' | 'refresh';
  path?: string;
  ip?: string;
}

/** Singleton webview panel showing all IPs, sessions, and stage detail. */
export class DashboardPanel {
  private static current: DashboardPanel | undefined;
  private readonly disposables: vscode.Disposable[] = [];

  static show(workspaceRoot: string, focusReportPath?: string): void {
    if (DashboardPanel.current) {
      DashboardPanel.current.focusReportPath = focusReportPath;
      DashboardPanel.current.panel.reveal();
      DashboardPanel.current.render();
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      'hwAgent.dashboard',
      'HW Agent Dashboard',
      vscode.ViewColumn.One,
      { enableScripts: true, retainContextWhenHidden: true },
    );
    DashboardPanel.current = new DashboardPanel(panel, workspaceRoot, focusReportPath);
  }

  static refreshIfOpen(): void {
    DashboardPanel.current?.render();
  }

  private constructor(
    private readonly panel: vscode.WebviewPanel,
    private readonly workspaceRoot: string,
    private focusReportPath: string | undefined,
  ) {
    this.panel.iconPath = new vscode.ThemeIcon('circuit-board');
    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
    this.panel.webview.onDidReceiveMessage(
      (msg: DashboardMessage) => void this.onMessage(msg),
      null,
      this.disposables,
    );
    this.render();
  }

  private workDir(): string {
    return vscode.workspace.getConfiguration('hwDesignAgent').get<string>('workDir', 'work');
  }

  private collect(): DashboardData {
    const workDir = this.workDir();
    return {
      generatedAt: new Date().toLocaleString(),
      workDir,
      ips: discoverIps(this.workspaceRoot, workDir).map((ip) => ({
        ip,
        sessions: discoverSessions(ip.ipDir),
      })),
    };
  }

  private render(): void {
    const nonce = crypto.randomBytes(16).toString('base64');
    this.panel.webview.html = renderDashboardHtml(
      this.collect(),
      this.panel.webview.cspSource,
      nonce,
      this.focusReportPath,
    );
  }

  private async onMessage(msg: DashboardMessage): Promise<void> {
    switch (msg.type) {
      case 'openReport':
        if (msg.path) await vscode.window.showTextDocument(vscode.Uri.file(msg.path));
        break;
      case 'openSummary':
        if (msg.path) await vscode.env.openExternal(vscode.Uri.file(msg.path));
        break;
      case 'resume':
        if (msg.path) await vscode.commands.executeCommand('hwAgent.resumeSession', msg.path);
        break;
      case 'runFeature':
        await vscode.commands.executeCommand('hwAgent.runFeature', msg.ip);
        break;
      case 'baseline':
        await vscode.commands.executeCommand('hwAgent.baselineIp', msg.ip);
        break;
      case 'refresh':
        this.render();
        break;
    }
  }

  private dispose(): void {
    DashboardPanel.current = undefined;
    for (const d of this.disposables.splice(0)) d.dispose();
  }
}
