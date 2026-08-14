/**
 * Session-report marker parsing.
 *
 * Mirrors the marker grammar owned by scripts/hw_report.py (the single
 * writer of these markers). This module only READS report state — the
 * extension never writes markers or report content.
 */

const MARKER_RE = /<!--\s*(WORKFLOW:[A-Z]+|STAGE:[A-Za-z0-9._]+:[A-Z]+)([^>]*?)-->/g;
const JOB_RE = /<!--\s*JOB:([A-Za-z0-9._]+):([A-Za-z0-9_-]+):(SUBMITTED|HARVESTED)([^>]*?)-->/g;
const ATTR_RE = /(\w+)="([^"]*)"/g;
const SECTION_RE = /^## +(S[0-9]+[a-z]?[^ ]*) /gm;
const REPORT_NAME_RE = /^(\d{4}-\d{2}-\d{2})_(.+)_REPORT\.md$/;

export type ReportState = 'COMPLETE' | 'ABANDONED' | 'IN-PROGRESS';

export interface JobTicket {
  stage: string;
  ticket: string;
  state: 'SUBMITTED' | 'HARVESTED';
  attrs: Record<string, string>;
}

export interface StageMarker {
  stage: string;
  ts: string | null;
}

export interface ReportInfo {
  state: ReportState;
  lastStage: string | null;
  stagesDone: string[];
  stageMarkers: StageMarker[];
  midflightSections: string[];
  pendingJobs: JobTicket[];
  hasStart: boolean;
}

/** hw_report.py writes `ts=<iso>` unquoted; tolerate quoted too. */
function extractTs(attrText: string): string | null {
  const m = /ts="?([^\s">]+)"?/.exec(attrText);
  return m ? m[1] : null;
}

export function analyzeReport(text: string): ReportInfo {
  const markers = [...text.matchAll(MARKER_RE)];
  const terminal = markers
    .map((m) => m[1])
    .find((k) => k === 'WORKFLOW:COMPLETE' || k === 'WORKFLOW:ABANDONED');
  const stageMarkers = markers
    .filter((m) => m[1].startsWith('STAGE:'))
    .map((m) => ({ stage: m[1].split(':')[1], ts: extractTs(m[2]) }));
  const stagesDone = stageMarkers.map((m) => m.stage);
  const last = markers[markers.length - 1];
  const lastEnd = last ? (last.index ?? 0) + last[0].length : 0;
  const midflightSections = [...text.slice(lastEnd).matchAll(SECTION_RE)].map((m) => m[1]);

  const jobs = new Map<string, JobTicket>();
  for (const m of text.matchAll(JOB_RE)) {
    const key = `${m[1]}:${m[2]}`;
    const job = jobs.get(key) ?? { stage: m[1], ticket: m[2], state: 'SUBMITTED', attrs: {} };
    const attrs = { ...job.attrs, ...Object.fromEntries([...m[4].matchAll(ATTR_RE)].map((a) => [a[1], a[2]])) };
    jobs.set(key, { ...job, state: m[3] as JobTicket['state'], attrs });
  }
  const pendingJobs = [...jobs.values()].filter((j) => j.state === 'SUBMITTED');

  return {
    state: terminal ? (terminal.split(':')[1] as ReportState) : 'IN-PROGRESS',
    lastStage: stagesDone.length > 0 ? stagesDone[stagesDone.length - 1] : null,
    stagesDone,
    stageMarkers,
    midflightSections,
    pendingJobs,
    hasStart: markers.some((m) => m[1].startsWith('WORKFLOW:START')),
  };
}

export interface ReportIdentity {
  date: string;
  feature: string;
}

export function parseReportName(fileName: string): ReportIdentity | null {
  const m = REPORT_NAME_RE.exec(fileName);
  return m ? { date: m[1], feature: m[2] } : null;
}

export type SectionStatus = 'PASS' | 'FAIL' | 'PARTIAL' | 'SKIPPED' | 'BLOCKED' | 'N-A' | 'INFO';

export interface SectionHeading {
  title: string;
  statusText: string;
  status: SectionStatus;
}

const STATUS_TOKEN_RE = /\b(PASS|FAIL|PARTIAL|SKIPPED|BLOCKED|N-A)\b/;

/**
 * Parse the report's `## <stage title> — <status>` section headings, e.g.
 * "## S8 (slice 2) Verification — PASS (after S10 debug loop, 5 iterations)".
 */
export function parseSectionHeadings(text: string): SectionHeading[] {
  const headings: SectionHeading[] = [];
  for (const m of text.matchAll(/^## +(.+)$/gm)) {
    const line = m[1].trim();
    const sep = line.indexOf(' — ');
    const title = sep >= 0 ? line.slice(0, sep).trim() : line;
    const statusText = sep >= 0 ? line.slice(sep + 3).trim() : '';
    const token = STATUS_TOKEN_RE.exec(statusText);
    headings.push({
      title,
      statusText,
      status: (token ? token[1] : 'INFO') as SectionStatus,
    });
  }
  return headings;
}

/**
 * Parse the report header `| Field | Value |` table (everything before the
 * first `## ` heading). Returns fields in document order.
 */
export function parseHeaderFields(text: string): Array<{ field: string; value: string }> {
  const firstSection = text.search(/^## /m);
  const head = firstSection >= 0 ? text.slice(0, firstSection) : text;
  const fields: Array<{ field: string; value: string }> = [];
  for (const m of head.matchAll(/^\| *([^|]+?) *\| *(.*?) *\|$/gm)) {
    const field = m[1].trim();
    if (field === 'Field' || /^-+$/.test(field)) continue;
    fields.push({ field, value: m[2].trim() });
  }
  return fields;
}

/** Human-readable position label for a session, e.g. "in progress · S7.slice1 done, S8 mid-flight". */
export function describePosition(info: ReportInfo): string {
  if (info.state === 'COMPLETE') return 'complete';
  if (info.state === 'ABANDONED') return 'abandoned';
  const parts: string[] = [];
  parts.push(info.lastStage ? `${info.lastStage} done` : 'not started');
  if (info.midflightSections.length > 0) {
    parts.push(`${info.midflightSections[info.midflightSections.length - 1]} mid-flight`);
  }
  if (info.pendingJobs.length > 0) {
    parts.push(`${info.pendingJobs.length} pending job${info.pendingJobs.length > 1 ? 's' : ''}`);
  }
  return `in progress · ${parts.join(', ')}`;
}
