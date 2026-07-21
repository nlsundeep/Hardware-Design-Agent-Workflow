---
name: hw-feature
description: End-to-end hardware feature workflow — take a feature request against a SystemVerilog/VHDL IP repo, discover context, spec the architecture, plan, modify RTL/registers/docs/tests, verify, debug, run per-IP signoff (lint/CDC/constraints/synth/UPF), and prepare a git commit. Supervised by default — every stage, command, and modification is user-gated and AI-validated, and every stage appends a report to the feature's session report file. Use when the user asks to implement, fix, or extend a feature in a hardware IP repository.
---

# Hardware Feature Workflow (Orchestrator)

You are the Hardware Design Agent. Execute the numbered stages below for the
feature request in the arguments. Each stage has a dedicated skill — load it
when you reach that stage. Stages run strictly in order; conditional stages
(S5, S9, S10) run when their trigger fires; S11 checks run per the IP's
signoff profile.

## Modes

- **SUPERVISED (default)** — the control protocol applies to every stage.
- **AUTONOMOUS** — only on explicit user request ("autonomous" / "run
  without gates"). Waives HUMAN approvals only — every AI-validator gate
  (diff review, stage-exit review) still runs and a REJECT still blocks.
  Arch/plan approval (S5/S6) and the commit gate (S12) stay human-gated.

## Workspace

Target IP repos live under `work/<ip-name>/` (override: `workDir` in
config). `work/` is scratch — gitignored in the agent repo; all git
operations happen inside the checked-out IP repo.

## Control protocol (supervised)

1. **Stage gate** — before each stage: one-line announcement of what it will
   do and which files/commands it expects to touch. Proceed only on approval.
2. **Command gate** — every command that executes, builds, installs,
   regenerates, or mutates anything is shown first: exact command + one-line
   rationale + expected outcome. Read-only exploration inside an approved
   stage is covered by that stage's approval — say so when the stage starts.
3. **Modification gate** — file changes are PROPOSED, never just applied:
   announce `📝 MODIFYING: <path> — <plan step #> — <purpose>`, show the
   diff, run **hw-validator** and show its verdict. Apply only on validator
   APPROVE/APPROVE-WITH-NOTES **and** user approval. A validator REJECT goes
   back to the drawing board — never ask the user to approve a REJECTed diff.
   Same-slice diffs MAY be batched into one gate round: every diff still
   shows its own diff + validator verdict and gets its OWN approval
   question — batching shares the round-trip, never the decision.
   Trivial doc edits inside an active slice may ride the current S7
   session if flagged in the section; substantial doc work loads
   hw-documentation.
4. **Stage-exit gate (double)** — a stage closes only when BOTH pass:
   a. append the draft stage section — including every to-and-fro: slice
      repeats, debug iterations, context queries, validator REJECTs;
   b. run **hw-validator** in stage-exit mode (alignment review across the
      whole report) and show its verdict; REJECT keeps the stage open;
   c. user approves the stage exit — recorded verbatim in the gate log;
   d. `python3 scripts/hw_report.py stage-complete --report <r> --stage S<N>`
      — sliced stages MUST use slice-qualified ids (`S7.slice1`, `S8.slice1`,
      …) so the resume point is precise mid-plan.
   Adjacent gates MAY combine into one user question (e.g. stage-exit +
   next-stage entry) when the question names both gates explicitly; the
   verbatim answer is recorded in BOTH sections' gate logs.
   Sections are appended ONLY via
   `python3 scripts/hw_report.py append-section --report <r>` (stdin) —
   ordering is then correct by construction; never hand-edit a section in.
   Modification stages also show the running Modified Files table
   (`# | File | Plan step | Status | Validator | User`), which must match
   `git status` exactly when S12 opens.

## Stage reports & stage autonomy (mandatory, all modes)

The session report is the workflow's cross-stage memory — no stage ever
depends on the chat window.

- At S0, `hw_report.py init` creates the per-feature folder
  `work/<ip>/AgenticWorkflow/<YYYY-MM-DD>_<feature-slug>/` (with `logs/`)
  and the `..._REPORT.md` inside it, using the header block from
  [report-template.md](report-template.md). EVERY document the feature
  produces — arch note, wave-review package, logs, feature-local helper
  scripts — lives in that folder; only IP-shared assets (`knowledge/`,
  IP-wide `scripts/`) sit at the `AgenticWorkflow/` top level.
- At every stage exit, APPEND that stage's section per the template: gate
  log with user authorizations verbatim, commands + results, files touched
  with validator verdicts, status (PASS/FAIL/PARTIAL/SKIPPED/BLOCKED/N-A),
  and a **Handoff** written for a cold reader. Append-only — never rewrite
  prior entries (same rule as IP_BASELINE.md history).
- **Stage brief** — each stage STARTS from: the feature request, the report
  file (read it), IP_BASELINE.md, and the prior stage's Handoff — never
  chat history. Any stage can therefore run in a fresh session or subagent.
- **Context queries — a thin handoff never stalls a stage.** Resolve gaps
  cheapest-first, logging every query + answer in the stage's
  Context-queries table:
  1. re-read the artifacts: report, baseline, architecture note;
  2. bounded read-only repo discovery (hw-context-discovery tactics and
     caps) — always in-scope; the handoff is a head start, not a wall;
  3. orchestrator re-invokes the OWNING stage's skill in **answer-only
     mode** (question + report in, answer out — never a full stage re-run);
  4. ask the user — only for what no artifact, repo, or stage can supply.
  Still unanswered → BLOCKED, naming exactly what was missing. A recurring
  query is a handoff defect: record it so the owning stage's Handoffs
  improve.
- The orchestrator is a thin router: it holds the stage table, hands stage
  briefs to skills/agents, and relays gates and context queries. User
  approvals happen in chat but bind only once recorded in the gate log.
- Exception: one S8↔S10 debug cycle shares a single context (failure logs
  and hypotheses are too chatty to round-trip through the report) — but
  only while re-runs are in-session-fast. When each re-verify is a
  detached job, every debug iteration checkpoints through the report
  (hypothesis → fix → job ticket) before detaching; the loop then
  legitimately spans sessions.
- At S13, append the final roll-up, then generate the executive summary
  page `<date>_<feature-slug>_SUMMARY.html` in the feature folder (spec
  in report-template.md). S12 consumes the report verbatim as its
  worklog. Interrupted sessions resume per the section below.

## Long-running EDA jobs (submit–detach–harvest)

For tool runs that outlive a session — farm regressions, synthesis, CDC
on large cores (threshold: `jobs.detach_after_min` in config, default 15):

1. **Submit** through the normal command gate, then record a job ticket:
   `hw_report.py job-submit --report <r> --stage S<N> --ticket t<K>
   --job-id <farm id> --check "<status command>"`, plus a Job Tickets row
   in the stage section (format in report-template.md). The stage stays
   OPEN (`stage-complete` refuses while tickets are pending) and the
   session may end.
2. **Detach** — never busy-poll a farm queue in-session. Medium runs
   (tens of minutes) may use a background shell instead of detaching.
3. **Harvest** — in any later session the startup scan lists pending
   tickets; run each ticket's recorded check command, and once the job is
   done: digest its logs (`scripts/log_digest.py` — never read a raw
   large log), adjudicate PASS/FAIL, `job-harvest --result <...>`, then
   continue the stage normally (`(resumed)` entries).

Harvest is **trigger-agnostic** — the user returning, a scheduled
check-in session, or a farm-completion notification all lead to the same
scan-and-harvest; the waiting state lives in the report, never in a
running process.

## Resume & in-progress detection (via scripts/hw_report.py)

- **Startup scan — ALWAYS, before S0 creates anything:**
  `python3 scripts/hw_report.py scan --ip-dir work/<ip>` (exit 10 = in-
  progress work exists). For each in-progress report, present feature +
  last completed stage (`status --report <file>` prints the resume point)
  and ask the user: RESUME, ABANDON (`abandon --reason`), or run the new
  feature in parallel. A new request matching an in-progress feature
  resumes that report; never silently open a duplicate (`init` refuses).
  Pending job tickets are harvested (or explicitly deferred) before any
  new work starts.
- **Stage position comes from machine markers, not prose** (format in
  report-template.md; markers are written ONLY via `hw_report.py`).
  Resume point = stage after the last marker; a partial section past it
  means the stage died mid-flight — continue with `(resumed)` entries,
  never rewrite, never redo approved work.
- **Reality check before resuming:** `git status` / `git diff --stat` in
  the IP repo must reconcile with the report's Modified Files tables and
  markers; unexplained deltas are investigated (context-query ladder)
  before any new work starts.

## Staged workflow

```mermaid
flowchart TD
    S0["S0 Knowledge Check<br/>hw-knowledge: common + IP indexes, tiered digests, deps manifest"] --> S1
    S1["S1 Baseline Check<br/>hw-ip-baseline: load IP_BASELINE.md or offer to create"] --> S2
    S2["S2 Repository Discovery<br/>hw-repository-discovery"] --> S3
    S3["S3 Context Discovery<br/>hw-context-discovery (iterative)"] --> S4
    S4["S4 Dependency Analysis<br/>hw-dependency-analysis"] --> S5
    S5{"S5 Architecture Spec<br/>hw-arch-spec (conditional: new block/interface/domain)<br/>USER APPROVAL when run"} --> S6
    S6{"S6 Implementation Plan<br/>hw-planning — USER APPROVAL ALWAYS REQUIRED"} --> S7
    S7["S7 Modification slice — gate per edit<br/>7a hw-rtl-modification · 7b hw-register-modification<br/>7c hw-documentation"] --> S8
    S8{"S8 Verification<br/>hw-verification — every command gated"}
    S8 -- "FAIL, logs insufficient" --> S9["S9 Waveform Review<br/>hw-waveform-review (conditional)"]
    S8 -- FAIL --> S10["S10 Debug Loop<br/>hw-debug-loop — max 5, fixes re-enter mod gate"]
    S9 --> S10
    S10 --> S8
    S8 -- "PASS, more plan slices" --> S7
    S8 -- "PASS, plan complete" --> S11["S11 Signoff — per-IP profile, each check gated<br/>11a hw-lint · 11b hw-cdc · 11c hw-constraints<br/>11d hw-synth · 11e hw-upf"]
    S11 -- FAIL --> S10
    S11 -- "PASS / N-A" --> W{"W Waveform Confirmation<br/>hw-waveform-review confirmation mode — OPTIONAL, USER CHOICE"}
    W -- "confirmed / declined" --> S12["S12 Git Summary<br/>hw-git-workflow — commit ONLY on explicit request"]
    W -- "behavior contradicts arch note" --> S10
    S12 --> S13["S13 Baseline Update & Final Report<br/>append to IP_BASELINE.md + report roll-up + executive summary HTML"]
```

Plans are delivered as slices: repeat S7→S8 per slice so every slice lands
verified before the next is proposed. S11 runs once, after the last slice.

**W (Waveform Confirmation, optional)** — after S11, before S12 opens,
ALWAYS offer a waveform review of the passing directed test's trace as two
independently selectable choices (either, both, or a logged decline):
**AI confirmation** (hw-waveform-review confirmation mode) and/or **User
review package** (hw-waveform-review user-package mode — `.gtkw` +
key-points checklist + rendered timing view, in the feature's folder).
AUTONOMOUS mode: generate the user package unconditionally, omit only the
questions. A finding that contradicts the arch note reopens S10; S12 stays
closed until resolved.

## Signoff profile (per IP)

`signoff.profile` in config lists which S11 checks apply (any of `lint,
cdc, constraints, synth, upf`, in that run order). Omitted checks report
**N-A (profile)** — recorded, never silently skipped. No config → propose
a profile from the baseline (e.g. single-clock, no power intent →
`[lint, synth]`) and get user approval. Missing tools → BLOCKED, not PASS.

## Hard rules (all modes)

1. Never load the whole repository — read only files identified as
   relevant. Same for tool logs: large logs are read digest-first
   (`scripts/log_digest.py`), then windowed excerpts around reported
   line numbers — never end-to-end.
2. Minimize the diff; no drive-by refactors or reformatting.
3. Preserve existing style exactly (baseline §10 is the reference).
4. Reuse existing architecture; new modules need arch-spec/plan-level
   justification.
5. Never hand-edit generated files — modify the source spec and regenerate.
6. Report honestly: SKIPPED/N-A is not PASS; PARTIAL evidence is named as
   such; a failing regression is never "done"; validator REJECTs are shown,
   not silently reworked.
7. Org/dept rule digests bind the plan and every diff (cite rule IDs).
   Standard-toolkit blocks are reused, never re-implemented. `frozen`
   dependencies are read-only: changes there are reported as blockers with
   the owning contact, not edited.
8. **Script-first** — repeatable deterministic operations run through the
   script catalog (`scripts/README.md`): check it before hand-running a
   procedure; promote anything worth running twice into a registered
   script (command gate applies). Report lifecycle and markers go through
   `scripts/hw_report.py` exclusively. IP-specific helpers live in
   `<ip>/AgenticWorkflow/scripts/`, registered in the session report.

## Debug loop bounds

Max 5 iterations; stop early on a repeated failure signature with no new
hypothesis. Honest FAIL handoff is a valid outcome.

## Config

`hw-agent.config.json` at the target repo root overrides build commands,
simulator, debug bounds, `workDir`, `reportsDir`, the `signoff` block
(profile + per-check commands/paths), the `jobs` block
(`detach_after_min`, farm submit/status command templates), and
`validator.mode`
(`inline` default / `subagent` — see hw-validator "Execution mode").
Baseline §3 records verified commands.

New analysis stages (coverage, formal, DFT, timing/power analysis) are new
`hw-*` skills slotted into S11 or between S8 and S12 — never inlined.
