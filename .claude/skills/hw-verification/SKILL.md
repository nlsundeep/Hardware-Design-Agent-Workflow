---
name: hw-verification
description: Run lint, compile, smoke tests, and regression for a hardware IP using the repo's detected build system; collect logs and return PASS/FAIL per stage. Use after modifications, and after each debug-loop fix.
---

# Verification (Stage S8)

Run stages in order, **stop at the first FAIL** (later stages are noise until
it's fixed), and hand failures to the debug loop.

## Commands

Use, in priority order:
1. Overrides from `hw-agent.config.json` in the repo root, if present.
2. Commands recorded in the discovery summary (actual Makefile targets,
   dvsim/FuseSoC/cocotb invocations — never assumed target names).
3. If a stage has no command: for lint, fall back to a direct tool call if
   installed (`verilator --lint-only -Wall` with the file list, or
   `verible-verilog-lint`); otherwise mark the stage SKIPPED (with reason)
   and continue. Ask the user before inventing compile/regression commands.

## Stages

| Stage | Intent | Typical forms |
|---|---|---|
| lint | static checks | `make lint`, verible, `verilator --lint-only` |
| compile | elaboration | `make compile/build`, `dvsim ... --build-only`, `fusesoc run --target=sim --setup --build` |
| smoke | one fast sanity test | shortest test in the suite / `make smoke` |
| regression | full or feature-relevant suite | `make regression/test`, dvsim testplan, cocotb `make` |

## Long runs (large IPs) — submit, detach, harvest

Classify each command before running: **interactive** (minutes — run
in-session), **background** (tens of minutes — background shell, check on
completion), **detached** (hours+, farm-submitted — `bsub`/`qsub`/grid).
Detached runs follow the orchestrator's submit–detach–harvest protocol:
gate the submit command, record the ticket
(`hw_report.py job-submit --check "<status cmd>"`) plus a Job Tickets row
in the stage section, leave the stage OPEN, and end the session if
nothing else can proceed — never busy-poll a queue. Any later session
harvests: check command → digest logs → adjudicate → `job-harvest`.
Always run the feature-relevant subset in-session first; submit the full
regression detached.

## Shell pitfalls (verified the hard way)

- **zsh does not word-split unquoted variables.** `FILES="a.sv b.sv"; tool
  $FILES` passes ONE argument on macOS/zsh. Use `${=FILES}`, arrays, or
  literal commands. Symptom: "cannot find file/module" naming the whole list.
- **`$?` after a pipeline is the LAST command's exit** (`tool | tail; echo
  $?` reports tail's 0). Capture the tool's status directly, or write the log
  to a file first and inspect it.
- Before entering the debug loop on a tooling-shaped error (file-not-found,
  arg parsing), re-run the exact command with no variables/pipes — rule out
  the harness before suspecting the design.

## Reading results — do not trust exit codes alone

**Digest-first for large logs**: beyond ~2000 lines, run
`python3 scripts/log_digest.py <log> --context 5` (write it to the
feature's `logs/` with `--out`) and read the digest — severity counts,
clustered failure signatures, first-occurrence line numbers. Drill into
the raw log only via windowed excerpts (`sed -n 'A,Bp'`) around reported
lines. Many failing tests usually share few root causes — triage the
signature clusters, not the individual tests.

Simulators can exit 0 with failures in the log. Scan collected logs for:
- `UVM_ERROR`/`UVM_FATAL` counts > 0 (and check the report summary block)
- `Error-`, `*E,`, `%Error`, `ERROR:`, `Fatal:`
- assertion failures (`Assertion ... failed`, `offending`)
- scoreboard/comparison mismatches
- `TEST PASSED`/`TEST FAILED` markers per the repo's convention

A stage is PASS only if exit code is clean **and** the log shows no failure
signatures **and** any expected pass marker is present.

## Output: verification report

```
lint:       PASS | FAIL | SKIPPED(<reason>)   [cmd]
compile:    ...
smoke:      ...
regression: PASS (N/N tests) | FAIL (list of failing tests)
Log excerpts: <first error per failing stage, ±10 lines>
Log files: <paths for the debug loop>
```

Report honestly. A SKIPPED stage is not a PASS.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
