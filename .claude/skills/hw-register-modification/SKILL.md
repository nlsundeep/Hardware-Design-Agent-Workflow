---
name: hw-register-modification
description: Modify hardware register specifications (HJSON, SystemRDL, IP-XACT) and regenerate derived RTL/headers. Use when a feature adds or changes CSRs.
---

# Register Modification (Stage S7b)

Golden rule: **the spec is the source of truth**. Edit the spec, run the
generator, never hand-edit generated output (reg_top RTL, C headers, docs
tables marked generated).

## Identify the flow (from repository discovery)

| Spec | Generator | Typical regen |
|---|---|---|
| `.hjson` (OpenTitan-style) | regtool / reggen | `util/regtool.py -r` or a make target |
| `.rdl` (SystemRDL) | PeakRDL | `peakrdl regblock`/`c-header` or make target |
| `.xml` (IP-XACT) | ipyxact / kactus2 / vendor flow | repo-specific |

Use the regeneration command recorded during discovery. If none was found,
search build files for one; if still none, ask the user — do not guess a
generator invocation.

## Editing the spec

- Copy the exact style of an existing register entry (field ordering, key
  casing, comment/`desc` tone) — specs are style-sensitive too.
- Choose the correct access type deliberately: `rw`, `ro`, `wo`, `w1c`,
  `rc`, hardware-writable (`hwaccess`/`we`) — mirror how similar existing
  registers in the block are declared.
- Address/offset: follow the block's stride; append in existing reserved gaps
  only if the repo's convention does so. Never silently renumber existing
  registers — that breaks firmware.
- Reset values explicit. Field widths must sum consistently with the
  register width.

## After editing

1. Run the regeneration command.
2. Diff the generated output — confirm only the expected registers changed.
3. Stage generated files only if the repo commits them (check git status of
   generated paths before assuming).
4. Flag firmware impact in the stage report: new/changed offsets and headers.

## Register tests

New CSRs usually need the block's CSR/bit-bash test list updated (UVM reg
model regeneration, test config lists). Check how existing registers appear
in DV collateral and mirror it.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
