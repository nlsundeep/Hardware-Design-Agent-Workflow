---
name: hw-ip-baseline
description: Baseline a hardware IP by generating IP_BASELINE.md — a structured, AI-optimized reference (hierarchy, parameters, registers, style profile, verified commands, change recipes) that makes every later feature/debug task faster and safer. Use on first contact with an IP, or to refresh after merged changes.
---

# IP Baseline (Stages S1 & S13)

Goal: one read-only pass over the IP that produces `IP_BASELINE.md` at the
IP root — the document every other skill consults FIRST, so repeated
discovery work is never paid twice.

Process: run the repository-discovery and context-discovery skills in
read-only mode, then **verify every command you record by running it**
(with user approval per command in supervised mode). Never write a command
into the baseline that was not observed to work, and never guess a fact —
unverified items go under *Gaps*.

## IP_BASELINE.md structure (keep headings EXACTLY — they are anchors for AI)

```markdown
# IP Baseline: <name>
Generated: <local date-time> by hardware-design-agent
Last Updated: <local date-time>

## 1. Identity
What the IP is, top-level module(s), bus interfaces, one-paragraph theory.

### Update History
| Timestamp | Author | Change Summary |
|---|---|---|
| <local date-time> | hardware-design-agent | Initial baseline creation or one appended refresh summary; prior rows are retained. |

## 2. Quick Facts
| Language | Top module | Files/LOC | Simulators | Build system | Reg spec |

## 3. Verified Commands
| Purpose | Command | Verified | Notes |
lint / compile / smoke / regression / regspec-regen — with exit criteria
and pass markers. Mark unrunnable ones SKIPPED with the missing tool.

## 4. Directory Map
Annotated tree, 2 levels, junk dirs excluded.

## 5. Module Hierarchy
Mermaid graph + table: module | file + STABLE anchor | instantiated-by |
purpose. Anchors are grep recipes (`grep -n "^module <name>\b" <file>`),
NEVER bare line numbers — line numbers rot with every commit (proven twice
on picorv32). A line number may appear only alongside its recipe, dated.

## 6. Parameters
| Name | Default | Legal range | Consumed at (file:line) | Override-safe? |

## 7. Interfaces & Ports
Bus protocol(s), clock/reset names and polarity, port groups per module.

## 8. Registers
Map source of truth (spec file or RTL), address map table, generation flow
+ regen command, firmware-visibility notes. "None" if register-free.

## 9. Clocking, Reset, CDC
Domains, reset style (sync/async, polarity), known crossings.

## 10. Coding Style Profile
Indent (kind/width), naming conventions, flop/comb idioms, reset template
copied verbatim from the code, header comment format, lint waiver files.

## 11. Verification Architecture
TB framework, where tests live, how to add one, pass/fail log markers,
which tests are runnable in this environment.

## 12. Known Quirks & Gotchas
Toolchain gaps, misleading docs found, generated files, env pitfalls.

## 13. Change Recipes
Step lists for this IP's common tasks (add CSR, add port, add test),
each naming exact files in the order to touch them.
```

## Rules

- Cite `file:line` for every hierarchy/parameter/register claim.
- Respect read budgets (context-discovery caps); a baseline is breadth-first
  — depth belongs to feature runs, which will append what they learn.
- **Consumers**: every workflow stage checks for `IP_BASELINE.md` before
  searching; feature runs append newly verified facts (commands, quirks,
  recipes) to the baseline at git-summary time, keeping it current.
- Every baseline refresh updates `Last Updated` and appends a new `Update History`
  row with the local date-time, author, and a one-line summary of the change;
  existing history rows are never edited or replaced except to correct a factual
  timestamp/content error.
- Refreshes extend the existing baseline in place: preserve prior verified
  commands, quirks, and history unless they are explicitly superseded with a
  new dated entry.
- Present the finished document to the user for review; in supervised mode
  do not write it to the repo until approved.

## Script-first

Check the script catalog (`scripts/README.md`) before hand-running or
re-inventing any repeatable procedure; promote on second use (command
gate). Report markers only via `scripts/hw_report.py`. Full rules: the
catalog + orchestrator hard rule 8.
