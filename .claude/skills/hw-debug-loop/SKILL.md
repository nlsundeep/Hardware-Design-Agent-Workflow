---
name: hw-debug-loop
description: Analyze failing hardware verification logs, find root cause, apply the minimal fix, and re-verify — bounded iteration until pass or no progress. Use when any verification stage fails.
---

# Debug Loop (Stage S10)

One failure at a time. One hypothesis at a time. Minimal fix. Re-verify.

## Per-iteration protocol

1. **Localize** — from the log files in the verification report, find the
   *first* real error (later errors usually cascade). Large logs go
   digest-first (`scripts/log_digest.py` — clustered signatures + line
   numbers), then read the region around the first hit — never the whole
   log. Cluster counts tell you whether many failures share one cause.
2. **Classify**:
   - *Syntax/elab* (parse error, unresolved module, port mismatch, width
     mismatch) → usually your edit; re-read the edited region.
   - *Binding/hierarchy* (module not found, package not compiled) → file
     lists / compile order — check if the build system needs new files added
     to a filelist (`.f`, `.core`, sim cfg).
   - *Test failure* (assertion, scoreboard mismatch, timeout) → read the
     failing check, then trace: is the RTL wrong, or does the test encode the
     *old* expected behavior that the feature legitimately changed?
   - *Infra* (license, tool missing, disk) → report to user, don't "fix" RTL.
3. **Hypothesize** — state the root cause in one sentence *before* editing.
   If you cannot, gather more evidence (add targeted `$display`/report
   statements or rerun one test with higher verbosity) instead of guessing.
4. **Fix minimally** — touch only files implicated by the hypothesis.
   Fix the implementation, not the test — unless the analysis shows the test
   asserts outdated behavior; then update the test and say so explicitly.
5. **Re-verify** — rerun from the failed stage (or just the failing test for
   speed), then confirm with the full stage before declaring the stage green.
6. **Log** the iteration: hypothesis → change → result.

## Bounds and honesty

- Max **5** iterations (config-overridable). On long-runtime IPs where
  each re-verify is a detached farm job, checkpoint every iteration
  (hypothesis → change → job ticket via `hw_report.py job-submit`) into
  the report before detaching — the loop then spans sessions, and the
  iteration count carries across them via the report, not memory.
- **Stop early** if: same failure signature twice with no new hypothesis, or
  the fix ideas are becoming speculative rewrites.
- Never weaken/delete a check to make regression pass. Never mark a test as
  skipped to get to green.
- On stop-without-pass, produce a handoff: what passes, exact remaining
  failures, hypotheses tested and ruled out, recommended next step. An honest
  FAIL handoff is a valid outcome of this loop.

## Cleanup

Remove any debug `$display`/verbosity changes you added before the final
verification run.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
