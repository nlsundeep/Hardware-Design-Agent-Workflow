---
name: hw-dependency-analysis
description: Determine the blast radius of a hardware change — affected RTL, packages, interfaces, registers, documentation, and tests. Use after context discovery, before planning.
---

# Dependency Analysis (Stage S4)

Goal: turn the context report into an explicit **affected-artifact list** so
the plan touches everything that must change and nothing else.

## Trace each direction

### RTL
- **Downward**: submodules instantiated by the target — do their ports or
  parameters change?
- **Upward**: who instantiates the target? (`Grep` for `<module_name>` +
  instantiation patterns). Port/parameter changes propagate to every
  instantiation site — list each one.
- **Sideways**: `` `include `` files, defines, and generate blocks keyed on
  parameters you touch.

### Packages
- Changing a `package` (typedef, struct, enum, parameter) affects every file
  with `import <pkg>::*` or `<pkg>::<symbol>` — grep and count. If the count
  is large, prefer adding to the package over modifying existing symbols.

### Interfaces
- Changing an `interface`/`modport` affects every module binding it and the
  testbench drivers/monitors that use it. List both sides.

### Registers
- New/changed CSR → register spec file changes → **regenerated** reg block
  RTL → firmware-visible header changes → register test (bit-bash / CSR
  test) impact. Never plan a hand-edit of generated reg RTL.

### Documentation
- README feature lists, architecture doc block diagrams/tables, programmer's
  guide register tables and sequences.

### Tests
- Existing tests that exercise the changed logic (may need updating).
- Missing coverage: does the feature need a new test or an extended one?
  Prefer extending an existing test/sequence.

## Output: affected-artifact list

```
RTL to modify:        <files + why>
RTL affected (ports): <instantiation sites needing edits>
Packages:             <files | none>
Interfaces:           <files | none>
Register spec:        <file + registers | none>  [regen cmd: <cmd>]
Docs:                 <files + sections>
Tests to update:      <files>
Tests to add:         <name + where | none>
Deliberately NOT touched: <near-miss files + why excluded>
```

The "deliberately NOT touched" list is required — it is the minimal-diff
contract for the modification stages.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
