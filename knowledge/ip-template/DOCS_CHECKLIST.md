# IP Standard Documents Checklist — placeholder

The list of documents every internal IP must carry, their owners, and which
workflow stages read/update them. The documentation stage uses this to know
WHAT to update; discovery uses it to know what to look for.

> Replace with your organization's real list. Example shape:

| Document | Location | Format | Updated by agent? | Read at stage |
|---|---|---|---|---|
| Micro-architecture spec (MAS) | doc/mas.md | md | on approval only | context discovery, planning |
| Register map | data/<ip>.hjson → generated doc | hjson | via regen flow | register stage |
| Integration guide | doc/integration.md | md | yes | documentation stage |
| DV plan / testplan | dv/<ip>_testplan.* | hjson/xls | yes | verification, docs |
| CDC report | doc/cdc/ | tool output | never (tool-owned) | validator (evidence) |
| Release notes | doc/relnotes.md | md | yes (git stage) | git summary |
| <add: datasheet, programmer's guide, coverage report, …> | | | | |

Rules:
- "Updated by agent?" = whether the workflow may propose edits (still gated
  by validator + user in supervised mode).
- Tool-owned documents are evidence, never edit targets.
- A feature run that changes behavior MUST touch every doc marked for its
  stages or explicitly justify why not (validator check 8).
