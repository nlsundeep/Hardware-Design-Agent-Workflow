---
name: hw-cdc
description: Clock-domain-crossing and reset-domain-crossing analysis for a hardware change — enumerate domains, find crossings introduced or modified by the diff, check synchronizer structures, run the repo's CDC tool when available. Use as a signoff stage when the IP's signoff profile includes cdc.
---

# CDC / RDC Signoff (Stage S11b, per-IP profile)

Runs only when `signoff.profile` includes `cdc`; single-clock IPs with no
new domains report N-A with the baseline §9 evidence line.

## Tool resolution (in order)

1. `signoff.commands.cdc` from config (Questa CDC / SpyGlass CDC / vendor
   script — exact command, gated).
2. Repo-owned CDC scripts discovered in baseline §3/§4.
3. No tool → **structural review** (below). Structural review is real but
   weaker evidence: report status at best PARTIAL, never PASS-equivalent
   to a tool run. If org rules require tool signoff → BLOCKED with owner.

## Method

1. **Domain map** — from baseline §9 plus the diff: list every clock and
   reset domain in scope, and which the change touches.
2. **Crossing inventory** — for each signal the diff adds/moves across
   domains: source domain → destination domain, signal class (level,
   pulse, bus, handshake), and the synchronizer structure claimed.
3. **Structure checks** (structural review or tool-report triage):
   - level: 2FF (or repo-standard N-FF) synchronizer, no logic between FFs
   - pulse: toggle/handshake pulse sync, no pulse-width loss
   - bus: gray-code counter, qualified capture, or async FIFO — never raw
     multi-bit sync
   - handshake/FIFO: repo's standard cells (org toolkit blocks are reused,
     never re-implemented — cite the block)
   - convergence/fanout: no reconvergence of independently synced copies
4. **RDC** — async reset assertion/deassertion crossings: deassert
   synchronized per repo scheme (baseline §9); no new reset domain without
   architecture-note coverage.
5. New violations fix via modification gate; waivers per repo mechanism
   with justification.

## Stage report

Append per report-template.md: domain map delta, crossing inventory table
(signal | from→to | class | structure | verdict), tool + command + log path
or "structural review", status: PASS / PARTIAL (structural only) / FAIL /
BLOCKED / N-A (profile or single-domain evidence).

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
