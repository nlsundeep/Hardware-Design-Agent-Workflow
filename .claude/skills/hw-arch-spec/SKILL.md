---
name: hw-arch-spec
description: Produce or update a micro-architecture specification for a hardware feature before implementation planning — block diagram, interfaces, FSMs, clock/reset/power domains touched, register map sketch. Use for new blocks or large features; skip for small localized edits.
---

# Architecture Specification (Stage S5, conditional)

Runs between dependency analysis and implementation planning, only when the
feature is big enough to need micro-architecture definition first: a new
block/module, a new interface, a new clock/reset/power domain, or a change
the user or org rules flag as architecture-level. For small localized edits,
report N-A and hand off directly to planning.

## Inputs (stage brief)

Feature request, session report (prior Handoffs), IP_BASELINE.md. No chat
context. Org/dept architecture rules from the knowledge digests bind this
stage — cite rule IDs in the spec.

## Output: Architecture Note

Write `work/<ip>/AgenticWorkflow/<date>_<feature-slug>/<date>_<feature-slug>_ARCH.md`
(inside the feature's folder, next to its report; or the repo's own
architecture doc location if baseline §4 shows one — then the modification
gate applies). Sections, all mandatory (mark N-A explicitly when empty):

1. **Overview** — problem, chosen approach, alternatives rejected and why.
2. **Block diagram** — mermaid `flowchart`/`block-beta` of affected hierarchy;
   new blocks highlighted; reuse existing module names from baseline §5.
3. **Interfaces** — new/changed ports, protocols, handshakes; direction,
   width, timing contract per signal.
4. **Behavior** — FSMs (mermaid `stateDiagram`), pipelines, counters,
   arbitration; corner cases and error behavior.
5. **Clock / reset / power domains** — domains touched (baseline §9),
   crossings introduced, synchronizer strategy, UPF impact yes/no.
6. **Register map sketch** — new/changed CSRs: name, offset, access, reset
   value, side effects. Feeds hw-register-modification.
7. **Verification hooks** — what a directed test must prove; observability
   (status/debug signals) the design must expose.
8. **Risks & open questions** — for the planning stage to resolve or gate.

## Rules

- Architecture is PROPOSED like any diff: present the note, run
  hw-validator on it, and get user approval before planning starts.
- The implementation plan (next stage) must trace every step to a section
  of this note; untraceable plan steps are scope creep.
- Reuse before invention: prefer extending existing blocks/interfaces from
  the baseline over new ones; new modules need explicit justification here.
- Keep it implementation-ready but minimal — no boilerplate sections about
  things the feature does not touch.

## Stage report

Append per report-template.md: spec location, validator verdict, user
approval verbatim, open questions handed to planning, status
(PASS = approved spec / N-A = stage skipped with one-line reason).

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
