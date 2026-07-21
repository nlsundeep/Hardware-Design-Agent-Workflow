---
name: hw-synth
description: Synthesis sanity signoff for a hardware change — elaborate/synthesize the touched scope, check for inferred latches, combinational loops, unexpected area growth, and (when a timing tool exists) gross timing sanity. Use as a signoff stage when the IP's signoff profile includes synth.
---

# Synthesis Sanity (Stage S11d, per-IP profile)

Goal: prove the change is synthesizable and structurally sane — not to
close timing. Runs only when `signoff.profile` includes `synth`.

## Tool resolution (in order)

1. `signoff.commands.synth` from config (dc_shell / genus / vivado / yosys
   script — exact command, gated).
2. Repo-owned synth scripts (baseline §3/§4: `syn/`, `Makefile` targets).
3. Fallback: `yosys -p 'read_verilog <files>; hierarchy -top <top>;
   synth; stat'` over the touched module scope (plus `read_verilog -sv`
   for SystemVerilog subset; if yosys cannot parse the dialect → BLOCKED,
   not hand-tweaked RTL).
4. Nothing usable → BLOCKED with tool/owner. Never report untested as PASS.

## Checks

1. **Elaboration clean** — no unresolved modules, width/port mismatches,
   missing parameters.
2. **No inferred latches** — every new `always`/process fully assigned;
   yosys: check for `$dlatch` cells; vendor: latch report.
3. **No combinational loops** — yosys `scc`; vendor loop report.
4. **Area delta** — `stat` (or vendor area report) on the touched module
   before vs after; a delta wildly out of proportion to the feature is a
   finding, not a shrug. Record cell/FF counts in the report.
5. **Feature-gate check** — when the feature sits behind an enable
   parameter (e.g. `ENABLE_X=0` default), synthesize BOTH settings: the
   disabled config must show ~zero area delta (dead-code proof).
6. **Timing sanity (optional tier)** — if OpenSTA or a vendor STA is
   available and S11c produced constraints: link, `read_sdc`, report WNS
   on the touched clock groups. Gross negative slack on a relaxed clock is
   a finding; real timing closure is out of scope — say so.

Failures route to the debug loop (S10) and fixes re-enter the modification
gate. Synthesis scripts/netlists are build artifacts — never committed
unless the repo already tracks them.

## Stage report

Append per report-template.md: tool + tier, exact commands, log paths,
check results table (latches / loops / area both-configs / timing),
status: PASS / FAIL / PARTIAL (subset synthesized) / BLOCKED / N-A.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
