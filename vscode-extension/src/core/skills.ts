/**
 * Discovery and frontmatter parsing for the hw-* skill set under
 * .claude/skills/. Read-only; the skills remain the single source of truth.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface SkillMeta {
  name: string;
  description: string;
  skillPath: string;
}

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---/;

export function parseFrontmatter(text: string): { name: string; description: string } | null {
  const m = FRONTMATTER_RE.exec(text);
  if (!m) return null;
  const fields: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^(\w[\w-]*):\s*(.*)$/.exec(line);
    if (kv) fields[kv[1]] = kv[2].trim();
  }
  if (!fields['name']) return null;
  return { name: fields['name'], description: fields['description'] ?? '' };
}

export function listHwSkills(workspaceRoot: string): SkillMeta[] {
  const skillsDir = path.join(workspaceRoot, '.claude', 'skills');
  if (!fs.existsSync(skillsDir)) return [];
  const skills: SkillMeta[] = [];
  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith('hw-')) continue;
    const skillPath = path.join(skillsDir, entry.name, 'SKILL.md');
    if (!fs.existsSync(skillPath)) continue;
    const meta = parseFrontmatter(fs.readFileSync(skillPath, 'utf-8'));
    skills.push({
      name: meta?.name ?? entry.name,
      description: meta?.description ?? '',
      skillPath,
    });
  }
  return skills.sort((a, b) => a.name.localeCompare(b.name));
}
