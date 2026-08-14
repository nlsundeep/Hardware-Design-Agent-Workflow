import * as path from 'node:path';
import * as vscode from 'vscode';
import { discoverIps, discoverSessions, IpEntry, SessionEntry } from '../core/workspace';

export class IpNode extends vscode.TreeItem {
  constructor(public readonly ip: IpEntry) {
    super(ip.name, vscode.TreeItemCollapsibleState.Expanded);
    this.contextValue = ip.baselinePath ? 'ip-baselined' : 'ip';
    this.iconPath = new vscode.ThemeIcon('circuit-board');
    this.description = ip.baselinePath ? 'baselined' : 'no baseline';
    this.tooltip = ip.ipDir;
  }
}

export class SessionNode extends vscode.TreeItem {
  constructor(public readonly session: SessionEntry, public readonly ip: IpEntry) {
    super(session.feature, vscode.TreeItemCollapsibleState.None);
    const s = session.info.state;
    this.description = `${session.date} · ${session.position}`;
    this.iconPath = new vscode.ThemeIcon(
      s === 'COMPLETE' ? 'pass' : s === 'ABANDONED' ? 'circle-slash' : 'sync',
    );
    this.contextValue =
      `session-${s === 'IN-PROGRESS' ? 'inprogress' : s.toLowerCase()}` +
      (session.summaryPath ? '-summary' : '');
    this.tooltip = session.reportPath;
    this.command = {
      command: 'vscode.open',
      title: 'Open Session Report',
      arguments: [vscode.Uri.file(session.reportPath)],
    };
  }
}

type Node = IpNode | SessionNode;

export class SessionsTreeProvider implements vscode.TreeDataProvider<Node> {
  private readonly emitter = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly workspaceRoot: string) {}

  refresh(): void {
    this.emitter.fire();
  }

  private workDir(): string {
    return vscode.workspace.getConfiguration('hwDesignAgent').get<string>('workDir', 'work');
  }

  getTreeItem(node: Node): vscode.TreeItem {
    return node;
  }

  getChildren(node?: Node): Node[] {
    if (!node) {
      const ips = discoverIps(this.workspaceRoot, this.workDir());
      if (ips.length === 0) {
        const empty = new vscode.TreeItem(
          `No IPs found under ${this.workDir()}/ — clone a target repo there`,
        );
        empty.iconPath = new vscode.ThemeIcon('info');
        return [empty as Node];
      }
      return ips.map((ip) => new IpNode(ip));
    }
    if (node instanceof IpNode) {
      return discoverSessions(node.ip.ipDir).map((s) => new SessionNode(s, node.ip));
    }
    return [];
  }

  relativeToRoot(absPath: string): string {
    return path.relative(this.workspaceRoot, absPath);
  }
}
