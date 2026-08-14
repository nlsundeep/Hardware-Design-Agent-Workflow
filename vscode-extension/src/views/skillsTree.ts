import * as vscode from 'vscode';
import { listHwSkills, SkillMeta } from '../core/skills';

export class SkillNode extends vscode.TreeItem {
  constructor(public readonly skill: SkillMeta) {
    super(skill.name, vscode.TreeItemCollapsibleState.None);
    this.iconPath = new vscode.ThemeIcon(
      skill.name === 'hw-feature' ? 'rocket' : skill.name === 'hw-validator' ? 'shield' : 'tools',
    );
    this.description = skill.name === 'hw-feature' ? 'orchestrator' : '';
    this.tooltip = new vscode.MarkdownString(skill.description);
    this.command = {
      command: 'vscode.open',
      title: 'Open Skill',
      arguments: [vscode.Uri.file(skill.skillPath)],
    };
  }
}

export class SkillsTreeProvider implements vscode.TreeDataProvider<SkillNode> {
  private readonly emitter = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.emitter.event;

  constructor(private readonly workspaceRoot: string) {}

  refresh(): void {
    this.emitter.fire();
  }

  getTreeItem(node: SkillNode): vscode.TreeItem {
    return node;
  }

  getChildren(node?: SkillNode): SkillNode[] {
    if (node) return [];
    const skills = listHwSkills(this.workspaceRoot);
    // Orchestrator first, then support/stage skills alphabetically.
    return skills
      .sort((a, b) =>
        (a.name === 'hw-feature' ? -1 : b.name === 'hw-feature' ? 1 : a.name.localeCompare(b.name)),
      )
      .map((s) => new SkillNode(s));
  }
}
