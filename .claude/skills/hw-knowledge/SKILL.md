---
name: hw-knowledge
description: Two-scope knowledge layer — common/org knowledge and per-IP knowledge — served in token tiers (index line → digest abstract → digest section → source) so every lookup costs the minimum context. Uses existing digests when present, builds them lazily on first need, and updates them whenever a lookup falls through to the source. Use at workflow start, on any rule/flow/spec question, or when the user provides a new document.
---

# Knowledge (Stage S0 + on-demand) — two scopes, token tiers, build/update on need

## Scopes & locations

| Scope | Location | Index | Holds |
|---|---|---|---|
| **Common** (org/dept) | `knowledge/` in the agent repo, or shared checkout via `knowledgeBase` in config | `KNOWLEDGE_INDEX.md` | org rules, dept flows, toolkit catalog, IP-structure templates, digests of shared documents |
| **IP-specific** | `<ip>/AgenticWorkflow/knowledge/` (travels and commits with the IP) | `INDEX.md` (same one-line entry format) | digests of the IP's datasheet/spec PDFs, protocol standards it implements, errata, tapeout notes, bring-up quirks |

Layering on conflict: IP overrides dept overrides org. `IP_BASELINE.md`
remains the repo-derived reference; IP knowledge covers what the repo
does NOT contain (external documents about the IP).

## Token tiers — answer at the cheapest tier that suffices

| Tier | Cost | What loads |
|---|---|---|
| 0 | ~1 line/doc | Index entries (both scopes) — the only always-loaded tier |
| 1 | ~15 lines | A digest's ABSTRACT block: scope, key facts, section map |
| 2 | ~30–80 lines | One digest section, chosen via the section map |
| 3 | pages | The SOURCE document, page/sheet-ranged — last resort |

Discipline: stop at the first tier that answers. Loading a whole digest
when its abstract answers, or a source when a section answers, is a
context leak. **Every Tier-3 fall-through is a digest defect**: append the
found fact (with citation) to the digest in the same session, so the next
lookup stops at Tier 2. Log lookups that cost Tier 3 in the stage's
Context-queries table.

## Lookup protocol (every workflow run)

1. Locate both scopes (config `knowledgeBase` else `knowledge/`; IP scope
   under `<ip>/AgenticWorkflow/knowledge/`). Missing scope → say so once,
   continue.
2. Load ONLY the index files (Tier 0). Pick entries whose scope matches
   the task; descend tiers per the discipline above.
3. Cite rule IDs (e.g. `RTL-003`) in plans, validator verdicts, and commit
   messages — never vague "per policy".
4. Never bulk-load source documents mid-run. A missing digest for a needed
   topic triggers the build-on-need path below — with the user's approval,
   never silently reading a 400-page PDF mid-task.

## Build on need (lazy digestion)

When a needed document has no digest (or a needed section is undigested):

1. Read the source's TOC/structure only; write the digest's ABSTRACT block
   and a SECTION MAP listing every section with a `digested: yes/no` flag
   and source location (`pp. 41–55`, `sheet CDC`).
2. Digest ONLY the sections the current task needs (format rules in
   `knowledge/digests/README.md`); everything else stays `digested: no`
   with its source pointer — a later task digests it when it needs it.
3. Register the digest in the right index (same change set). Digests are
   reviewed like code: modification gate; rule-bearing digests also get a
   human owner check.

This is how a document becomes "detailed AI-usable with minimal tokens":
the map is complete from day one, the content fills in on demand.

## Update on need

- Tier-3 fall-through → append the fact + citation, flip the section's
  flag if now fully digested (same session, modification gate).
- `source_version` drift (checked on refresh request, or when a citation
  fails to match the source) → re-digest only the changed sections.
- Corrections are appended with a dated note, never silently rewritten —
  digest history follows the same append-discipline as IP_BASELINE.md.

## Ingestion by format

- **PDF** — Read tool with `pages` ranges (~20 pages/request): TOC first,
  then only needed sections; scanned pages read as images page-by-page;
  low-confidence extractions flagged for human review.
- **Excel** — never read directly. Scratchpad Python (openpyxl/pandas):
  relevant sheets → markdown tables; formulas resolved to values, units
  noted, dropped columns recorded. Sheet+row citations.
- **Confluence** — MCP connector if configured, else ask for an export;
  record page URL + revision as `source_version`.
- **Word/HTML** — pandoc if available, else ask for PDF export.

One digest per topic; every fact cited (page / sheet+row / section);
uncertain extraction is flagged, not guessed; ≤~300 lines per digest.

## Dependency manifests

`ip.deps.*` at the IP root (spec: `knowledge/ip-template/DEPENDENCIES.md`)
is loaded during dependency analysis: `frozen` deps are read-only context
(changes there are blockers with the listed contact), `consumers` are
mandatory upward blast radius.

## Script-first

Repeatable deterministic operations run through the shared script catalog
(`scripts/README.md`): check it first; promote procedures on second use
(command gate applies); IP-specific helpers in
`<ip>/AgenticWorkflow/scripts/`, registered in the session report.
Candidate here: an index/abstract extractor (`knowledge lookup <topic>` →
matching entries + abstracts without loading full digests).
