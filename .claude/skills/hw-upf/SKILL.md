---
name: hw-upf
description: Power-intent (UPF/CPF) signoff for a hardware change — map new logic to power domains, check isolation/retention/level-shifting needs, keep the power intent files in sync with the RTL. Use as a signoff stage when the IP's signoff profile includes upf.
---

# Power Intent Signoff (Stage S11e, per-IP profile)

Runs only when `signoff.profile` includes `upf`. IPs with no power intent
files and a single always-on domain report N-A with that evidence line.

## Locate

1. `signoff.upf` path(s) from config.
2. Discovery: `*.upf`, `*.cpf`, `power/`, `pwr/` (baseline §4).
3. Profile demands upf but no intent files exist → BLOCKED with owner;
   authoring initial power intent is architecture work (hw-arch-spec §5),
   not a signoff diff.

## Method — power delta for THIS change

1. **Domain mapping** — every new module/register/signal in the diff:
   which power domain does it land in (`create_power_domain` scopes)?
   New logic silently landing in the wrong domain is the #1 failure mode.
2. **Domain crossings** — signals the diff adds between domains:
   - into a switchable domain's boundary from outside → isolation strategy
     (`set_isolation`) with correct clamp value for the protocol
     (e.g. valid/req clamp LOW; active-low controls clamp HIGH)
   - across voltage domains → level shifter policy coverage
   - state that must survive power-down → retention (`set_retention`) or
     an architecture-note justification for re-init instead
3. **Always-on needs** — wake sources, monitors, or handshakes the feature
   adds must sit in (or be mapped to) the AON domain; cite the arch note.
4. **Control signals** — new isolation/retention/switch controls sequence
   correctly with the existing PMU/power sequencer; no new control invents
   a parallel sequencing scheme.
5. **Intent file sync** — UPF edits are diffs: modification gate applies.
   Scope names in UPF must be grep-verified against the RTL hierarchy.

## Tools

Vendor low-power static checkers (VC LP, Questa PA-static, etc.) via
`signoff.commands.upf` when configured — command gated, log captured.
Without a tool, the mapping/crossing review above is a **structural
review**: report PARTIAL at best, BLOCKED if org rules require tool
signoff. Never PASS on inspection alone.

## Stage report

Append per report-template.md: intent files touched, domain-mapping table
(new logic | domain | crossing controls | verdict), tool + command + log
path or "structural review", status: PASS / PARTIAL / FAIL / BLOCKED /
N-A (profile or single-domain evidence).

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
