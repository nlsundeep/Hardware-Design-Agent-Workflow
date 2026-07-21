---
name: hw-lint
description: Static RTL lint signoff for a hardware change — run the repo's lint rule deck (or best available open tool), separate new violations from pre-existing ones, and manage waivers. Use as a signoff stage when the IP's signoff profile includes lint.
---

# Lint Signoff (Stage S11a, per-IP profile)

Deeper than the compile-lint inside verification (S8): this is rule-deck
lint signoff over the touched design scope. Runs only when the IP's
`signoff.profile` includes `lint`; otherwise report N-A.

## Tool resolution (in order)

1. `hw-agent.config.json` → `signoff.commands.lint` (exact command, gated).
2. IP_BASELINE.md §3 verified lint command.
3. Auto-detect, weakest last: SpyGlass/Ascent/vendor deck if the repo has
   its scripts → `verilator --lint-only -Wall -Wpedantic` → `iverilog -Wall`.
   State WHICH tier ran; a weaker tier is reduced evidence, not equivalence.
4. Nothing usable → status BLOCKED with the tool/owner needed. Never fake.

## Method

1. Scope = files in the Modified Files table + their instantiation parents
   (blast radius from dependency analysis). Never lint-fix the whole repo.
2. Run the tool; capture the log under `work/<ip>/AgenticWorkflow/logs/`.
3. **Triage: new vs pre-existing.** Run the same command on the pre-change
   revision (`git stash` / base commit) when cheap, or filter by touched
   lines. Only NEW violations block this stage; pre-existing ones are
   listed as observations, never drive-by fixed (hard rule 2).
4. Fix new violations through the modification gate (validator + user).
   Re-run until clean or BLOCKED.

## Waivers

- Use the repo's existing waiver mechanism (baseline §10/§12); never invent
  a parallel one. A waiver is a diff: modification gate applies.
- Every waiver needs a one-line justification and, where org rules require,
  a rule ID; "tool is noisy" is not a justification.

## Stage report

Append per report-template.md: tool + tier used, exact command, log path,
counts (new / pre-existing / waived), fixes applied, status:
PASS (zero new unwaived) / FAIL / BLOCKED / N-A (profile).

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
