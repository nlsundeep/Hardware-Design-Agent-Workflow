# Session Report Template (hw-feature)

Copy-paste source for the per-feature session report at
`work/<ip>/AgenticWorkflow/<YYYY-MM-DD>_<feature-slug>/<YYYY-MM-DD>_<feature-slug>_REPORT.md`
(inside the feature's folder, created by `hw_report.py init`). The file is
APPEND-ONLY: the header is written once at S0; each stage exit appends one
stage section via `hw_report.py append-section` (never hand-placed — the
tool appends at the end, so section/marker ordering is correct by
construction); S13 appends the roll-up. Never rewrite earlier entries.

Timestamps: prose times in section headers and gate logs come from the
`date` command AT WRITE TIME — never estimated or continued from earlier
prose. Machine markers remain the only authoritative clock; a prose/marker
discrepancy is a defect to note, not to backfill.

## Machine markers (resume anchors)

Grep-able HTML comments — invisible when rendered, and the RELIABLE record
of workflow position (prose is never parsed for state). Appended, never
edited or deleted:

- after the header, at S0:  `<!-- WORKFLOW:START feature=<slug> ts=<iso> -->`
- after each completed stage-exit gate:  `<!-- STAGE:S<N>:COMPLETE ts=<iso> -->`
  (sliced stages MUST use slice-qualified ids — `S7.slice1`, `S8.slice1`, … —
  a bare `S7` marker on a sliced plan loses the mid-plan resume point;
  signoff checks: `S11a`…`S11e`)
- after the final roll-up:  `<!-- WORKFLOW:COMPLETE ts=<iso> -->`
- abandoned feature:  `<!-- WORKFLOW:ABANDONED reason="<...>" ts=<iso> -->`
- detached long-running tool job submitted (via `hw_report.py job-submit`):
  `<!-- JOB:S<N>[.sliceK]:t<K>:SUBMITTED job="<farm id>" check="<status cmd>" ts=<iso> -->`
- and once checked, logs digested, and adjudicated (`job-harvest`):
  `<!-- JOB:S<N>[.sliceK]:t<K>:HARVESTED result="PASS|FAIL|KILLED|LOST" ts=<iso> -->`

Resume rule: a report is in progress iff it has no terminal `WORKFLOW:*`
marker. Position = last `STAGE:*` marker; any section after it lacking its
marker is a mid-flight stage to CONTINUE (`(resumed)` entries), not redo.
A job is PENDING iff SUBMITTED with no matching HARVESTED —
`stage-complete` refuses while its stage has pending jobs, and
`scan`/`status` list pending tickets with their check commands so a cold
session knows exactly what to run. One command answers "where are we":
`grep -o '<!-- [A-Z]*:[^ ]*' <report>`.

## Header block (written once, at S0)

```markdown
# Feature Session Report: <feature title>

| Field | Value |
|---|---|
| IP / repo | <ip-name> (`work/<ip>/`), remote <url or none> |
| Feature request (verbatim) | "<user's request>" |
| Mode | SUPERVISED / AUTONOMOUS |
| Harness / model | <e.g. Claude Code / Copilot agent mode + model id> |
| Started | <YYYY-MM-DD HH:MM TZ> |
| Report status | IN PROGRESS |
```

## Stage section (appended at every stage exit)

```markdown
---
## S<N> <Stage name> — <STATUS>
<YYYY-MM-DD HH:MM–HH:MM TZ> · skill: `hw-<skill>`

**Gate log** (authorizations verbatim)
| Time | Actor | Authorization / verdict | Gated action |
|---|---|---|---|
| HH:MM | user | "<verbatim>" | <stage entry / command / diff N> |
| HH:MM | hw-validator | APPROVE / APPROVE-WITH-NOTES / REJECT | <diff N> |

**Commands run**
| Command | Approved by | Result |
|---|---|---|
| `<exact command>` | user @HH:MM / stage approval | PASS / FAIL / output note |

**Files touched**
| File | Plan step | Status | Validator | User |
|---|---|---|---|---|
| `<path>` | <#> | proposed/applied/rejected/reverted | <verdict> | <decision> |

**Context queries** (only when the handoff was insufficient)
| # | Question | Resolved via (artifacts / repo / stage re-query / user) | Answer |
|---|---|---|---|

**Job tickets** (only when the stage submitted detached long-running jobs)
| Ticket | Job id | Submit command | Check command | Logs / artifacts | Digest | Result |
|---|---|---|---|---|---|---|
| t1 | <farm id> | `<bsub/qsub ...>` | `<status cmd>` | `<run dir / log paths>` | `logs/<name>.digest.md` | pending / PASS / FAIL |

**Findings / decisions** — <what was learned or decided; rule IDs cited>
**Handoff** — <stage brief for the next stage, written for a COLD reader
with no chat access: exact repo-relative paths, key facts and decisions,
open questions, blockers. This is the next stage's STARTING context — gaps
are resolved through the context-query ladder, but a handoff that triggers
recurring queries is a defect to fix here, not downstream.>
**Stage-exit gate** — validator (Mode 2): <APPROVE / APPROVE-WITH-NOTES /
REJECT + alignment findings A1–A5> · user: "<verbatim approval, HH:MM>"
```

STATUS is one of: PASS, FAIL, PARTIAL (weaker-tier evidence, e.g.
structural review instead of tool signoff — name the tier), SKIPPED (with
reason — SKIPPED is never PASS), BLOCKED (with owner/contact), N-A
(conditional stage not triggered / signoff check not in the IP profile).
Omit empty tables (e.g. no files touched in discovery stages).
Repeated S7/S8 slices append a new section each pass: `S7 (slice 3) …`;
S11 signoff appends one subsection per profile check (11a…11e).

## Final roll-up (appended at S11)

```markdown
---
## Final Roll-up — <YYYY-MM-DD HH:MM TZ>

**Executed path** — mermaid `flowchart TD` of the stages actually run,
including S6→S7 slice repeats and any S8/S9 loops taken.

**Authorization log** — consolidated table of every user authorization
(time, verbatim text, gated action) across all stages.

**Verification evidence** — one row per check: | Check | Command | Result |.
Include SKIPPED rows with reasons.

**Deliverables** — branch, commit hashes + messages, push status, PR link.

**Token usage & cost** — output of
`python3 scripts/token_usage.py --report <this report> --per-stage`,
pasted verbatim (totals row + cost-by-model block minimum). Computed from
marker timestamps × harness transcripts, so it works across sessions; USD
comes from the script's per-model PRICING table (API list prices — unknown
models are reported UNPRICED, never guessed; supply `--price` to rate
them). If transcripts are unavailable, write "UNAVAILABLE (no
transcripts)" — never estimate.
(Lives here, not in the header: the header is written once at S0 and is
append-only; usage is only known at the end.)

**Remaining work** — deferred items and natural next slices.

**Executive summary page** — path of the generated
`<date>_<feature-slug>_SUMMARY.html` (same folder). Written AFTER this
roll-up, FROM this roll-up — the report stays the single source of truth.

**Report status** — COMPLETE / ABANDONED (with reason). "Interrupted" is
never written — it is the implicit state of any report with no terminal
`WORKFLOW:*` marker, and the startup scan will find it.

## Executive summary page (generated at S13, after the roll-up)

`<date>_<feature-slug>_SUMMARY.html`, in the feature folder next to this
report. A distillation of the roll-up for a reader who will not open the
report — same audience rules as the Handoffs (cold reader, no chat).

- **Self-contained offline HTML**: full `<!doctype html>` document, inline
  CSS only, no external resources, light + dark via
  `prefers-color-scheme` — it must open via `open <file>`. Same rule as
  the wave-review page: the workflow directory owns the canonical copy;
  a hosted copy (e.g. an Artifact) is optional and never replaces it.
- **Content, in order**: title + IP/branch/commit/date + status badge;
  TL;DR paragraph; outcome-at-a-glance table (tests, lint, synth, wave
  verdict, diff size, debug iterations, tokens AND USD cost);
  workflow-executed diagram (inline SVG — no mermaid/CDN — showing the
  stages actually run, human gates, slice/debug loops taken, and a
  not-run line for skipped/N-A stages); what changed (added/removed/
  docs); key human decisions with verbatim-faithful choice and why it
  matters; cost section (per-model table + rates + biggest driver, from
  `token_usage.py`; note API-equivalent vs subscription); risks &
  remaining work; deliverables table naming the sibling files.
- **Honesty**: derived from the report only — never a second source of
  truth. SKIPPED/deferred/BLOCKED items appear with their reasons; a
  summary that hides a red row is a defect.
```
