---
title: Example RTL Coding Rules (REPLACE with your company's)
source: <Confluence URL or PDF path here>
source_type: confluence
source_version: example-only
digested: 2026-07-19
owner: <hardware methodology team>
scope: every RTL modification and validator run
---

# Digest: RTL Coding Rules (EXAMPLE — replace)

## Rules / Facts

- **RTL-001** (example): All flip-flops must use the company reset macro /
  idiom; no ad-hoc reset styles within an IP.
- **RTL-002** (example): No latches outside approved latch-based library
  blocks; `always_comb` completeness required.
- **RTL-003** (example): Clock-domain crossings only via blocks from the
  standard toolkit catalog (see toolkits/standard-blocks.md); hand-rolled
  synchronizers are a review-blocking violation.
- **RTL-004** (example): Generated files (regtool/PeakRDL outputs) are never
  hand-edited; specs are the source of truth.

## Out of scope of this digest

Everything — this is a placeholder demonstrating the format and how rule IDs
are cited in plans and validator verdicts. Replace with digests of the real
company documents.
