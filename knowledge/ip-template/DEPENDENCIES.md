# IP Dependency Manifest — placeholder spec

Every IP declares its dependencies in a machine-readable manifest at the IP
root (`ip.deps.yml` shown here — switch to hjson/json if that is your
standard). Dependency analysis loads this FIRST; blast-radius tracing then
knows which repos/IPs may be affected and which are frozen.

```yaml
# ip.deps.yml — example schema
ip: uart_ctrl
version: 2.4.0
depends:
  - name: prim_lib            # standard-block toolkit (see toolkits catalog)
    repo: <git url or monorepo path>
    version: ">=1.8 <2.0"     # your org's version rule syntax
    frozen: true              # true = agent must NEVER propose edits there
  - name: tlul_fabric
    repo: <...>
    version: "3.1.x"
    frozen: true
  - name: reg_flow_tools      # generator toolchain dependency
    kind: tool
    version: "regtool 5.x"
consumers:                    # who instantiates THIS IP (blast radius UP)
  - name: soc_top_a
    contact: <team>
  - name: soc_top_b
    contact: <team>
docs:
  integration: doc/integration.md
  mas: <confluence url>
```

Agent behavior contract:
- `frozen: true` dependencies are read-only context — the agent may READ
  them to resolve interfaces but any needed change there becomes a reported
  blocker (with contact), never an edit.
- `consumers` are listed in every dependency analysis as upward blast
  radius; port/parameter changes require checking each or proving
  default-safety.
- Version pins are facts for the plan; the agent never "upgrades" a
  dependency as a side effect.
