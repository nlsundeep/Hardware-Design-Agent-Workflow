---
name: hw-constraints
description: Keep timing constraints (SDC/XDC) in sync with an RTL change — clocks, generated clocks, false/multicycle paths, IO delays, exceptions for new logic. Use as a signoff stage when the IP's signoff profile includes constraints.
---

# Constraints Signoff (Stage S11c, per-IP profile)

Runs only when `signoff.profile` includes `constraints`; report N-A
otherwise. Runs BEFORE synthesis (S11d) so synth uses current constraints.

## Locate

1. `signoff.constraints` paths from config.
2. Baseline §4 / discovery: `*.sdc`, `*.xdc`, `constraints/`, `syn/`.
3. No constraints exist and profile demands them → BLOCKED with owner;
   inventing a full SDC from scratch is architecture work, not a diff.

## Method — constraints delta for THIS change

Walk the feature diff and answer, in a table, for each item:

| RTL change | Constraint impact | Action |
|---|---|---|

Checklist of impacts to look for:
- **New clock** (port or generated: dividers, gated, muxed) →
  `create_clock` / `create_generated_clock`; source, period, relationship.
- **New CDC pairs** (from S11b inventory) → `set_clock_groups -asynchronous`
  or `set_false_path` per repo convention — never both styles mixed anew.
- **New top-level IO** → `set_input_delay` / `set_output_delay` against the
  documented interface timing; cite the interface contract.
- **Intentional multicycle** paths introduced by the design (state as a
  design fact from the architecture note, never invented to fix timing).
- **Config/quasi-static signals** → `set_false_path`/`set_case_analysis`
  only with justification (write-once CSR, strap, test mode).
- Removed logic → delete now-dangling constraints (they hide typos later).

## Validate

- Syntax/target check with the best available tool, gated: OpenSTA
  (`read_sdc` after linking the netlist from S11d), vendor shell from
  config, or at minimum every `get_ports`/`get_pins` target grep-verified
  against the RTL. State the tier used.
- Constraint edits are diffs: modification gate (validator + user) applies.

## Stage report

Append per report-template.md: files touched, the impact table, validation
tier + log path, status: PASS (delta complete + validated) / PARTIAL
(validated by grep only) / FAIL / BLOCKED / N-A.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
