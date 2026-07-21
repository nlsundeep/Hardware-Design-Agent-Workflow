---
name: hw-planning
description: Produce a step-by-step implementation plan for a hardware feature from the dependency analysis, before any file is modified. Use after dependency analysis.
---

# Implementation Planning (Stage S6)

Goal: a reviewable plan the user can approve in under a minute. The plan is a
contract — modification stages implement it and nothing more.

## Plan template

```
## Plan: <feature request, one line>

Approach: <2–4 sentences: what changes and why this is the minimal approach
that reuses the existing architecture>

Steps:
1. <file> — <specific change>            [RTL]
2. <spec file> — <register change> ; regenerate with <cmd>   [REG]
3. <file> — <instantiation/port update>  [RTL]
4. <test file> — <test change>           [DV]
5. <doc file> — <doc change>             [DOC]

Verification: lint → compile → <smoke test name> → <regression target>
Risks: <what could break; which existing tests guard it>
Not doing: <tempting-but-out-of-scope items, from the dependency analysis
"deliberately NOT touched" list>
```

## Rules

- Every step names a **specific file** and a **specific change**. "Update the
  RTL as needed" is not a step.
- Order steps so the design compiles as early as possible (packages/
  interfaces first, then modules, then instantiation sites, then tests).
- If a new module or file seems needed, justify it in `Approach` — the
  default is extending existing code.
- If anything in the dependency analysis is uncertain, list it as an open
  question in the plan instead of silently choosing.

Present the plan and wait for user approval — ALWAYS, in every mode:
autonomous mode waives other gates, never this one (orchestrator Modes).

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
