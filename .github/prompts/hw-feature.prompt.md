---
mode: agent
description: Run the Hardware Design Agent feature workflow (supervised) on a hardware IP repository
---

Execute the Hardware Design Agent feature workflow for the following request:

**Feature request:** ${input}

Read [.claude/skills/hw-feature/SKILL.md](../../.claude/skills/hw-feature/SKILL.md)
and follow it exactly, in SUPERVISED mode:

- Gate every stage, every executing command, and every file modification on
  my explicit approval before acting.
- Validate every proposed diff with
  [.claude/skills/hw-validator/SKILL.md](../../.claude/skills/hw-validator/SKILL.md)
  and show me the verdict table alongside the diff.
- Load the stage skill from `.claude/skills/hw-<stage>/SKILL.md` when you
  reach each stage; if `IP_BASELINE.md` exists in the target repo, load it
  first and skip redundant discovery.
- Maintain the session report in `<ip>/AgenticWorkflow/` (stage sections +
  markers via `scripts/hw_report.py`), check for in-progress work before
  starting, and finish with the git-summary stage; do not commit unless
  I say so.
