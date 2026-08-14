import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { parseFrontmatter, listHwSkills } from '../out/core/skills.js';
import { featurePrompt, baselinePrompt, resumePrompt, shellQuote } from '../out/core/prompts.js';

test('frontmatter name and description parse', () => {
  const meta = parseFrontmatter('---\nname: hw-lint\ndescription: Run lint.\n---\n# Body');
  assert.deepEqual(meta, { name: 'hw-lint', description: 'Run lint.' });
});

test('missing frontmatter returns null', () => {
  assert.equal(parseFrontmatter('# Just a heading'), null);
});

test('listHwSkills finds only hw-* skills with SKILL.md', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hwskills-'));
  const mk = (name, content) => {
    const dir = path.join(root, '.claude', 'skills', name);
    fs.mkdirSync(dir, { recursive: true });
    if (content !== null) fs.writeFileSync(path.join(dir, 'SKILL.md'), content);
  };
  mk('hw-feature', '---\nname: hw-feature\ndescription: Orchestrator.\n---');
  mk('hw-lint', '---\nname: hw-lint\ndescription: Lint.\n---');
  mk('not-hw', '---\nname: not-hw\ndescription: Ignore.\n---');
  mk('hw-empty', null); // directory without SKILL.md

  const skills = listHwSkills(root);
  assert.deepEqual(skills.map((s) => s.name), ['hw-feature', 'hw-lint']);
  fs.rmSync(root, { recursive: true, force: true });
});

test('prompts point at skills and carry the target', () => {
  assert.equal(
    featurePrompt('Add WFI sleep', 'work', 'picorv32'),
    '/hw-feature Add WFI sleep Target IP repository: work/picorv32.',
  );
  assert.match(baselinePrompt('work', 'aes'), /^\/hw-ip-baseline .*work\/aes/);
  assert.match(resumePrompt('work/aes/AgenticWorkflow/x_REPORT.md'), /^\/hw-feature Resume/);
});

test('shellQuote survives single quotes', () => {
  assert.equal(shellQuote(`it's`), `'it'\\''s'`);
});
