# Department Tools & Workflow Documents — placeholder

Put digests of department-level tool and flow documentation here. Typical set:

- Simulation flow (tool + version matrix, how to launch, farm/LSF usage,
  where logs land, pass/fail markers)
- Lint flow (tool, ruleset name/version, waiver process)
- Synthesis / STA flow (if the agent's scope grows to timing)
- Regression system (how suites are defined, triggered, and reported)
- Release / tape-in checklist

These digests OVERRIDE the agent's generic tool detection: when a flow digest
defines the lint/compile/regression commands, the `hw-verification` skill
uses them instead of probing Makefiles. Wire the concrete commands into each
IP's `hw-agent.config.json` and cite the flow digest that mandates them.

Also put the department rules that differ from org-level under
`../rules/` (same digest format, same KNOWLEDGE_INDEX registration).
