# Example session — adding a TX watermark interrupt to a UART IP

> Note: this transcript predates the numbered S0–S13 staging, session
> reports (`AgenticWorkflow/`), and signoff stages — the tactics shown are
> current, but stage names/order come from `hw-feature/SKILL.md`.

User, in a Claude Code session opened at the UART repo root:

```
/hw-feature Add a TX FIFO watermark interrupt: fire when tx fifo level drops
below a programmable threshold. Threshold set via a new CSR field.
```

## What the agent does, stage by stage

**Repository Discovery** — surveys the tree; finds `rtl/` (9 .sv files),
`dv/` (UVM env, `uart_sim_cfg.hjson` → dvsim), `data/uart.hjson` + regtool
(register flow), `doc/`. Records real build commands from the sim cfg.

**Context Discovery** — seeds: `tx`, `fifo`, `watermark`, `intr`,
`threshold`. Iteration 1: reads `rtl/uart_core.sv` (hit: tx fifo instance +
existing intr signals), `data/uart.hjson` (existing `INTR_STATE/ENABLE/TEST`
+ `FIFO_CTRL` register), `rtl/uart_tx.sv` port list only. Iteration 2: reads
the interrupt primitive instantiation pattern (`prim_intr_hw`) and
`dv/env/uart_env_cfg.sv` hit region. Stops: 6 files read, hierarchy and
register flow resolved.

**Dependency Analysis** —
- RTL: `uart_core.sv` (new level comparator + intr wiring); `uart_reg_top.sv`
  is **generated** — via hjson only
- Registers: `FIFO_CTRL` gains `TXILVL` field; `INTR_*` gain `tx_watermark`
  bit; regen: `util/regtool.py`
- Tests: `dv/tests/uart_intr_test.sv` + testplan entry
- Docs: `doc/programmers_guide.md` interrupt table
- Not touched: `uart_rx.sv`, `uart_tx.sv` (level already exported on a port)

**Plan** (presented for approval) — 6 steps ordered hjson → regen →
`uart_core.sv` → test → testplan → doc; risks: off-by-one on threshold
compare, guarded by existing `uart_fifo_test`.

**Modification** — edits follow existing style (`_q/_d` flops, async
active-low reset, `prim_intr_hw` pattern copied from the rx watermark
interrupt three lines above).

**Verification** — lint PASS → compile PASS → smoke PASS → regression:
**FAIL** — `uart_intr_test` UVM_ERROR: scoreboard expected no interrupt at
threshold==level.

**Debug Loop, iteration 1** — first error localized; hypothesis: spec says
*drops below* threshold, test model asserted `<=`. RTL matches spec;
scoreboard predictor encodes old behavior → fix the predictor comparison,
note explicitly that a test (not RTL) was corrected. Re-run failing test:
PASS. Full regression: **PASS (14/14)**.

**Git Summary** —

```
feat: add UART TX FIFO watermark interrupt

- rtl: level comparator + tx_watermark intr wiring in uart_core
- regs: FIFO_CTRL.TXILVL field, INTR_* tx_watermark bit (regtool regenerated)
- dv: intr test sequence + scoreboard predictor for watermark; testplan entry
- doc: programmer's guide interrupt table

Verification: lint PASS, compile PASS, regression 14/14 PASS
```

Branch: `feature/uart-tx-watermark-intr`. Commit shown to the user; committed
on request.
