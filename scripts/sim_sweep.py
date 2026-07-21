#!/usr/bin/env python3
"""Compile-and-run a parameterized testbench mode matrix; emit a PASS/FAIL table.

Part of the hardware-design-agent shared script catalog (see README.md).
Promoted after second use: the RV32F and WFI sessions both hand-ran the same
iverilog -P mode sweep. Stdlib only, no network, deterministic output.

Usage:
    python3 sim_sweep.py --tb testbench_ez.v --rtl picorv32.v \
        --modes WFI_TEST,RV32F_TEST [--base] [--top testbench] \
        [--iverilog-args "-g2012"] [--pass-re PASSED] \
        [--fail-re "FAILED|TIMEOUT|ERROR"] [--keep]

Per mode: iverilog <args> -P <top>.<MODE>=1 -o sweep_<MODE>.vvp <tb> <rtl...>
then vvp -N; the run's stdout decides the verdict:
  PASS  = pass-re matched and fail-re did not
  FAIL  = fail-re matched (or both matched)
  UNKNOWN = neither matched (reported honestly, exits nonzero)
--base adds one unparameterized run (all mode defaults); if the base TB
prints no marker at all, pass --base-silent-ok to accept "vvp exit 0 and
no fail-re hit" as PASS (silent) — explicit opt-in, never the default.
Exit 0 only if every row is PASS. Binaries sweep_*.vvp are deleted unless
--keep.
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path


def run_one(label, pvals, args):
    binary = Path(f"sweep_{label}.vvp")
    compile_cmd = ["iverilog", *args.iverilog_args.split(),
                   *[f"-P{args.top}.{m}=1" for m in pvals],
                   "-o", str(binary), args.tb, *args.rtl]
    cp = subprocess.run(compile_cmd, capture_output=True, text=True)
    if cp.returncode != 0:
        return "COMPILE-FAIL", cp.stderr.strip().splitlines()[-1] if cp.stderr else "", binary
    rp = subprocess.run(["vvp", "-N", str(binary)], capture_output=True, text=True)
    out = rp.stdout + rp.stderr
    hit_pass = re.search(args.pass_re, out)
    hit_fail = re.search(args.fail_re, out)
    detail = next((ln.strip() for ln in out.splitlines()
                   if re.search(args.pass_re, ln) or re.search(args.fail_re, ln)), "")
    if hit_fail:
        return "FAIL", detail, binary
    if hit_pass:
        return "PASS", detail, binary
    if label == "BASE" and args.base_silent_ok and rp.returncode == 0:
        return "PASS", "(silent: exit 0, no fail marker — accepted via --base-silent-ok)", binary
    return "UNKNOWN", "no pass/fail marker in output", binary


def main():
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--tb", required=True, help="testbench source file")
    p.add_argument("--rtl", required=True, nargs="+", help="RTL source file(s)")
    p.add_argument("--modes", default="", help="comma-separated 1-bit mode parameters")
    p.add_argument("--base", action="store_true", help="also run with no mode set")
    p.add_argument("--base-silent-ok", action="store_true",
                   help="base run with no marker counts as PASS if vvp exits 0 and fail-re is absent")
    p.add_argument("--top", default="testbench", help="module owning the mode parameters")
    p.add_argument("--iverilog-args", default="-g2012")
    p.add_argument("--pass-re", default=r"PASSED")
    p.add_argument("--fail-re", default=r"FAILED|TIMEOUT|ERROR")
    p.add_argument("--keep", action="store_true", help="keep sweep_*.vvp binaries")
    args = p.parse_args()

    modes = [m for m in args.modes.split(",") if m]
    if not modes and not args.base:
        sys.exit("ERROR: nothing to run (give --modes and/or --base)")

    rows, binaries = [], []
    if args.base:
        verdict, detail, binary = run_one("BASE", [], args)
        rows.append(("(base)", verdict, detail))
        binaries.append(binary)
    for m in modes:
        verdict, detail, binary = run_one(m, [m], args)
        rows.append((m, verdict, detail))
        binaries.append(binary)

    width = max(len(r[0]) for r in rows)
    print(f"{'mode':<{width}}  {'verdict':<12} detail")
    for name, verdict, detail in rows:
        print(f"{name:<{width}}  {verdict:<12} {detail}")

    if not args.keep:
        for b in binaries:
            b.unlink(missing_ok=True)

    failed = [r for r in rows if r[1] != "PASS"]
    print(f"\n{len(rows) - len(failed)}/{len(rows)} PASS")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
