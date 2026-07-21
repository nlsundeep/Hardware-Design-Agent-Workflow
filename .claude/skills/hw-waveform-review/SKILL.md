---
name: hw-waveform-review
description: Review simulation traces and waveforms to explain a hardware failure or confirm behavior, using CLI-first flows wherever possible. Use after verification failures, during debug, or when the user asks for waveform-based analysis.
---

# Waveform Review (Stage S9, conditional)

Goal: explain behavior from a simulation run using the smallest useful slice of
waveform/log evidence. Prefer CLI extraction over GUI inspection so runs stay
scriptable, repeatable, and auditable.

Review focus: start from the requested behavior change and the implemented
delta. Review the signals, windows, and artifacts most directly touched by the
requested change before expanding to unrelated surrounding activity.

## When to use

- Verification failed with timeout, assertion, handshake stall, bad state
  transition, or data mismatch and logs alone are not enough.
- A simulator produced `.vcd`, `.fst`, `.wlf`, `.ghw`, or similar traces and
  the user wants root-cause analysis.
- The user explicitly asks for waveform review or signal-by-signal timing.
- **Confirmation mode (stage W)** — the orchestrator offers it after S11,
  before S12: review the PASSING directed test's trace and confirm the
  feature's key signals match the arch note's claimed behavior. Same
  procedure and output format; "Failure anchor" becomes "Confirmation
  anchor" and the verdict is CONFIRMED / CONTRADICTS-ARCH (reopens S10).
- **User-package mode (stage W, second choice)** — produce artifacts for
  the USER's own review instead of (or alongside) the AI verdict, in the
  feature's folder `<ip>/AgenticWorkflow/<date>_<feature-slug>/`: (1) a
  `.gtkw` GTKWave save file preloading the
  feature's key signals with named markers at the key events; (2) a
  `*_WAVE_REVIEW.md` checklist — numbered KEY POINTS TO REVIEW, each with
  marker/time, signals to look at, and the expected observation, plus the
  exact `gtkwave` open command; (3) a rendered annotated timing view of
  the same window, SAVED LOCALLY as a self-contained standalone HTML file
  (inline CSS/JS, full `<!doctype html>` document, no external resources —
  it must open offline via `open <file>`) in the same feature folder;
  publishing a hosted copy (e.g. an Artifact) is optional and never
  replaces the local file — the workflow directory owns the canonical
  copy. Key points come from the arch note's verification hooks, not
  generic boilerplate.

## CLI-first policy

1. Prefer simulator/log options that increase textual observability first:
   pass/fail markers, assertion names, transaction logs, `$display`, UVM
   verbosity, protocol monitor summaries.
2. Prefer non-GUI waveform tooling second: `grep`, `awk`, `sed`, `vcd2fst`,
   `fst2vcd`, `surfer`, `gtkwave -S`, simulator dump utilities, or repo-owned
   helper scripts.
3. Use interactive GUI waveform viewing only when the CLI path cannot answer
   the question; say why before proposing it.

## Procedure

1. **Anchor the question** — name the requested change, the implemented files
  or signals under review, the failing test, top module, clock/reset,
  expected behavior, and the first suspicious timestamp/cycle from the log.
2. **Locate artifacts** — identify the exact log and trace files from the
   verification run. Do not resimulate yet if existing artifacts are enough.
3. **Trim the window** — focus on ±20 cycles (or the smallest practical time
   range) around the first failure signature.
4. **Select signals** — start with clock, reset, changed interfaces/regs,
   valid/ready or req/ack, state, counters, error flags, and the failing
   data/control signals. Expand only when the current set cannot discriminate
   hypotheses.
5. **Explain causality** — report what changed first, what should have changed,
   and which condition blocked or corrupted the expected behavior.
6. **Recommend next action** — code fix, test expectation update, higher-
   verbosity rerun, narrower rerun with extra dump signals, or escalate.

## CLI tactics

- Search logs for the first failing marker before opening traces.
- If a VCD is huge, generate a smaller derivative around the failing window
  when the toolchain supports it; otherwise sample only the needed signals.
- When a repo has helper scripts (`showtrace.py`, protocol decoders, custom
  dump post-processors), prefer them over inventing one-off parsing.
- If you add temporary debug dumping, keep it minimal and remove it before the
  final verification run.

## Output: waveform review report

```
Failure anchor: <test/log marker/time or cycle>
Requested change under review: <feature/fix and touched RTL/test delta>
Artifacts: <log path>, <wave path>
Window reviewed: <time/cycle range>
Signals reviewed: <list>
Observed behavior: <what happened>
Expected behavior: <what should have happened>
Root-cause hypothesis: <one sentence>
Confidence: high | medium | low
Next action: <smallest discriminating fix or rerun>
```

## Honesty rules

- If the trace does not contain the needed signal, say so; do not infer it as
  fact from adjacent behavior alone.
- If the waveform and log disagree, report both and prefer the earlier source
  of evidence.
- If no CLI tool in the environment can decode the trace format, report the
  gap and offer the least-invasive conversion or rerun needed.
## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
