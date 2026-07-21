# Standard Blocks Catalog — placeholder

The pre-approved building blocks the agent must REUSE instead of designing
from scratch. Planning and dependency analysis consult this before proposing
any new synchronizer, FIFO, bridge, or similar block; the validator treats a
hand-rolled equivalent as a REJECT (see org rule RTL-003 example).

Fill one row per block. Keep the "When to use" column decision-ready.

| Block | Repo/Path or IP name | Version rule | When to use | Contact/Owner | Docs |
|---|---|---|---|---|---|
| 2-flop synchronizer | <e.g. git@…:common/prim_sync.git> | <tag policy> | any single-bit CDC | <team> | <link> |
| Pulse synchronizer | | | single-cycle event across domains | | |
| Async FIFO | | | multi-bit / streaming CDC | | |
| Bus bridge (AXI↔APB, …) | | | protocol conversion | | |
| Reset synchronizer | | | reset distribution per CDC rules | | |
| <add: arbiter, ECC wrapper, clock gate cell wrapper, …> | | | | | |

## Integration notes template (one section per block, as adopted)

### <block name>
- How this org instantiates it (parameter conventions, naming)
- Known pitfalls
- Example instantiation from a production IP (file:line reference)
