import * as vscode from 'vscode';
import { shellQuote } from './core/prompts';

/**
 * Dispatch a workflow prompt to the configured agent interface.
 * The prompt itself is harness-neutral (slash + skill name).
 */
export async function launchAgent(prompt: string, title: string, workspaceRoot: string): Promise<void> {
  const cfg = vscode.workspace.getConfiguration('hwDesignAgent');
  const mode = cfg.get<string>('interface', 'claude-terminal');

  if (mode === 'copilot-chat') {
    await vscode.commands.executeCommand('workbench.action.chat.open', { query: prompt });
    return;
  }

  if (mode === 'clipboard') {
    await vscode.env.clipboard.writeText(prompt);
    vscode.window.showInformationMessage(`HW Agent prompt copied to clipboard: ${title}`);
    return;
  }

  // Default: a fresh Claude Code CLI session in an integrated terminal.
  // One terminal per launch — an agent session is interactive and gated,
  // so we never inject text into an existing session.
  const claudeCommand = cfg.get<string>('claudeCommand', 'claude');
  const terminal = vscode.window.createTerminal({
    name: `HW Agent: ${title}`,
    cwd: workspaceRoot,
  });
  terminal.show();
  terminal.sendText(`${claudeCommand} ${shellQuote(prompt)}`, true);
}
