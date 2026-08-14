# Hardware Design Agent — VS Code Extension

IDE interface to the skills-based Hardware Design Agent in this repository.
Like the `.github/` Copilot mirrors, the extension **points at the skills**
(`.claude/skills/hw-*/SKILL.md`) — it never duplicates skill content. It adds
what an IDE is good at: launching runs and surfacing workflow state.

## What it does

- **Dashboard** (`HW Agent: Show Dashboard`, also the gauge icon on the
  IPs & Sessions view and right-click on any session) — a webview showing
  every IP with baseline status and every session expanded into: the report
  header (mode, verbatim request, started), a stage timeline with per-stage
  PASS/FAIL/PARTIAL/… chips parsed from the report's section headings,
  mid-flight sections, pending job tickets with their check commands, and
  buttons to open the report / executive summary or resume an in-progress
  run. Auto-refreshes when reports change on disk. Read-only, like
  everything else here.
- **IPs & Sessions view** — lists IP repos under `work/` with baseline status,
  and every `AgenticWorkflow/` session report with its live position
  (complete / abandoned / in progress · last stage done, mid-flight section,
  pending job tickets). State is read from the same `WORKFLOW:` / `STAGE:` /
  `JOB:` markers that `scripts/hw_report.py` writes — the extension is
  read-only; markers stay owned by the script.
- **Skills view** — the `hw-*` skill set with descriptions, orchestrator first;
  click to open a SKILL.md.
- **Commands** (also on tree context menus):
  - `HW Agent: Run Feature Workflow` — pick an IP, type the feature request,
    dispatches `/hw-feature …` (supervised mode).
  - `HW Agent: Create / Refresh IP Baseline` — dispatches `/hw-ip-baseline …`.
  - `HW Agent: Resume Session` — on an in-progress report; dispatches a resume
    prompt naming the report file (startup scan + pending-ticket harvest).
  - Open report / executive summary HTML / IP baseline.
- Trees auto-refresh when reports or baselines change on disk.

## Dispatch interfaces (`hwDesignAgent.interface`)

| Setting | Behavior |
|---|---|
| `claude-terminal` (default) | Opens a fresh integrated terminal at the repo root and runs `claude '<prompt>'`. One terminal per run — sessions are interactive and gated, so text is never injected into a live session. |
| `copilot-chat` | Opens VS Code chat with the prompt; the `/hw-feature` and `/hw-ip-baseline` slash forms match the `.github/prompts/` files. |
| `clipboard` | Copies the prompt for any other harness. |

Other settings: `hwDesignAgent.claudeCommand` (default `claude`),
`hwDesignAgent.workDir` (default `work`).

## Development

```bash
cd vscode-extension
npm install
npm test          # tsc compile + node:test unit tests for src/core/
```

Launch: open this folder in VS Code and press F5 (Extension Development
Host), with the agent repo as the workspace. Package with `npx vsce package`.

`src/core/` is pure Node (no `vscode` imports) and unit-tested; the VS Code
layer (`extension.ts`, `launcher.ts`, `views/`) stays thin.
