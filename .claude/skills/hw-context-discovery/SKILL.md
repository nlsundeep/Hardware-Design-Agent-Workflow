---
name: hw-context-discovery
description: Iteratively gather the minimum file context needed for a hardware feature request — locate modules, packages, interfaces, registers, docs, and tests, reading only what is required. Use after repository discovery.
---

# Context Discovery (Stage S3, iterative)

Goal: identify and read the **minimum set of files** needed to implement the
feature. This is a loop, not a single pass.

## Loop

```
seed terms → search → rank candidates → read top files → extract new leads
     ↑                                                        │
     └── repeat with new leads until STOP criteria met ───────┘
```

### 1. Seed search terms

From the feature request, extract: signal names, register names, module
names, protocol terms (AXI, APB, UART, FIFO, ...). Add plurals/abbreviations
(`tx`/`transmit`, `rx`/`receive`, `irq`/`interrupt`).

### 2. Search — names before contents

- `Glob` file names against terms first.
- Then `Grep` contents, scoped to the RTL/DV/doc dirs from discovery —
  never repo-wide unscoped.
- Useful anchors:
  - `module <name>`, `entity <name>` — definitions
  - `<name> u_<name>`, `<name> #(` — instantiations
  - `import <pkg>::` — package consumers
  - `interface <name>` / `modport` — interfaces
  - register names in spec files (`.hjson`, `.rdl`, `.xml`)

### 3. Read budget

- First iteration: read at most **3–5 files**, most-relevant first.
- For files > ~500 lines, read the header, port list, and the grep-hit
  regions — not the whole file.
- Track every file read in the stage's report section with a one-line reason.

### 4. Extract new leads

From each file read: instantiated submodules, imported packages, included
headers (`` `include ``), bound interfaces, CSR references. Add unresolved
leads to the next search round.

### 5. STOP when all true

- The module(s) to change are identified and read.
- Their parent (instantiating) module is known.
- Register spec entries touching the feature are located (or confirmed N/A).
- The relevant testbench/test list is located.
- No unresolved lead is *load-bearing* for the change.

Hard cap: **4 iterations / ~20 files read**. If the cap is hit, report what
is still unknown and ask the user rather than reading blindly.

## Output: context report

```
Target modules: <file:module> ...
Hierarchy: <parent> → <target> → <children touched>
Packages/interfaces involved: ...
Register entries: <spec file + register names | none>
Tests covering this area: <files | none found>
Docs mentioning this area: <files>
Files read (N): <list with one-line reasons>
Open questions: <anything unresolved>
```

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
