---
name: hw-repository-discovery
description: Discover the structure of a hardware IP repository — RTL/DV directories, register spec format, documentation, build system, and simulator. Use as the first stage when starting work on a hardware repo.
---

# Repository Discovery (Stage S2)

Goal: produce a compact **discovery summary** of the target repo without
reading file contents beyond a few key entry points. Use `ls`, `Glob`, and
`Grep` on names first; read only build entry files.

## 1. Top-level survey

List the repo root (2 levels max). Do not recurse into `node_modules`,
`.git`, build output, or vendored directories.

## 2. Detect directories by convention

| What | Typical locations |
|---|---|
| RTL | `rtl/`, `src/`, `hdl/`, `design/`, `ip/<name>/rtl/` |
| DV / testbench | `dv/`, `tb/`, `verif/`, `tests/`, `sim/` |
| Register spec | `data/*.hjson`, `regs/*.rdl`, `*.xml` (IP-XACT), `doc/regs/` |
| Documentation | `doc/`, `docs/`, `README*`, `*.md`, `*.rst` |
| Constraints/synth | `syn/`, `constraints/`, `*.sdc`, `*.xdc` |

Verify with globs (`**/*.sv`, `**/*.vhd`, `**/*.hjson`, `**/*.rdl`) —
count matches, don't read them.

## 3. Detect build system (in priority order)

1. **dvsim** — `dv/**/*_sim_cfg.hjson` (OpenTitan-style)
2. **FuseSoC** — `*.core` files
3. **Bender** — `Bender.yml`
4. **Edalize / hdlmake / cocotb Makefiles** — check `Makefile` includes
5. **Plain Make** — `Makefile`: read it and record the actual target names
   for lint/compile/test/regression (do not assume `make lint` exists)
6. **Shell scripts** — `scripts/`, `run/`, `*.sh` with sim invocations

## 4. Detect simulator and lint tools

Grep build files (not the whole tree) for tool invocations:
`verilator`, `vcs`, `xrun`/`xmvlog` (Xcelium), `vsim`/`qrun` (Questa),
`iverilog`, `ghdl`, `nvc`, `verible-verilog-lint`, `spyglass`, `ascentlint`.
Also check which are on `PATH` (`command -v verilator vcs xrun vsim iverilog ghdl`)
— a repo may support several; prefer one that is installed.

## 5. Detect register tooling

- `.hjson` reg blocks + `regtool.py`/`reggen` references → OpenTitan regtool
- `.rdl` + `peakrdl` references → SystemRDL flow
- IP-XACT `.xml` + `ipyxact`/kactus references
- Record the regeneration command if the build system defines one.

## Output: discovery summary

```
Repo: <root>
RTL: <dirs> (<N> files, SystemVerilog|VHDL|mixed)
DV: <dirs> (<framework: UVM | cocotb | plain TB | none found>)
Registers: <format + spec files + generator command | none>
Docs: <files>
Build: <system>; lint=<cmd> compile=<cmd> smoke=<cmd> regression=<cmd>
Simulator: <tool + installed? yes/no>
Gaps: <anything not found>
```

Unresolved commands = record as a gap; the verification stage will ask the
user rather than guessing.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
