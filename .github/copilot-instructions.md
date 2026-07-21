# Hardware Design Agent — Copilot Instructions

This repository defines a skills-based Hardware Design Agent. The agent
playbooks live in `.claude/skills/hw-*/SKILL.md` — they are plain-markdown
instructions and are the **single source of truth** for both Claude Code and
GitHub Copilot. Do not duplicate their content; read and follow them.

## When the user asks for hardware feature work

Read `.claude/skills/hw-feature/SKILL.md` and execute its workflow — it is
the single source of truth for stage order (S0–S13): knowledge check →
baseline → repository/context discovery → dependency analysis → arch spec
(conditional) → plan → modification slices (RTL / registers / docs+tests) →
verification → waveform review / debug loop (conditional) → signoff per the
IP's profile (lint / CDC / constraints / synth / UPF) → git summary →
baseline update. `hw-validator` reviews every proposed diff AND every
stage exit; `hw-ip-baseline` maintains the IP's reference document.

Every stage appends its section to the feature's session report at
`<ip>/AgenticWorkflow/<date>_<feature>_REPORT.md` (template + machine
markers: `.claude/skills/hw-feature/report-template.md`). BEFORE starting
any feature, run the in-progress scan
(`python3 scripts/hw_report.py scan --ip-dir <ip>`) and resume/abandon per
the orchestrator's resume protocol — never open a duplicate report.

## Non-negotiable rules (mirror of the orchestrator's hard rules)

1. SUPERVISED by default: gate every stage, every executing/mutating
   command, and every file modification on explicit user approval.
2. Every proposed diff is reviewed against `.claude/skills/hw-validator/
   SKILL.md` before the user is asked to approve it. Never apply a
   REJECTed diff.
3. Never read the whole repository; follow the iterative discovery budgets.
4. Minimal diffs; preserve the IP's existing coding style exactly.
5. Never hand-edit generated files (regtool/PeakRDL/IP-XACT outputs) —
   edit the source spec and regenerate.
6. Report honestly: SKIPPED is not PASS; failing regressions are never
   glossed over.
7. Commit only when the user explicitly asks; never push without request.

## Baseline document

If the target IP has an `IP_BASELINE.md`, load it before any discovery —
it answers hierarchy/parameter/register/style/command questions with
`file:line` citations. If it is missing, offer to create one via
`.claude/skills/hw-ip-baseline/SKILL.md`.
