import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeReport,
  describePosition,
  parseHeaderFields,
  parseReportName,
  parseSectionHeadings,
} from '../out/core/report.js';

test('empty report is in progress with no stages', () => {
  const info = analyzeReport('# Report\n');
  assert.equal(info.state, 'IN-PROGRESS');
  assert.equal(info.lastStage, null);
  assert.deepEqual(info.stagesDone, []);
  assert.equal(info.hasStart, false);
});

test('stage markers accumulate and last stage wins', () => {
  const text = [
    '<!-- WORKFLOW:START ts="2026-08-14" -->',
    '## S0 Knowledge Check',
    '<!-- STAGE:S0:COMPLETE ts="2026-08-14" -->',
    '## S7.slice1 Modification',
    '<!-- STAGE:S7.slice1:COMPLETE ts="2026-08-14" -->',
  ].join('\n');
  const info = analyzeReport(text);
  assert.equal(info.state, 'IN-PROGRESS');
  assert.equal(info.hasStart, true);
  assert.deepEqual(info.stagesDone, ['S0', 'S7.slice1']);
  assert.equal(info.lastStage, 'S7.slice1');
});

test('mid-flight section after last marker is detected', () => {
  const text = [
    '<!-- STAGE:S6:COMPLETE -->',
    '## S7.slice1 Modification (mid-flight)',
    'partial content, session died here',
  ].join('\n');
  const info = analyzeReport(text);
  assert.deepEqual(info.midflightSections, ['S7.slice1']);
  assert.match(describePosition(info), /S6 done, S7\.slice1 mid-flight/);
});

test('terminal markers set the state', () => {
  assert.equal(analyzeReport('<!-- WORKFLOW:COMPLETE -->').state, 'COMPLETE');
  assert.equal(analyzeReport('<!-- WORKFLOW:ABANDONED reason="x" -->').state, 'ABANDONED');
});

test('pending job = SUBMITTED without HARVESTED; harvest closes it', () => {
  const submitted =
    '<!-- JOB:S8.slice2:t1:SUBMITTED job_id="lsf.123" check="bjobs 123" -->';
  let info = analyzeReport(submitted);
  assert.equal(info.pendingJobs.length, 1);
  assert.equal(info.pendingJobs[0].attrs.job_id, 'lsf.123');
  assert.match(describePosition(info), /1 pending job/);

  info = analyzeReport(
    submitted + '\n<!-- JOB:S8.slice2:t1:HARVESTED result="PASS" -->',
  );
  assert.equal(info.pendingJobs.length, 0);
});

test('stage markers keep unquoted hw_report.py timestamps', () => {
  const info = analyzeReport('<!-- STAGE:S0:COMPLETE ts=2026-07-19T22:37:07+05:30 -->');
  assert.deepEqual(info.stageMarkers, [{ stage: 'S0', ts: '2026-07-19T22:37:07+05:30' }]);
});

test('section headings split title / status text / status token', () => {
  const text = [
    '## S8 (slice 2) Verification — PASS (after S10 debug loop, 5 iterations)',
    '## S11 Signoff — profile [lint, synth] — PASS',
    '## Final Roll-up — 2026-07-19 23:36 IST',
  ].join('\n');
  const [s8, s11, rollup] = parseSectionHeadings(text);
  assert.equal(s8.title, 'S8 (slice 2) Verification');
  assert.equal(s8.status, 'PASS');
  assert.equal(s11.title, 'S11 Signoff');
  assert.equal(s11.status, 'PASS');
  assert.equal(rollup.status, 'INFO');
});

test('header field table parses, skipping separators', () => {
  const text = [
    '# Feature Session Report: x',
    '| Field | Value |',
    '|---|---|',
    '| IP / repo | aes (`work/aes`) |',
    '| Mode | SUPERVISED |',
    '',
    '## S0 Knowledge Check — PASS',
    '| not | parsed |',
  ].join('\n');
  assert.deepEqual(parseHeaderFields(text), [
    { field: 'IP / repo', value: 'aes (`work/aes`)' },
    { field: 'Mode', value: 'SUPERVISED' },
  ]);
});

test('report filename parses to date + feature slug', () => {
  assert.deepEqual(parseReportName('2026-08-14_wfi-sleep_REPORT.md'), {
    date: '2026-08-14',
    feature: 'wfi-sleep',
  });
  assert.equal(parseReportName('IP_BASELINE.md'), null);
});
