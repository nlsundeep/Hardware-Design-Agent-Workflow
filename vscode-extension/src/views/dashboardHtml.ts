import { SectionStatus } from '../core/report';
import { IpEntry, SessionEntry } from '../core/workspace';

export interface DashboardData {
  generatedAt: string;
  workDir: string;
  ips: Array<{ ip: IpEntry; sessions: SessionEntry[] }>;
}

function statusColorVar(status: SectionStatus): string {
  switch (status) {
    case 'PASS':
      return 'var(--vscode-testing-iconPassed, #2ea043)';
    case 'FAIL':
      return 'var(--vscode-testing-iconFailed, #f85149)';
    case 'PARTIAL':
    case 'BLOCKED':
      return 'var(--vscode-editorWarning-foreground, #d29922)';
    case 'SKIPPED':
    case 'N-A':
      return 'var(--vscode-descriptionForeground, #8b949e)';
    default:
      return 'var(--vscode-charts-blue, #58a6ff)';
  }
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stateBadge(state: string): string {
  const color =
    state === 'COMPLETE'
      ? 'var(--vscode-testing-iconPassed, #2ea043)'
      : state === 'ABANDONED'
        ? 'var(--vscode-descriptionForeground, #8b949e)'
        : 'var(--vscode-charts-blue, #58a6ff)';
  const label = state === 'IN-PROGRESS' ? 'IN PROGRESS' : state;
  return `<span class="badge" style="--badge:${color}">${esc(label)}</span>`;
}

function stageChips(session: SessionEntry): string {
  const done = new Set(session.info.stagesDone);
  const chips = session.sections
    .filter((s) => /^(S\d|W\b|Final)/.test(s.title))
    .map((s) => {
      const color = statusColorVar(s.status);
      return `<span class="chip" style="--chip:${color}" title="${esc(s.statusText || s.title)}">${esc(s.title)}<b>${esc(s.status === 'INFO' ? '' : s.status)}</b></span>`;
    });
  for (const mid of session.info.midflightSections) {
    if (![...done].includes(mid)) {
      chips.push(
        `<span class="chip midflight" title="section appended, stage-exit gate not passed">${esc(mid)}<b>MID-FLIGHT</b></span>`,
      );
    }
  }
  return chips.join('');
}

function jobsTable(session: SessionEntry): string {
  if (session.info.pendingJobs.length === 0) return '';
  const rows = session.info.pendingJobs
    .map(
      (j) => `<tr><td>${esc(j.stage)}</td><td>${esc(j.ticket)}</td>
        <td><code>${esc(j.attrs['job_id'] ?? '')}</code></td>
        <td><code>${esc(j.attrs['check'] ?? '')}</code></td></tr>`,
    )
    .join('');
  return `<h4>Pending job tickets</h4>
    <table><tr><th>Stage</th><th>Ticket</th><th>Job id</th><th>Check command</th></tr>${rows}</table>`;
}

function headerTable(session: SessionEntry): string {
  if (session.headerFields.length === 0) return '';
  const rows = session.headerFields
    .map((f) => `<tr><th>${esc(f.field)}</th><td>${esc(f.value)}</td></tr>`)
    .join('');
  return `<table class="kv">${rows}</table>`;
}

function sessionCard(session: SessionEntry, focus: boolean): string {
  const s = session.info;
  const actions = [
    `<button data-type="openReport" data-path="${esc(session.reportPath)}">Open report</button>`,
    session.summaryPath
      ? `<button data-type="openSummary" data-path="${esc(session.summaryPath)}">Executive summary</button>`
      : '',
    s.state === 'IN-PROGRESS'
      ? `<button class="primary" data-type="resume" data-path="${esc(session.reportPath)}">Resume</button>`
      : '',
  ].join(' ');
  return `<details class="session" ${focus ? 'open' : ''} id="${esc(session.reportPath)}">
    <summary>
      <span class="feature">${esc(session.feature)}</span>
      <span class="date">${esc(session.date)}</span>
      ${stateBadge(s.state)}
      <span class="pos">${esc(session.position)}</span>
    </summary>
    <div class="body">
      ${headerTable(session)}
      <h4>Stages</h4>
      <div class="chips">${stageChips(session)}</div>
      ${jobsTable(session)}
      <div class="actions">${actions}</div>
    </div>
  </details>`;
}

export function renderDashboardHtml(
  data: DashboardData,
  cspSource: string,
  nonce: string,
  focusReportPath?: string,
): string {
  const ipCards = data.ips
    .map(({ ip, sessions }) => {
      const baseline = ip.baselinePath
        ? `<span class="badge" style="--badge:var(--vscode-testing-iconPassed,#2ea043)">BASELINED</span>`
        : `<span class="badge" style="--badge:var(--vscode-editorWarning-foreground,#d29922)">NO BASELINE</span>`;
      const body =
        sessions.length > 0
          ? sessions.map((s) => sessionCard(s, s.reportPath === focusReportPath)).join('')
          : `<p class="empty">No sessions yet — run a feature workflow on this IP.</p>`;
      return `<section class="ip">
        <header>
          <h2>${esc(ip.name)}</h2>${baseline}
          <span class="grow"></span>
          <button class="primary" data-type="runFeature" data-ip="${esc(ip.name)}">Run feature…</button>
          <button data-type="baseline" data-ip="${esc(ip.name)}">${ip.baselinePath ? 'Refresh baseline' : 'Create baseline'}</button>
        </header>
        ${body}
      </section>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy"
  content="default-src 'none'; style-src ${cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
  body { font-family: var(--vscode-font-family); color: var(--vscode-foreground);
         padding: 0 1.2rem 2rem; max-width: 62rem; margin: 0 auto; }
  .top { display: flex; align-items: baseline; gap: .75rem; margin: 1.1rem 0 .4rem; }
  .top h1 { font-size: 1.25rem; margin: 0; }
  .top .meta { color: var(--vscode-descriptionForeground); font-size: .8rem; }
  .grow { flex: 1; }
  section.ip { border: 1px solid var(--vscode-panel-border, #444); border-radius: 6px;
               margin: .9rem 0; overflow: hidden; }
  section.ip > header { display: flex; align-items: center; gap: .6rem; padding: .5rem .8rem;
               background: var(--vscode-sideBar-background); }
  section.ip h2 { font-size: 1rem; margin: 0; font-family: var(--vscode-editor-font-family); }
  .badge { font-size: .62rem; font-weight: 700; letter-spacing: .04em; padding: .12rem .45rem;
           border-radius: 999px; border: 1px solid var(--badge); color: var(--badge); }
  details.session { border-top: 1px solid var(--vscode-panel-border, #444); }
  details.session summary { display: flex; align-items: center; gap: .6rem; padding: .45rem .8rem;
           cursor: pointer; list-style: none; }
  details.session summary::before { content: '▸'; color: var(--vscode-descriptionForeground); }
  details[open].session summary::before { content: '▾'; }
  .feature { font-family: var(--vscode-editor-font-family); font-weight: 600; }
  .date, .pos { color: var(--vscode-descriptionForeground); font-size: .78rem; }
  .body { padding: .3rem 1.5rem 1rem; }
  table { border-collapse: collapse; font-size: .8rem; margin: .3rem 0 .6rem; }
  th, td { text-align: left; padding: .18rem .6rem .18rem 0; vertical-align: top; }
  table.kv th { color: var(--vscode-descriptionForeground); font-weight: 400; white-space: nowrap; }
  h4 { margin: .7rem 0 .3rem; font-size: .78rem; text-transform: uppercase;
       letter-spacing: .05em; color: var(--vscode-descriptionForeground); }
  .chips { display: flex; flex-wrap: wrap; gap: .35rem; }
  .chip { font-size: .72rem; font-family: var(--vscode-editor-font-family);
          border: 1px solid var(--chip); border-left: 3px solid var(--chip);
          border-radius: 3px; padding: .12rem .4rem; }
  .chip b { color: var(--chip); margin-left: .35rem; font-size: .62rem; }
  .chip.midflight { border-style: dashed; --chip: var(--vscode-charts-blue, #58a6ff); }
  .actions { margin-top: .8rem; display: flex; gap: .5rem; }
  button { font-size: .78rem; padding: .28rem .7rem; border-radius: 3px; cursor: pointer;
           border: 1px solid var(--vscode-button-border, transparent);
           background: var(--vscode-button-secondaryBackground);
           color: var(--vscode-button-secondaryForeground); }
  button.primary { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
  button:hover { filter: brightness(1.15); }
  code { font-family: var(--vscode-editor-font-family); font-size: .75rem; }
  .empty { color: var(--vscode-descriptionForeground); font-size: .8rem; padding: .4rem .8rem; }
</style>
</head>
<body>
  <div class="top">
    <h1>HW Design Agent — Dashboard</h1>
    <span class="meta">${esc(data.workDir)}/ · ${esc(data.generatedAt)}</span>
    <span class="grow"></span>
    <button data-type="refresh">Refresh</button>
  </div>
  ${ipCards || '<p class="empty">No IP repositories found. Clone a target repo under ' + esc(data.workDir) + '/.</p>'}
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-type]');
      if (!btn) return;
      vscode.postMessage({ type: btn.dataset.type, path: btn.dataset.path, ip: btn.dataset.ip });
    });
    const focused = document.querySelector('details[open]');
    if (focused) focused.scrollIntoView({ block: 'center' });
  </script>
</body>
</html>`;
}
