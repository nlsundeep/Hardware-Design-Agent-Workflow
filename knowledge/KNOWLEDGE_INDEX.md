# Knowledge Index

The **only** knowledge file the agent always loads (Tier 0). Everything else
is pulled on demand via the `hw-knowledge` skill. Keep every entry to one line:
`- [Title](path-or-url) — scope: <when an agent needs this> — format: md-digest|pdf|xlsx|confluence`

Per-IP knowledge (datasheets, protocol specs, errata) is NOT indexed here —
it lives with the IP at `<ip>/AgenticWorkflow/knowledge/INDEX.md`, same
entry format, loaded alongside this index when working that IP.

> Placeholder repo note: entries below are examples of the expected shape.
> Replace them with your organization's real documents and links.

## Org-level rules (apply to ALL IPs — validator enforces)

- [RTL Coding Rules digest](org/rules/example-rtl-coding-rules.md) — scope: any RTL edit — format: md-digest (source: Confluence)
- <!-- ADD: company CDC rules, DFT rules, security/safety rules, naming standards -->

## Department rules & flows

- <!-- ADD: dept lint/synth/sim flow docs, tool version matrices, signoff checklists -->
- <!-- e.g. - [ASIC Flow Handbook digest](dept/flows/asic-flow.md) — scope: verification & signoff stages — format: md-digest (source: PDF v3.2) -->

## Standard-block toolkits (use BEFORE designing anything from scratch)

- [Standard Blocks Catalog](toolkits/standard-blocks.md) — scope: dependency analysis & planning — format: md

## IP structure & document standards

- [IP Directory Structure](ip-template/STRUCTURE.md) — scope: repository discovery & new files — format: md
- [IP Standard Documents Checklist](ip-template/DOCS_CHECKLIST.md) — scope: documentation stage — format: md
- [IP Dependency Manifest spec](ip-template/DEPENDENCIES.md) — scope: dependency analysis — format: md

## Digest rules

Full documents (PDF/Excel/Confluence) are NEVER loaded wholesale into
context. Each gets a distilled markdown digest under `digests/` (or next to
its topic above) via the `hw-knowledge` skill; the digest cites
page/sheet/section for every extracted fact so humans can audit against the
source of truth. See [digests/README.md](digests/README.md).
