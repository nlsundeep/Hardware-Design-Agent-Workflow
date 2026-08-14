import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { discoverIps, discoverSessions } from '../out/core/workspace.js';

/**
 * These tests exist to back up one specific claim: discovery is driven
 * entirely by the configurable workDir setting + path.join, never a
 * hardcoded "work/" (or any other) layout. Each test plants a workspace
 * root in a *different* shape than the agent repo's own convention to
 * prove nothing is coupled to that particular tree.
 */

function mkReport(dir, fileName, body) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, fileName), body);
}

const minimalReport = (title) =>
  [
    `# Feature Session Report: ${title}`,
    '| Field | Value |',
    '|---|---|',
    '| Mode | SUPERVISED |',
    '',
    '<!-- WORKFLOW:START ts=2026-01-01T00:00:00+00:00 -->',
    '## S0 Knowledge Check — PASS',
    '<!-- STAGE:S0:COMPLETE ts=2026-01-01T00:00:00+00:00 -->',
  ].join('\n');

test('discoverIps respects an arbitrary workDir name, not just "work"', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hwws-'));
  fs.mkdirSync(path.join(root, 'silicon-ips', 'ip-alpha'), { recursive: true });
  fs.mkdirSync(path.join(root, 'silicon-ips', 'ip-beta'), { recursive: true });
  fs.writeFileSync(path.join(root, 'silicon-ips', 'ip-beta', 'IP_BASELINE.md'), '# baseline');
  // A same-named "work" dir must be ignored — proves no hardcoded fallback.
  fs.mkdirSync(path.join(root, 'work', 'decoy-ip'), { recursive: true });

  const ips = discoverIps(root, 'silicon-ips');
  assert.deepEqual(
    ips.map((i) => i.name),
    ['ip-alpha', 'ip-beta'],
  );
  assert.equal(ips[0].baselinePath, null);
  assert.match(ips[1].baselinePath, /IP_BASELINE\.md$/);
  fs.rmSync(root, { recursive: true, force: true });
});

test('discoverIps works when the workspace root itself is deeply nested', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hwws-'));
  const deepRoot = path.join(root, 'a', 'b', 'c', 'repo-checkout');
  fs.mkdirSync(path.join(deepRoot, 'work', 'someip'), { recursive: true });

  const ips = discoverIps(deepRoot, 'work');
  assert.deepEqual(ips.map((i) => i.name), ['someip']);
  fs.rmSync(root, { recursive: true, force: true });
});

test('discoverIps ignores dotfolders and returns [] for a missing workDir', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hwws-'));
  fs.mkdirSync(path.join(root, 'work', '.hidden'), { recursive: true });
  assert.deepEqual(discoverIps(root, 'work'), []);
  assert.deepEqual(discoverIps(root, 'does-not-exist'), []);
  fs.rmSync(root, { recursive: true, force: true });
});

test('discoverSessions finds both legacy flat reports and feature-folder reports', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hwws-'));
  const ipDir = path.join(root, 'nested', 'deep', 'ip-repo');
  const wf = path.join(ipDir, 'AgenticWorkflow');

  // Legacy convention: report file directly under AgenticWorkflow/.
  mkReport(wf, '2026-01-01_legacy-flat_REPORT.md', minimalReport('legacy'));

  // Current convention: one feature folder per report, with a sibling
  // executive summary — proves the "one folder deep" case is handled too.
  const featureDir = path.join(wf, '2026-02-02_new-feature');
  mkReport(featureDir, '2026-02-02_new-feature_REPORT.md', minimalReport('new feature'));
  fs.writeFileSync(path.join(featureDir, '2026-02-02_new-feature_SUMMARY.html'), '<html></html>');

  const sessions = discoverSessions(ipDir);
  assert.equal(sessions.length, 2);

  const flat = sessions.find((s) => s.feature === 'legacy-flat');
  assert.ok(flat, 'legacy flat report discovered');
  assert.equal(flat.summaryPath, null);

  const nested = sessions.find((s) => s.feature === 'new-feature');
  assert.ok(nested, 'feature-folder report discovered');
  assert.match(nested.summaryPath, /2026-02-02_new-feature_SUMMARY\.html$/);
  assert.equal(nested.info.stagesDone[0], 'S0');

  fs.rmSync(root, { recursive: true, force: true });
});

test('discoverSessions on an IP with no AgenticWorkflow/ returns []', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hwws-'));
  const ipDir = path.join(root, 'work', 'freshly-cloned-ip');
  fs.mkdirSync(ipDir, { recursive: true });
  assert.deepEqual(discoverSessions(ipDir), []);
  fs.rmSync(root, { recursive: true, force: true });
});
