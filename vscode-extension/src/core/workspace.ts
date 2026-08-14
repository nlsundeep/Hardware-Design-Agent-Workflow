/**
 * Read-only discovery of IPs (work/<ip>/) and their AgenticWorkflow
 * session reports. Report locations follow scripts/hw_report.py:
 * AgenticWorkflow/*_REPORT.md (legacy) and AgenticWorkflow/<folder>/*_REPORT.md.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  analyzeReport,
  describePosition,
  parseHeaderFields,
  parseReportName,
  parseSectionHeadings,
  ReportInfo,
  SectionHeading,
} from './report';

export interface IpEntry {
  name: string;
  ipDir: string;
  baselinePath: string | null;
}

export interface SessionEntry {
  feature: string;
  date: string;
  reportPath: string;
  summaryPath: string | null;
  info: ReportInfo;
  position: string;
  headerFields: Array<{ field: string; value: string }>;
  sections: SectionHeading[];
}

export function discoverIps(workspaceRoot: string, workDir: string): IpEntry[] {
  const root = path.join(workspaceRoot, workDir);
  if (!fs.existsSync(root)) return [];
  const ips: IpEntry[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const ipDir = path.join(root, entry.name);
    const baseline = path.join(ipDir, 'IP_BASELINE.md');
    ips.push({
      name: entry.name,
      ipDir,
      baselinePath: fs.existsSync(baseline) ? baseline : null,
    });
  }
  return ips.sort((a, b) => a.name.localeCompare(b.name));
}

function findReportFiles(wfDir: string): string[] {
  if (!fs.existsSync(wfDir)) return [];
  const reports: string[] = [];
  for (const entry of fs.readdirSync(wfDir, { withFileTypes: true })) {
    const p = path.join(wfDir, entry.name);
    if (entry.isFile() && entry.name.endsWith('_REPORT.md')) {
      reports.push(p);
    } else if (entry.isDirectory()) {
      for (const inner of fs.readdirSync(p)) {
        if (inner.endsWith('_REPORT.md')) reports.push(path.join(p, inner));
      }
    }
  }
  return reports.sort();
}

function findSummary(reportPath: string): string | null {
  const dir = path.dirname(reportPath);
  const base = path.basename(reportPath).replace(/_REPORT\.md$/, '_SUMMARY.html');
  const candidate = path.join(dir, base);
  return fs.existsSync(candidate) ? candidate : null;
}

export function discoverSessions(ipDir: string): SessionEntry[] {
  const sessions: SessionEntry[] = [];
  for (const reportPath of findReportFiles(path.join(ipDir, 'AgenticWorkflow'))) {
    const identity = parseReportName(path.basename(reportPath));
    let text: string;
    try {
      text = fs.readFileSync(reportPath, 'utf-8');
    } catch {
      continue; // unreadable report — skip rather than crash the tree
    }
    const info = analyzeReport(text);
    sessions.push({
      feature: identity?.feature ?? path.basename(reportPath),
      date: identity?.date ?? '',
      reportPath,
      summaryPath: findSummary(reportPath),
      info,
      position: describePosition(info),
      headerFields: parseHeaderFields(text),
      sections: parseSectionHeadings(text),
    });
  }
  // Newest first, in-progress before terminal states.
  return sessions.sort((a, b) => {
    const aActive = a.info.state === 'IN-PROGRESS' ? 0 : 1;
    const bActive = b.info.state === 'IN-PROGRESS' ? 0 : 1;
    return aActive - bActive || b.date.localeCompare(a.date) || a.feature.localeCompare(b.feature);
  });
}
