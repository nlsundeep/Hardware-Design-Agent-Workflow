---
name: hw-rtl-modification
description: Modify SystemVerilog/VHDL RTL to implement a planned feature while preserving the repo's coding style, reset scheme, and hierarchy. Use during the modification stage of the hardware feature workflow.
---

# RTL Modification (Stage S7a)

Implement exactly the RTL steps from the approved plan. Edit with `Edit`
(surgical diffs), never wholesale `Write` rewrites of existing files.

## Before touching a file

Re-read the region you will edit plus enough surrounding code to answer:
- Indentation (spaces vs tabs, width) and alignment conventions?
- Naming: `_q`/`_d` flop suffixes? `_n` for active-low? `_i`/`_o` port
  suffixes? prefix conventions (`u_`, `g_`, `p_`)?
- Reset style: async (`negedge rst_n` in sensitivity) or sync? Active level?
  Match it exactly — never introduce a second reset style.
- Process style: `always_ff`/`always_comb` vs `always @` (SV), or
  process/`rising_edge` idioms (VHDL). Match the file, not your preference.

## Writing the change

- **SystemVerilog**: registered logic in `always_ff`, combinational in
  `always_comb`; no latches unless the design intentionally uses them; full
  case/default handling per repo idiom (watch for existing `unique`/
  `priority` usage); widths explicit — no bare integers into buses.
- **VHDL**: match the entity/architecture style, library/use clauses, and
  signal naming already present.
- New parameters: add with defaults preserving current behavior so existing
  instantiation sites stay valid where possible.
- Update **every** instantiation site listed in the dependency analysis when
  ports/parameters change — including testbench binds.
- Lint-aware: no implicit width truncation, no unused signals left behind,
  keep signal declarations grouped where the file groups them.

## Forbidden

- Reformatting untouched lines (whitespace-only diff hunks).
- Renaming existing signals/modules unless the feature requires it.
- Adding a new module when an existing one can be extended (plan must have
  justified any new module).
- Editing files marked auto-generated (check file header comments) — route
  those through the register/generation flow.
- TODO/FIXME placeholders in delivered code.

## After each file

Record in the stage's report section: file, what changed, why. If the edit revealed the plan
was wrong (e.g. an undiscovered dependency), stop and revise the plan rather
than improvising a bigger diff.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
