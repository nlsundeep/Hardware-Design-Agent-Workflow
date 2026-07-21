# Hardware Design Agent

This repository is a skills-based agent for hardware IP engineering
(SystemVerilog/VHDL): feature implementation, register-spec changes,
verification, debug, and git hygiene on existing IP repositories.

## For any AI agent working here

- The playbooks are `.claude/skills/hw-*/SKILL.md` (plain markdown, tool-
  agnostic). `hw-feature` is the entry-point workflow; the rest are stage
  skills it references by name.
- Default operating mode is **supervised**: user approval gates every stage,
  every executing/mutating command, and every file modification; proposed
  diffs are reviewed per `hw-validator` before the user decides.
- Per-IP knowledge lives in `IP_BASELINE.md` inside the target IP repo
  (generated/maintained via `hw-ip-baseline`) — consult it before searching.
  Session reports (one per feature) live in `<ip>/AgenticWorkflow/` with
  machine resume markers; scan for in-progress work before starting
  (`python3 scripts/hw_report.py scan --ip-dir <ip>`).
- Hard rules: minimal diffs, preserve existing style, never hand-edit
  generated files, honest PASS/FAIL/SKIPPED reporting, commit only on
  explicit request.

## Harness entry points

- Claude Code: `/hw-feature <request>`, `/hw-ip-baseline [path]`
- VS Code Copilot: `/hw-feature`, `/hw-ip-baseline` prompt files under
  `.github/prompts/`, plus `.github/copilot-instructions.md`
