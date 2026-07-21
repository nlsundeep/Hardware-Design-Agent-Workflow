# Script Catalog

Shared, deterministic tooling for the hardware feature workflow. Sits
alongside `knowledge/` as the second reuse layer: knowledge captures what
the org knows; scripts capture what the workflow can do predictably.

## Rules

1. **Reuse-first** — before hand-running any repeatable procedure, check
   this catalog. Before writing a new script, check this catalog.
2. **Promote on second use** — a procedure worth running twice becomes a
   script: propose it through the command gate, add it here, register it
   in the table below in the same change.
3. **Predictable by construction** — stdlib-only python3 or POSIX shell;
   no network access; deterministic output; meaningful exit codes;
   `--help` text. A script never mutates a report/baseline history entry —
   append-only, same rule as the documents themselves.
4. **Scope** — generic workflow tooling lives here. IP-specific helpers
   (e.g. a testbench sweep runner for one IP) live in
   `<ip>/AgenticWorkflow/scripts/` and are registered in that feature's
   session report; promote them here only when a second IP needs them.
5. Scripts are still commands: the command gate applies when they execute
   or mutate anything. `scan`/`status`-style read-only invocations are
   covered by the active stage's approval.

## Catalog

| Script | Purpose | Example |
|---|---|---|
| `hw_report.py` | Session-report lifecycle: create per-feature folder + report (`init`), find in-progress work (`scan`, exit 10 if any — also lists pending job tickets), resume position (`status`), append stage sections (`append-section`, ordering-safe by construction), append stage/terminal markers (`stage-complete` — verifies the last section heading matches the marker and refuses while the stage has pending jobs —, `complete`, `abandon`), and job tickets for detached long-running EDA runs (`job-submit` records farm id + check command; `job-harvest` closes the ticket with an adjudicated result — the submit–detach–harvest protocol for large cores). The ONLY sanctioned way to touch markers and append sections. | `python3 scripts/hw_report.py job-submit --report <R> --stage S8.slice1 --ticket t1 --job-id 8812345 --check "bjobs -noheader 8812345"` |
| `sim_sweep.py` | S8 verification sweep: compile+run a parameterized testbench mode matrix (`iverilog -P` per mode, optional base run), verdict per row from pass/fail regex on sim output, PASS/FAIL table, exit 0 only on all-PASS. | `python3 scripts/sim_sweep.py --tb testbench_ez.v --rtl picorv32.v --base --base-silent-ok --modes WFI_TEST,RV32F_TEST` |
| `vcd_signals.py` | CLI waveform extraction for stage W (waveform confirmation) and S9 (failure review): print time-ordered value changes for named signals from a VCD (suffix-matched hierarchy, vectors in hex), or `--list` all signals. | `python3 scripts/vcd_signals.py testbench.vcd sleep mem_valid trap` |
| `log_digest.py` | Digest-first triage of large EDA logs (S8/S10/S11): streaming single pass (never loads the file), severity counts (FATAL/ERROR/WARNING), failure signatures clustered by normalized message (times/hex/decimals collapsed) with counts + first-occurrence line numbers, UVM report-summary lines, pass-marker count, optional ±N context excerpts. Exit 1 if any ERROR/FATAL found, 0 if clean. Read the digest; drill into the raw log only via windowed excerpts around the reported lines. | `python3 scripts/log_digest.py logs/regr.log --context 5 --out logs/regr.digest.md` |
| `token_usage.py` | S13 cost accounting: join the report's marker timestamps with harness transcript usage records → total and `--per-stage` token usage (input / output / cache-write / cache-read, deduped by message id, sidechains included) for one feature across sessions, plus USD cost per stage and per model (built-in API price table w/ 5m vs 1h cache-write split; unknown models reported UNPRICED — rate them via `--price MODEL=in,out`). | `python3 scripts/token_usage.py --report <REPORT.md> --per-stage` |

## Candidates (build on need, per rule 2)

- ISA/CSR encoding helpers (hand-assembling test instructions is
  error-prone — encode/decode from mnemonics instead; proven again on
  machine-trap-csr: one debug iteration was a mis-encoded S-type imm)
- executive-summary generator (report roll-up → `*_SUMMARY.html`; S13
  produces the page by hand today — promote once the format stabilizes)
- lint-triage differ (new-vs-pre-existing violation split for hw-lint)
- baseline appender (timestamped IP_BASELINE.md history rows)
