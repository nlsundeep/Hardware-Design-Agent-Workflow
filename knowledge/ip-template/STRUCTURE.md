# IP Directory Structure — placeholder

The predefined structure every internal IP follows. The agent's
repository-discovery skill checks THIS first, before generic conventions;
new files created by the agent must land in the correct location per this
document.

> Replace the example below with your organization's actual standard.

```text
<ip_name>/
├── rtl/                  # synthesizable RTL only
├── dv/
│   ├── env/              # UVM env / agents
│   ├── tests/            # test classes
│   ├── seq/              # sequences
│   └── <sim_cfg>         # regression definition (name your standard here)
├── data/                 # register spec (state format: hjson/rdl/xml)
├── doc/                  # standard documents (see DOCS_CHECKLIST.md)
├── syn/                  # constraints, synthesis collateral
├── ip.deps.<yml|hjson>   # dependency manifest (see DEPENDENCIES.md)
├── hw-agent.config.json  # agent overrides: verified commands, flows
└── IP_BASELINE.md        # agent-maintained AI reference (hw-ip-baseline)
```

For each directory, state:
- what MUST be there (checked at discovery)
- what must NEVER be there (e.g. no TB code in rtl/)
- naming rules for files/modules (or cite the org rule digest ID)
