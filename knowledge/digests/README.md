# Digests — how big documents become AI-usable

A digest is a distilled markdown version of a source document (PDF, Excel,
Confluence page, Word), produced once by the `hw-knowledge` skill and then
consumed cheaply by every workflow run. **The source stays the source of
truth; the digest is a cache with citations.**

## Digest file template

```markdown
---
title: <human title>
source: <file path, Confluence URL, or SharePoint link>
source_type: pdf | xlsx | confluence | docx | web
source_version: <doc version / export date / page revision>
digested: <YYYY-MM-DD>
owner: <team or person who owns the source>
scope: <one line — which workflow stages/tasks need this>
---

# Digest: <title>

## ABSTRACT (Tier 1 — keep ≤15 lines; often the only part loaded)
<Scope in one line. The 5–8 facts a task most likely needs, each with its
rule ID. Then the SECTION MAP — the complete table of contents of the
SOURCE, so the map is whole even when the content is not:>

| Section | Digested | Source location |
|---|---|---|
| Rules / Facts — CDC | yes | pp. 41–55 |
| Power sequencing | no | pp. 56–70 |

`Digested: no` rows are pointers for build-on-need — a later task digests
them when it needs them (see hw-knowledge skill).

## Rules / Facts
Each item gets a stable ID and a citation back to the source:

- **<PREFIX>-001** (p.12 / sheet "CDC" row 4 / §3.2): <the rule, stated
  imperatively and completely — readable without the source>
- **<PREFIX>-002** (...): ...

## Tables
Excel/HJSON tables relevant to the scope, converted to markdown tables.
Trim to relevant columns; note dropped columns.

## Out of scope of this digest
What the source contains that was deliberately NOT extracted (so nobody
assumes the digest is complete).
```

## Rules

- One digest per topic, not per source — a 400-page flow PDF may yield
  several small digests (lint rules, synth flow, signoff checklist).
- Keep each digest under ~300 lines; split otherwise.
- Every extracted fact carries a page/sheet/section citation.
- Record `source_version`; when the source changes, re-digest (the
  `hw-knowledge` skill compares versions when asked to refresh).
- Digests are reviewed like code: supervised-mode modification gate, and a
  human owner check for rule-bearing digests.
- Add every new digest to [KNOWLEDGE_INDEX.md](../KNOWLEDGE_INDEX.md).
