---
name: hw-git-workflow
description: Summarize hardware feature changes and produce branch name, commit message, and PR summary from the workflow worklog. Use as the final stage of the hardware feature workflow.
---

# Git Summary & Commit (Stage S12)

Consume the worklog — the feature's session report file at
`work/<ip>/AgenticWorkflow/<date>_<feature-slug>_REPORT.md` (files read/modified,
gate log, verification results, debug iterations). Verify against reality:
`git status` and `git diff --stat` must match the report's Files-touched
tables — investigate any file modified but not logged. The report file
itself stays out of the IP commit unless the user asks to include it.

## Branch

`feature/<short-kebab-description>` or `fix/<...>` — follow the repo's
existing branch naming if visible in `git branch -a`/recent PRs.

## Commit message

Follow the repo's convention (check `git log --oneline -15`); default:

```
<type>: <imperative summary ≤ 72 chars>

<what changed and why, 2–6 lines, grouped by area:>
- rtl: <modules touched, behavior added>
- regs: <registers added/changed + regeneration note>
- dv: <tests updated/added>
- doc: <docs updated>

Verification: lint PASS, compile PASS, regression <N/N> PASS
```

Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`.

If verification did **not** fully pass, the commit message must say so — or
better, present the summary and let the user decide whether to commit at all.

## PR summary (when requested)

```
## Summary
<feature, 1–3 sentences>

## Changes
<the grouped list from the commit body>

## Register map impact
<new/changed offsets, firmware-visible effects | "None">

## Verification
<stage table from the verification report>

## Test plan
- [ ] <reviewer-runnable checks>
```

## Rules

- Only commit when the user asks; show the message first otherwise.
- Never `git add -A` blindly — stage exactly the worklog files (plus
  generated files if the repo commits them).
- Never push, force-push, or open a PR without an explicit request.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
