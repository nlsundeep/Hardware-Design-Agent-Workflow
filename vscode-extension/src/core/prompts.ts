/**
 * Prompt builders. These POINT at the skills (same rule as the
 * .github/prompts mirrors) — no skill content is duplicated here.
 * The slash form works both for the Claude Code CLI (skill invocation)
 * and for Copilot Chat (matching .github/prompts/*.prompt.md files).
 */

export function featurePrompt(request: string, workDir: string, ip?: string): string {
  const target = ip ? ` Target IP repository: ${workDir}/${ip}.` : '';
  return `/hw-feature ${request.trim()}${target}`;
}

export function baselinePrompt(workDir: string, ip: string): string {
  return `/hw-ip-baseline Baseline the IP repository at ${workDir}/${ip} (create or refresh IP_BASELINE.md).`;
}

export function resumePrompt(reportRelPath: string): string {
  return (
    `/hw-feature Resume the in-progress session report at ${reportRelPath}: ` +
    `run the startup scan, harvest or defer any pending job tickets, and continue from the resume point.`
  );
}

/** Quote a prompt as a single POSIX shell argument. */
export function shellQuote(arg: string): string {
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}
