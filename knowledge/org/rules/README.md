# Org-level IP Development Rules — placeholder

Put company-wide rule digests here (or digests of them — see
[digests/README.md](../../digests/README.md) for the format). Typical set:

- RTL coding rules (naming, reset, clocking, lint waiver policy)
- CDC rules (approved synchronizer usage, crossing review requirements)
- DFT rules (scan, MBIST hooks, test access)
- Security / safety rules (if applicable: lockstep, ECC, access control)
- Documentation standards (required sections, review gates)
- Source-control policy (branch naming, commit format, review requirements,
  who may push where) — the `hw-git-workflow` skill defers to this

For each: drop the source file here (or link Confluence/SharePoint), run
`/hw-knowledge digest <source>` to create the digest, and add one line to
[KNOWLEDGE_INDEX.md](../../KNOWLEDGE_INDEX.md).

Rule IDs from these digests are cited by the planner and enforced by the
`hw-validator` compliance check — an org rule is only enforceable once it
has a digest with stable IDs.
