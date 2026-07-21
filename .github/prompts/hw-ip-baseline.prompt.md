---
mode: agent
description: Baseline a hardware IP — generate the AI-optimized IP_BASELINE.md reference document
---

Baseline the hardware IP in ${input} (or the current workspace if no path is
given).

Read [.claude/skills/hw-ip-baseline/SKILL.md](../../.claude/skills/hw-ip-baseline/SKILL.md)
and follow it exactly:

- Read-only pass; use the discovery skills' iterative budgets — never load
  the whole repository.
- Verify every command before recording it (ask me before running anything
  that executes or builds).
- Produce `IP_BASELINE.md` with the skill's exact heading structure and
  `file:line` citations, present it to me for review, and write it into the
  IP root only after I approve.
