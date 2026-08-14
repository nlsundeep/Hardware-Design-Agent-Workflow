#!/usr/bin/env node
/**
 * Mechanically syncs the canonical skills/scripts/knowledge from the agent
 * repo root into vscode-extension/resources/, so the packaged .vsix ships
 * a self-contained copy the extension can scaffold into any workspace.
 *
 * The repo root stays the single source of truth: this script only copies
 * files verbatim, never transforms or duplicates them by hand. resources/
 * is regenerated on every build/package and is not committed (see
 * .gitignore) — same treatment as out/.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const extensionRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const repoRoot = path.dirname(extensionRoot);
const resourcesDir = path.join(extensionRoot, 'resources');

function copyDir(src, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function copyHwSkills(src, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith('hw-')) continue;
    copyDir(path.join(src, entry.name), path.join(dest, entry.name));
  }
}

copyHwSkills(path.join(repoRoot, '.claude', 'skills'), path.join(resourcesDir, 'skills'));
copyDir(path.join(repoRoot, 'scripts'), path.join(resourcesDir, 'scripts'));
copyDir(path.join(repoRoot, 'knowledge'), path.join(resourcesDir, 'knowledge'));

fs.mkdirSync(resourcesDir, { recursive: true });
fs.copyFileSync(
  path.join(repoRoot, 'examples', 'hw-agent.config.json'),
  path.join(resourcesDir, 'hw-agent.config.example.json'),
);

console.log(`Synced resources/ from ${repoRoot} into ${resourcesDir}`);
