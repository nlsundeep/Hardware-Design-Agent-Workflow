---
name: hw-documentation
description: Update hardware IP documentation (README, architecture doc, programmer's guide) and DV tests to match an implemented feature. Use during the modification stage after RTL/register changes.
---

# Documentation & Test Updates (Stage S7c)

## Documentation

Update only sections invalidated by the change — not a rewrite.

- **README**: feature list, parameter table, quick-start if the interface
  changed.
- **Architecture / design doc**: block behavior descriptions, signal tables,
  state machine descriptions you altered. If a diagram is now wrong and you
  cannot regenerate it (image), note it in the stage report for the user instead
  of leaving it silently stale.
- **Programmer's guide**: register tables (if not auto-generated — generated
  tables come from the register flow), programming sequences, interrupt
  behavior.

Match the doc's voice, heading style, and table format. Keep register tables
consistent with the spec — copy names/offsets from the spec file, don't
retype from memory.

## Tests

Prefer extending existing DV collateral over new files:

- **UVM**: extend an existing sequence/test, add the test to the regression
  list (`*_testplan.hjson`, sim cfg, or Makefile test list — wherever
  discovery found the test inventory). New knobs → update the relevant
  config/constraint classes.
- **cocotb**: add/extend a `@cocotb.test()` in the existing module testbench.
- **Plain testbench**: extend the directed TB with a new stimulus block and
  self-check; follow the existing pass/fail message convention so the
  regression scripts still parse results.

A feature change with no test delta is a red flag — either justify why
existing coverage already exercises it (name the test) or add coverage.

Record every doc/test file touched in the stage's report section.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
