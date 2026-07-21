# Hardware Design Agent — Workflow Blueprint

This document is the complete, self-contained specification of the Hardware
Design Agent workflow. Given to a capable coding agent as a prompt, it should
be sufficient to recreate the system: the skills, their scopes, the
communication contracts, the safeguards, and — most importantly — the
philosophy that every design decision follows from.

---

## 1. Mission

An AI agent that implements features in digital hardware IP repositories
(SystemVerilog/VHDL): discover the repo, gather minimal context, spec the
architecture, plan, modify RTL / register specs / docs / tests, verify,
debug, run signoff checks (lint/CDC/constraints/synth/UPF), and prepare a
git commit — under human supervision, with a complete audit trail, at
minimal token cost, deployable both on open-source IPs and inside an
enterprise with defined source-control policy, standard flows, and large
document piles.

## 2. Core philosophy (every rule below derives from these)

1. **The repo IS the agent.** No backend, no extension code. The agent is a
   set of plain-markdown skill playbooks executed by an agent harness
   (Claude Code, VS Code Copilot agent mode, or any tool-agnostic harness)
   that already provides file tools, terminal, search, and git. Reasoning is
   done by the LLM; playbooks constrain and direct it.
2. **The LLM decides; scripts execute.** Anything with one correct answer
   (workflow position, report lifecycle, log triage, encodings) must not
   depend on the model re-deriving it under context pressure. Deterministic
   operations live in a reuse-first script catalog. Judgment, tradeoffs, and
   gates stay with the model and the human.
3. **Artifacts are the memory; chat is ephemeral.** Everything a later
   stage, a resumed session, or another harness needs must live in files:
   the session report, the IP baseline, the knowledge digests. No stage may
   depend on chat history. This is what makes the workflow recoverable,
   auditable, and harness-portable.
4. **Minimal context, always.** Never load the whole repository. Read only
   what a ranked search identifies, within hard caps. Serve knowledge in
   token tiers, cheapest first. Heavy exploration happens inside a stage and
   dies with it; only the distilled handoff survives.
5. **Minimal diff, preserved style.** Touch only what the approved plan
   names. No drive-by refactors, no reformatting, no second reset style, no
   new module where an existing one extends. The IP's own conventions
   (captured in its baseline) outrank any general preference.
6. **Honest reporting is non-negotiable.** SKIPPED is not PASS. PARTIAL
   evidence is named as such (structural review ≠ tool signoff). BLOCKED
   states what is missing and who owns it. Exit codes are never trusted
   without reading logs. A failing regression is never "done". An honest
   FAIL handoff is a valid outcome.
7. **Human is the final authority; AI validation is always on.** Supervised
   by default: every stage, command, and file change is user-gated. An
   independent AI validator adversarially reviews every diff and every stage
   exit. Autonomous mode waives only human approvals (except plan and
   commit); AI gates never turn off.
8. **Append-only history.** Baselines, session reports, and digests append
   timestamped entries; they never rewrite what was previously recorded.
   Corrections are dated addenda. This is the audit trail's integrity rule.
9. **Build on need; improve on use.** Knowledge digests, scripts, and
   handoffs start minimal and densify exactly where real tasks exercise
   them: a lookup that falls through to the source updates the digest; a
   procedure run twice becomes a script; a handoff that triggers repeated
   queries is a defect to fix at its source.

## 3. Repository layout (the agent repo)

```
.claude/skills/hw-*/SKILL.md   ← the agent: 1 orchestrator + stage skills
.claude/skills/hw-feature/report-template.md  ← report format + markers
.github/copilot-instructions.md, .github/prompts/*.prompt.md, AGENTS.md
                               ← harness mirrors: POINT at skills, never
                                 duplicate their content
knowledge/                     ← common knowledge: KNOWLEDGE_INDEX.md (only
                                 always-loaded file), org/ dept/ toolkits/
                                 ip-template/ digests/
scripts/                       ← deterministic tooling; README.md catalog;
                                 hw_report.py owns report lifecycle/markers
work/<ip>/                     ← target IP checkouts (gitignored scratch);
                                 all git operations happen inside them
examples/                      ← hw-agent.config.json template, sample run
CLAUDE.md                      ← maintainer conventions (line budgets, how
                                 to extend)
```

Inside each target IP: `IP_BASELINE.md` (repo-derived AI reference) and
`AgenticWorkflow/` (session reports, logs/, optional knowledge/ and
scripts/ subdirs — travels and optionally commits with the IP).

## 4. The staged pipeline (S0–S13)

One stage per skill; the orchestrator (`hw-feature`) owns sequencing, stages
own tactics. Conditional stages run on trigger; signoff checks run per-IP
profile. Every stage carries its ID in its title.

| Stage | Skill | Scope |
|---|---|---|
| S0 | hw-knowledge | Load knowledge indexes (common + IP), pull task-relevant digests by tier, load dependency manifest. Create the session report (via script) after the startup resume scan. |
| S1 | hw-ip-baseline | Load `IP_BASELINE.md` if present (skip re-discovery of anything it answers); offer to create it on first contact. |
| S2 | hw-repository-discovery | Repo structure: RTL/DV/regspec/doc dirs, build system, simulator, real command names. Names before contents. |
| S3 | hw-context-discovery | Iterative search→rank→read loop for the minimum file set. Hard caps: ~3–5 files/iteration, 4 iterations, ~20 files. Big files read by region. |
| S4 | hw-dependency-analysis | Blast radius: upward/downward/sideways RTL, packages, interfaces, registers, docs, tests — plus the required "deliberately NOT touched" list (the minimal-diff contract). |
| S5 (cond.) | hw-arch-spec | For new blocks/interfaces/domains: micro-architecture note (overview, block diagram, interfaces, FSMs, clock/reset/power domains, regmap sketch, verification hooks, risks). User-approved; the plan must trace to it. |
| S6 | hw-planning | Step-by-step plan: every step names a file and a change; ordered to compile early; risks and not-doing list. **User approval always, every mode.** |
| S7 | Modification slices | 7a hw-rtl-modification (style-preserving surgical edits, all instantiation sites), 7b hw-register-modification (spec is source of truth; edit spec → regenerate; never hand-edit generated RTL), 7c hw-documentation (only invalidated doc sections; test delta required or justified). Every edit passes the modification gate. |
| S8 | hw-verification | lint → compile → smoke → regression, stop at first FAIL. Commands from config, then discovery, never invented. PASS requires clean exit code AND clean log signatures AND expected pass markers. |
| S9 (cond.) | hw-waveform-review | CLI-first trace analysis when logs are insufficient: trim window (±20 cycles), minimal signal set, causality explanation, confidence level. |
| S10 (cond.) | hw-debug-loop | One failure, one hypothesis, minimal fix, re-verify. Max 5 iterations; stop early on repeated signature. Never weaken a check to pass. Fixes re-enter the modification gate. |
| S11 (profile) | hw-lint, hw-cdc, hw-constraints, hw-synth, hw-upf | Signoff per the IP's `signoff.profile` (run order: lint → cdc → constraints → synth → upf). Omitted checks report N-A (profile) — recorded, never silent. Each check: tool resolution ladder (config command → repo scripts → open-tool fallback → BLOCKED), new-vs-pre-existing triage, waivers via repo mechanism with justification, evidence tier named (tool PASS vs structural-review PARTIAL). Failures route to S10. |
| S12 | hw-git-workflow | Branch name, repo-convention commit message, PR summary — consumed verbatim from the session report; `git status` must match the report's file tables. Commit only on explicit user request; never push unrequested. |
| S13 | hw-ip-baseline + roll-up | Append newly verified commands/quirks/recipes to `IP_BASELINE.md`; append the report's final roll-up; terminal marker. |

Plans are delivered as **slices**: repeat S7→S8 per slice so every slice
lands verified before the next is proposed. S11 runs once after the last
slice.

Cross-cutting skill: **hw-validator** (never edits, only verdicts):
- **Mode 1, per diff**: adversarial 9-point review (plan conformance,
  minimality, style fidelity, syntax/semantics, blast radius, generated-file
  rule, reset/clock, doc/test coherence, org-rule compliance by rule ID).
  Evidence re-derived from files, never trusted from the proposing stage;
  unknown = FAIL, not N-A.
- **Mode 2, per stage exit**: completeness, honest status, cross-stage
  alignment (implemented ≠ planned, verified ≠ implemented, documented ≠
  verified, constrained ≠ synthesized), handoff quality (cold-reader test),
  scope drift. The validator is the only actor with cross-stage breadth.
  Bounded read for cost: full draft section + prior sections' headings/
  status/Handoff/gate lines only, descending only on suspicion.
- Verdicts: APPROVE / APPROVE-WITH-NOTES / REJECT. A REJECT can never be
  overridden by asking the user; it returns work to the stage.

## 5. Control protocol (the four gates)

1. **Stage gate** — announce intent + expected touches; proceed on approval.
2. **Command gate** — every executing/mutating command shown first: exact
   command + rationale + expected outcome. Read-only exploration is covered
   by the stage approval (say so at stage start).
3. **Modification gate** — changes are PROPOSED: `📝 MODIFYING: <path> —
   <plan step> — <purpose>`, diff shown, validator Mode-1 verdict shown,
   applied only on validator non-REJECT AND user approval.
4. **Stage-exit gate (double)** — (a) append draft report section including
   every to-and-fro (slice repeats, debug iterations, context queries,
   REJECTs); (b) validator Mode-2 review; (c) user approval recorded
   verbatim; (d) machine marker appended via script.

Modes: SUPERVISED (default) applies all gates. AUTONOMOUS (explicit request
only) waives human approvals except S5/S6 plan and S12 commit; all AI
validator gates still run and REJECT still blocks.

## 6. Communication contracts (stage autonomy)

- **Session report** = the workflow's only cross-stage memory. One file per
  feature: `<ip>/AgenticWorkflow/<YYYY-MM-DD>_<feature-slug>_REPORT.md`.
  Header (request verbatim, mode, harness, timestamps) + one section per
  stage exit (gate log with verbatim authorizations, commands + results,
  files touched with verdicts, context queries, findings, Handoff,
  stage-exit gate line) + final roll-up (executed-path diagram, consolidated
  authorization log, verification evidence, deliverables, remaining work).
  Status vocabulary: PASS / FAIL / PARTIAL / SKIPPED / BLOCKED / N-A.
- **Stage brief** — a stage STARTS from exactly: the feature request, the
  report file, IP_BASELINE.md, and the previous stage's Handoff. Never chat
  history. Handoffs are written for a cold reader (exact paths, decisions,
  open questions); any stage can therefore run in a fresh session/subagent.
- **Context-query ladder** — a thin handoff never stalls a stage. Resolve
  gaps cheapest-first, logging every query + answer: (1) re-read artifacts;
  (2) bounded read-only repo discovery (always in-scope — the handoff is a
  head start, not a wall); (3) orchestrator re-invokes the owning stage in
  answer-only mode (question in, answer out, never a re-run); (4) ask the
  user. Still unanswered → BLOCKED naming what was missing. A recurring
  query is a handoff defect charged to the owning stage.
- **Exception** — one verification↔debug cycle shares a single context
  (logs and hypotheses are too chatty to round-trip); outcomes still
  reported per iteration.
- **Machine markers & resume** — grep-able HTML comments are the
  authoritative position record, written only by the report script:
  `WORKFLOW:START`, `STAGE:S<N>:COMPLETE` (only after the full stage-exit
  gate; slices as `S7.slice2`, checks as `S11a`), `WORKFLOW:COMPLETE` /
  `WORKFLOW:ABANDONED reason=…`. A report with no terminal marker is
  in-progress by definition. **Startup scan is mandatory** before creating
  anything: list reports, flag in-progress ones (feature, last stage, age),
  ask RESUME / ABANDON / parallel-new; never silently open a duplicate.
  Before resuming, reconcile `git status` against the report's file tables;
  unexplained deltas are investigated first. A partial section after the
  last marker = mid-flight stage: continue with `(resumed)` entries, never
  rewrite.

## 7. Knowledge layer (two scopes, token tiers)

- **Common** (org/dept): `knowledge/` or shared checkout — org rules, dept
  flows, standard-block toolkit catalog, IP-structure templates, digests.
- **IP-specific**: `<ip>/AgenticWorkflow/knowledge/` + `INDEX.md` — digests
  of datasheets, protocol specs, errata. Baseline covers what the repo
  contains; IP knowledge covers external documents about it. Layering on
  conflict: IP > dept > org.
- **Tiers** — 0: index lines (only always-loaded tier); 1: digest ABSTRACT
  (≤15 lines: scope, key facts, SECTION MAP with digested yes/no flags +
  source locations); 2: one digest section; 3: the source, page-ranged.
  Stop at the first tier that answers; every Tier-3 fall-through is a
  digest defect fixed in-session (append fact + citation).
- **Lazy digestion** — on first need: TOC-only read → ABSTRACT + complete
  SECTION MAP; digest only the sections the current task needs. The map is
  whole from day one; content fills in on demand. Digests carry stable rule
  IDs cited in plans/verdicts/commits; every fact carries a page/sheet/
  section citation; digests are reviewed like code.
- **Dependency manifests** — `ip.deps.*`: `frozen` deps are read-only
  (needed changes = blockers with owning contact), `consumers` = mandatory
  upward blast radius.

## 8. Script layer (predictable programming)

`scripts/` + `scripts/README.md` catalog. Rules: reuse-first (check before
hand-running or writing); promote on second use (through the command gate,
registered in the same change); stdlib-only, no network, deterministic,
meaningful exit codes; append-only toward reports/baselines. Generic tooling
in the agent repo; IP-specific helpers in `<ip>/AgenticWorkflow/scripts/`,
promoted up when a second IP needs them. Seed script `hw_report.py`:
init / scan (exit 10 = in-progress found) / status / stage-complete /
complete / abandon — the only sanctioned writer of markers, with guards
(duplicate-init refusal, no append past terminal).

## 9. Configuration (per IP: `hw-agent.config.json` at IP root)

Optional; omitted fields auto-detected during discovery. Fields:
`knowledgeBase`, `simulator`, `commands` {lint, compile, smoke, regression},
`registerFlow` {format, spec, regenerate}, `paths` {rtl, dv, docs},
`signoff` {profile: subset of [lint, cdc, constraints, synth, upf],
commands, constraints, upf}, `debug` {maxIterations}, `workDir`,
`reportsDir`. No signoff config → propose a profile from the baseline and
get user approval. Missing tools → BLOCKED, never a faked PASS.

## 10. The IP baseline

`IP_BASELINE.md`, generated by one read-only pass on first contact:
identity, quick facts, **verified commands** (with PASS/SKIPPED evidence),
directory map, module hierarchy, parameters, interfaces, registers,
clock/reset/CDC, **coding style profile**, verification architecture,
known quirks, change recipes — all with `file:line` citations. Living
document: timestamped Update History, append-only. Every later stage cites
it instead of re-discovering.

## 11. Maintainer conventions (how to extend without erosion)

- One stage per skill. New analysis capabilities (coverage, formal, DFT,
  timing/power analysis) = new `hw-<name>` skill + one line in the
  orchestrator diagram — never inlined into existing skills.
- Stage skills ≤ ~120 lines (they load into context on use); orchestrator
  ≤ ~180 (it owns the control protocol) — push format detail to
  report-template.md first.
- Harness mirrors point at skills; duplicating content into them is a bug.
- Keep the status vocabulary, gate names, and stage IDs consistent across
  every file; a periodic consistency audit is part of maintenance.

## 12. Recreation instructions

To rebuild this system from this document alone: create the repo layout
(§3); write the orchestrator skill implementing §4's pipeline, §5's gates,
§6's contracts verbatim (with the mermaid stage diagram); write each stage
skill with its §4 scope plus: its stage ID in the title, inputs-as-stage-
brief, tool-resolution ladder where tools are involved, an explicit
stage-report section listing what it appends, and the script-first pointer;
write the validator with both modes; write the report template (header,
stage section, roll-up, marker definitions); implement `hw_report.py` per
§8; seed `knowledge/` and `scripts/` with their README contracts; add the
config template (§9); mirror entry points for each harness. Then run one
real feature end-to-end and let the session report tell you which handoffs,
digests, and scripts to improve — per philosophy §9, the system is designed
to be completed by use, not by speculation.
