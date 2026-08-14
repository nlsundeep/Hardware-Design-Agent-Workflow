# Hardware Design Agent

An AI agent that implements features in digital hardware IP repositories
(SystemVerilog/VHDL): it discovers the repo, gathers minimal context, plans,
modifies RTL / register specs / docs / tests, runs lint → compile →
regression, debugs failures in a bounded loop, and prepares a git commit.

**Architecture: skills, not a backend.** The agent is a set of skill
definitions executed by an agent harness (Claude Code — CLI, VS Code
extension, or desktop). The harness already provides file reading/editing,
terminal, search, and git; the skills provide the hardware-domain playbooks.
There is no extension code to maintain, and the reasoning is done by the LLM
— not by keyword-matching stubs.

## How it works

`/hw-feature <request>` invokes the orchestrator skill, which walks this
pipeline, loading one stage skill at a time:

| Stage | Skill | Does |
|---|---|---|
| S1. Baseline | `hw-ip-baseline` | Load or generate `IP_BASELINE.md` — the AI-optimized IP reference (hierarchy, params, registers, style profile, verified commands, change recipes) |
| S2. Repository Discovery | `hw-repository-discovery` | Detect RTL/DV/regspec/doc dirs, build system, simulator, real build commands |
| S3. Context Discovery | `hw-context-discovery` | Iterative search-read-expand loop; reads only needed files (hard caps) |
| S4. Dependency Analysis | `hw-dependency-analysis` | Blast radius: affected RTL, packages, interfaces, registers, docs, tests |
| S5. Architecture Spec | `hw-arch-spec` | Conditional (new block/interface/domain): micro-architecture note — block diagram, interfaces, FSMs, domains, regmap sketch — approved before planning |
| S6. Planning | `hw-planning` | Step-by-step plan, presented for approval before any edit |
| S7a. RTL Modification | `hw-rtl-modification` | Minimal, style-preserving edits; all instantiation sites |
| S7b. Register Update | `hw-register-modification` | HJSON / SystemRDL / IP-XACT spec edit + regeneration (never hand-edit generated RTL) |
| S7c. Docs & Tests | `hw-documentation` | README / architecture / programmer's guide + DV test updates |
| S8. Verification | `hw-verification` | lint → compile → smoke → regression; log-aware PASS/FAIL (not just exit codes) |
| S9. Waveform Review | `hw-waveform-review` | Conditional: CLI-first trace analysis when logs are insufficient |
| S10. Debug Loop | `hw-debug-loop` | Localize → classify → hypothesize → minimal fix → re-verify; max 5 iterations, honest FAIL handoff |
| S11. Signoff (per-IP profile) | `hw-lint` `hw-cdc` `hw-constraints` `hw-synth` `hw-upf` | Only the checks in the IP's `signoff.profile` run; the rest report N-A. Missing tools → BLOCKED, never fake PASS |
| S12. Git Summary | `hw-git-workflow` | Branch name, conventional commit, PR summary from the session report |
| S13. Baseline & Report | `hw-ip-baseline` | Append verified commands/quirks to `IP_BASELINE.md`; final report roll-up |
| every diff | `hw-validator` | Adversarial 8-point review of each proposed change (plan conformance, minimality, style, blast radius, …) before the user decides |

Every stage appends its section (gate log, commands, files touched, status)
to the feature's session report under `work/<ip>/AgenticWorkflow/` — the report is
the workflow's only cross-stage memory, so any stage can run in a fresh
session or subagent and interrupted runs resume from the report.

## Supervised mode (default)

The user is in full control at three layers:

1. **Stage gate** — each stage announces intent and waits for approval.
2. **Command gate** — every executing/mutating command is shown (command +
   rationale + expected outcome) and run only on approval; read-only
   searches are covered by the stage approval.
3. **Modification gate** — every file change is proposed as a diff, reviewed
   by the AI Validator (verdict table shown), and applied only after BOTH
   the validator (non-REJECT) and the user approve.

Autonomous mode (plan-gate + commit-gate only) must be explicitly requested.

Core principles enforced across all stages: never load the whole repo, read
only required files, minimize the diff, preserve coding style, reuse existing
architecture, never fake a PASS.

## Install

Skills live in `.claude/skills/`. Either:

```bash
# Per-repo: copy into the hardware repo you want to work on
cp -r .claude/skills/hw-* /path/to/your-hw-repo/.claude/skills/

# Or user-level: available in every repo you open
cp -r .claude/skills/hw-* ~/.claude/skills/
```

Optionally copy `examples/hw-agent.config.json` into the target repo root to
pin build commands, register flow, and debug-loop bounds instead of relying
on auto-detection.

## Usage

Open the hardware repo in Claude Code (VS Code or CLI) — clone it first if
needed — then:

```
/hw-ip-baseline                    # first contact: build the IP reference doc
/hw-feature Add a TX FIFO watermark interrupt with a programmable threshold CSR
```

## VS Code Copilot compatibility

The skills are plain markdown and tool-agnostic. Copilot users get the same
workflows via:

- `.github/copilot-instructions.md` — always-on rules pointing Copilot at
  the skill files
- `.github/prompts/hw-feature.prompt.md` and
  `.github/prompts/hw-ip-baseline.prompt.md` — invoke as `/hw-feature` and
  `/hw-ip-baseline` in Copilot Chat (agent mode; enable `chat.promptFiles`
  if prompts don't appear)
- `AGENTS.md` — the cross-tool agent standard, read by Copilot and others

Copy `.github/` and `AGENTS.md` alongside `.claude/skills/` when installing
into a target repo if Copilot support is wanted there.

See [examples/example-session.md](examples/example-session.md) for a full
annotated run.

## Repo layout

- `.claude/skills/hw-*/` — the agent (orchestrator + 16 stage skills + support skills)
- `scripts/` — shared deterministic tooling (catalog: `scripts/README.md`);
  `hw_report.py` owns report creation, resume scan, and stage markers
- `examples/` — config template and sample session
- `vscode-extension/` — VS Code interface: launch/resume runs, browse
  session reports and baselines (see below on why it stays thin)
- `CLAUDE.md` — conventions for maintaining the skills

## Enterprise deployment — the knowledge layer

For internal deployment (defined source-control policy, standard flows,
predefined IP structure, dependency rules), the agent consumes a layered
knowledge base rooted at [knowledge/](knowledge/):

```
knowledge/
├── KNOWLEDGE_INDEX.md    ← the ONLY always-loaded file (one line per doc)
├── org/rules/            ← company-wide IP rules (digests + source links)
├── dept/{rules,flows}/   ← department rules; tool & workflow docs
├── toolkits/             ← standard-block catalog (synchronizers, bridges…)
├── ip-template/          ← STRUCTURE.md, DOCS_CHECKLIST.md, DEPENDENCIES.md
└── digests/              ← AI-distilled markdown from PDFs/Excel/Confluence
```

Drop documents (or links) into the placeholder READMEs' locations, run
`/hw-knowledge digest <source>` to distill them, and register one line in
the index. The workflow's knowledge stage loads only task-relevant digests;
the validator enforces rule IDs (check 9); `ip.deps.*` manifests make
`frozen` dependencies read-only and consumers mandatory blast radius. Point
IPs at a shared checkout via `knowledgeBase` in `hw-agent.config.json`.

### How the agent reads large PDFs / Excel / Confluence

Raw large documents are never loaded into a working run. Instead, a one-time
**digest pass** (`hw-knowledge` skill) distills each source into cited
markdown (≤~300 lines/topic; every fact carries page/sheet/section + the
source version): PDFs are read in page ranges (~20/request, TOC-guided,
scanned pages read as images); Excel is converted sheet-by-sheet via a
Python script (openpyxl/pandas) into markdown tables; Confluence comes in
via an MCP connector or exports. Workflow runs then load only the small
digests — auditable, versioned, and cheap — while the original stays the
source of truth.

## Extending

Add a new capability (waveform analysis, coverage analysis, CDC, timing,
power, formal) by creating `.claude/skills/hw-<name>/SKILL.md` and adding one
line to the workflow diagram in `hw-feature/SKILL.md`. Existing skills are
never modified to add a stage.

## Why the extension is only an interface

An earlier prototype (a TypeScript VS Code extension, since removed)
reimplemented orchestration around deterministic stubs with no model in the
loop — every "skill" was a keyword
filter or a no-op. An agent harness already ships the hard parts (tool use,
iterative file access, terminal, permissions, git). Skills put the entire
engineering effort into the hardware domain knowledge, which is the only part
that was actually missing.

The current [`vscode-extension/`](vscode-extension/README.md) draws the line
accordingly: it is a **thin interface**, never an orchestrator. It launches
runs by dispatching `/hw-feature` / `/hw-ip-baseline` prompts to a real agent
harness (Claude Code terminal, Copilot Chat, or clipboard) and renders
read-only workflow state — session-report markers, baselines, pending job
tickets — that `scripts/hw_report.py` owns. No skill logic, no stage
sequencing, and no report writing lives in the extension. Published to the
Marketplace, it also carries a verbatim, build-synced copy of the skills so
it can scaffold a fresh workspace on install — distributing the files, not
duplicating their logic.

## License

MIT — see [LICENSE](LICENSE).
