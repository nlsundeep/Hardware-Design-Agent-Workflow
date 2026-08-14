import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { isInitialized, scaffoldWorkspace } from '../out/core/scaffold.js';

/**
 * scaffoldWorkspace is what makes the extension usable independently of the
 * agent monorepo: it copies the bundled skills/scripts/knowledge into a
 * fresh workspace. These tests prove it is non-destructive (never
 * overwrites an existing file) and idempotent (a second run is a no-op),
 * using a fake resources/ tree so they don't depend on the real repo layout.
 */

function makeFakeResources(root) {
  const res = path.join(root, 'resources');
  fs.mkdirSync(path.join(res, 'skills', 'hw-feature'), { recursive: true });
  fs.writeFileSync(path.join(res, 'skills', 'hw-feature', 'SKILL.md'), '# hw-feature bundled');
  fs.mkdirSync(path.join(res, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(res, 'scripts', 'hw_report.py'), '# bundled script');
  fs.mkdirSync(path.join(res, 'knowledge'), { recursive: true });
  fs.writeFileSync(path.join(res, 'knowledge', 'KNOWLEDGE_INDEX.md'), '# bundled knowledge');
  return res;
}

test('scaffoldWorkspace copies skills, scripts, and knowledge into an empty workspace', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hwsc-'));
  const resources = makeFakeResources(root);
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'hwsc-ws-'));

  assert.equal(isInitialized(workspace), false);
  const result = scaffoldWorkspace(resources, workspace);

  assert.equal(result.alreadyInitialized, false);
  assert.equal(result.skillsCopied, 1);
  assert.equal(result.scriptsCopied, 1);
  assert.equal(result.knowledgeCopied, true);
  assert.ok(fs.existsSync(path.join(workspace, '.claude', 'skills', 'hw-feature', 'SKILL.md')));
  assert.ok(fs.existsSync(path.join(workspace, 'scripts', 'hw_report.py')));
  assert.ok(fs.existsSync(path.join(workspace, 'knowledge', 'KNOWLEDGE_INDEX.md')));
  assert.equal(isInitialized(workspace), true);

  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(workspace, { recursive: true, force: true });
});

test('scaffoldWorkspace is a no-op once the workspace already has hw-feature', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hwsc-'));
  const resources = makeFakeResources(root);
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'hwsc-ws-'));

  const first = scaffoldWorkspace(resources, workspace);
  assert.equal(first.alreadyInitialized, false);

  const second = scaffoldWorkspace(resources, workspace);
  assert.equal(second.alreadyInitialized, true);
  assert.equal(second.skillsCopied, 0);

  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(workspace, { recursive: true, force: true });
});

test('scaffoldWorkspace never overwrites a pre-existing knowledge/ or script file', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hwsc-'));
  const resources = makeFakeResources(root);
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'hwsc-ws-'));

  // User already has a customized knowledge base and a same-named script —
  // scaffold must leave both untouched even though .claude/skills is absent.
  fs.mkdirSync(path.join(workspace, 'knowledge'), { recursive: true });
  fs.writeFileSync(path.join(workspace, 'knowledge', 'KNOWLEDGE_INDEX.md'), 'CUSTOM CONTENT');
  fs.mkdirSync(path.join(workspace, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(workspace, 'scripts', 'hw_report.py'), 'CUSTOM SCRIPT');

  const result = scaffoldWorkspace(resources, workspace);
  assert.equal(result.skillsCopied, 1);
  assert.equal(result.knowledgeCopied, false, 'existing knowledge/ dir is left alone');
  assert.equal(result.scriptsCopied, 0, 'existing script file is not overwritten');
  assert.equal(
    fs.readFileSync(path.join(workspace, 'knowledge', 'KNOWLEDGE_INDEX.md'), 'utf-8'),
    'CUSTOM CONTENT',
  );
  assert.equal(
    fs.readFileSync(path.join(workspace, 'scripts', 'hw_report.py'), 'utf-8'),
    'CUSTOM SCRIPT',
  );

  fs.rmSync(root, { recursive: true, force: true });
  fs.rmSync(workspace, { recursive: true, force: true });
});
