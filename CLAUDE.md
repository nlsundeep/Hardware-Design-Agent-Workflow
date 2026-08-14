# Hardware Design Agent Workflow

This repository **is the agent**: a skills-based Hardware Design Agent for
Claude Code. There is no backend — the agent harness (file tools, terminal,
git) provides execution; the skills provide the hardware-domain playbooks.

## Layout

- `.claude/skills/hw-*/SKILL.md` — the agent. `hw-feature` is the
  orchestrator; the other skills are stage/support skills it invokes
  (`hw-validator` reviews every proposed diff; `hw-ip-baseline` maintains
  the per-IP `IP_BASELINE.md` reference).
- `.github/` + `AGENTS.md` — VS Code Copilot mirrors: copilot-instructions
  and `/hw-feature`, `/hw-ip-baseline` prompt files. They POINT at the
  skills; never duplicate skill content into them.
- `vscode-extension/` — VS Code interface (same POINT-at-skills rule):
  dispatches `/hw-feature` / `/hw-ip-baseline` prompts to an agent harness
  and renders read-only session/baseline state. It must never orchestrate
  stages, reimplement skill logic, or write reports/markers — `src/core/`
  only MIRRORS the marker grammar owned by `scripts/hw_report.py`; if that
  grammar changes, update `src/core/report.ts` and its tests to match.
  So it works when installed from the Marketplace into any project (not
  just this repo), it packages a verbatim, mechanically-synced copy of
  `.claude/skills/hw-*`, `scripts/`, and `knowledge/` under
  `vscode-extension/resources/` (`npm run compile` runs
  `scripts/sync-resources.mjs` — never hand-edit `resources/`, it's
  regenerated and gitignored) and offers a one-shot "Initialize Workspace"
  scaffold that copies whatever's missing into the opened workspace. This
  is asset distribution, not logic duplication: the extension still
  contains zero orchestration and never interprets skill content itself.
- `knowledge/` — enterprise knowledge layer: KNOWLEDGE_INDEX.md (only
  always-loaded file), org/dept rule digests, toolkit catalog, IP structure
  templates, digests of large source docs. Placeholders ship with format
  templates; content is org-specific.
- `scripts/` — shared deterministic tooling (script-first rule): catalog in
  `scripts/README.md`; `hw_report.py` owns the session-report lifecycle and
  resume markers. Reuse-first; promote procedures on second use; stdlib
  only, no network, append-only toward reports/baselines.
- `examples/` — config template and a sample session transcript.

## Editing conventions for skills

- One stage per skill; the orchestrator owns sequencing, stages own tactics.
- Skills must encode the core principles: iterative context discovery, never
  load the whole repo, minimal diffs, preserve style, never hand-edit
  generated files, honest PASS/FAIL reporting.
- New analysis capabilities (coverage, CDC, timing, power, formal)
  are added as new `hw-<name>` skills plus one line in the `hw-feature`
  workflow diagram — never inlined into existing skills.
- Keep each stage SKILL.md under ~120 lines; it is loaded into context on
  use. Exception: the `hw-feature` orchestrator owns the control protocol
  (gates, stage reports, context queries, resume markers) and may run to
  ~180; move format details to its sibling `report-template.md` first.
