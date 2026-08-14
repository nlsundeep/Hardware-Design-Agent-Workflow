/**
 * Copies the bundled hw-* skills, scripts, and knowledge templates
 * (packaged under resources/ at build time — see scripts/sync-resources.mjs)
 * into a workspace that doesn't have them yet, so the extension works in
 * any folder without a separate clone of the agent repo.
 *
 * Never overwrites a file that already exists — a workspace that has
 * already been scaffolded (or the agent repo itself, opened directly)
 * is left untouched.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface ScaffoldResult {
  alreadyInitialized: boolean;
  skillsCopied: number;
  scriptsCopied: number;
  knowledgeCopied: boolean;
}

function copyMissing(src: string, dest: string): number {
  let copied = 0;
  if (!fs.existsSync(src)) return copied;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(destPath, { recursive: true });
      copied += copyMissing(srcPath, destPath);
    } else if (!fs.existsSync(destPath)) {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.copyFileSync(srcPath, destPath);
      copied += 1;
    }
  }
  return copied;
}

function copyDirIfAbsent(src: string, dest: string): boolean {
  if (!fs.existsSync(src) || fs.existsSync(dest)) return false;
  fs.mkdirSync(dest, { recursive: true });
  copyMissing(src, dest);
  return true;
}

export function isInitialized(workspaceRoot: string): boolean {
  return fs.existsSync(path.join(workspaceRoot, '.claude', 'skills', 'hw-feature', 'SKILL.md'));
}

/** resourcesDir is the extension's bundled resources/ folder (packaged in the .vsix). */
export function scaffoldWorkspace(resourcesDir: string, workspaceRoot: string): ScaffoldResult {
  if (isInitialized(workspaceRoot)) {
    return { alreadyInitialized: true, skillsCopied: 0, scriptsCopied: 0, knowledgeCopied: false };
  }

  const skillsCopied = copyMissing(
    path.join(resourcesDir, 'skills'),
    path.join(workspaceRoot, '.claude', 'skills'),
  );
  const scriptsCopied = copyMissing(
    path.join(resourcesDir, 'scripts'),
    path.join(workspaceRoot, 'scripts'),
  );
  const knowledgeCopied = copyDirIfAbsent(
    path.join(resourcesDir, 'knowledge'),
    path.join(workspaceRoot, 'knowledge'),
  );

  return { alreadyInitialized: false, skillsCopied, scriptsCopied, knowledgeCopied };
}
