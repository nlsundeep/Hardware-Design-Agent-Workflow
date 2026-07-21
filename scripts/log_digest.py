#!/usr/bin/env python3
"""Digest large EDA tool logs into a compact triage summary.

Streams log files line-by-line (never loads a file whole), classifies
lines by severity (FATAL / ERROR / WARNING), clusters repeats by a
normalized signature (sim times, hex, decimals collapsed), and emits a
markdown digest: severity counts, clustered failure signatures in
first-occurrence order with line numbers, pass-marker counts, and
optional context excerpts around each cluster's first hit.

Intended use (hw-verification / hw-debug-loop, large IPs): read THIS
digest, then drill into the raw log only via windowed excerpts
(`sed -n 'A,Bp' <log>`) around the reported line numbers — never read a
raw large log end-to-end.

400 failing tests are usually 3 root causes: triage the signature
clusters, not the individual hits.

Exit codes: 0 no ERROR/FATAL found, 1 ERROR/FATAL found, 2 usage error.
stdlib only; no network; read-only.
"""
import argparse
import os
import re
import sys

SEVERITY_PATTERNS = (
    ("FATAL", re.compile(r"UVM_FATAL|^Fatal:|\*F[,:]")),
    ("ERROR", re.compile(r"UVM_ERROR|^Error-|^Error:|%Error|\*E[,:]|\bERROR\b"
                         r"|Assertion .* failed|\boffending\b|TEST FAILED"
                         r"|CRITICAL WARNING")),
    ("WARNING", re.compile(r"UVM_WARNING|^Warning-|^Warning:|%Warning|\*W[,:]|\bWARNING\b")),
)
# UVM report-summary count lines ("UVM_ERROR :    0") are tallies, not hits.
SUMMARY_COUNT_RE = re.compile(r"UVM_(FATAL|ERROR|WARNING)\s*:\s*(\d+)\s*$")
PASS_RE = re.compile(r"TEST PASSED|Test passed|ALL TESTS PASSED|\bPASSED\b")

SIG_MAX_CHARS = 200
RAW_MAX_CHARS = 240


def signature(line):
    """Normalize a log line so repeats with different values cluster together."""
    s = line.strip()
    s = re.sub(r"@\s*\d+", "@T", s)
    s = re.sub(r"0x[0-9a-fA-F]+", "0xN", s)
    s = re.sub(r"\b[0-9a-fA-F]{8,}\b", "H", s)
    s = re.sub(r"\d+", "N", s)
    s = re.sub(r"\s+", " ", s)
    return s[:SIG_MAX_CHARS]


def classify(line):
    if SUMMARY_COUNT_RE.search(line):
        return None
    for sev, pat in SEVERITY_PATTERNS:
        if pat.search(line):
            return sev
    return None


def scan_file(path):
    """One streaming pass: severity counts, clusters, pass markers, summary lines."""
    counts = {"FATAL": 0, "ERROR": 0, "WARNING": 0}
    clusters = {}  # (sev, sig) -> dict
    order = []
    passes = 0
    summary_lines = []
    total = 0
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for lineno, line in enumerate(f, 1):
            total = lineno
            m = SUMMARY_COUNT_RE.search(line)
            if m:
                summary_lines.append((lineno, line.strip()[:RAW_MAX_CHARS]))
                continue
            sev = classify(line)
            if sev:
                counts[sev] += 1
                key = (sev, signature(line))
                if key not in clusters:
                    clusters[key] = {"sev": sev, "count": 0, "first_line": lineno,
                                     "first_raw": line.strip()[:RAW_MAX_CHARS]}
                    order.append(key)
                clusters[key]["count"] += 1
            elif PASS_RE.search(line):
                passes += 1
    return {"path": path, "lines": total, "size": os.path.getsize(path),
            "counts": counts, "clusters": clusters, "order": order,
            "passes": passes, "summary_lines": summary_lines}


def excerpt(path, center, context):
    """Second pass, still streaming: lines [center-context, center+context]."""
    lo, hi = max(1, center - context), center + context
    out = []
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for lineno, line in enumerate(f, 1):
            if lineno > hi:
                break
            if lineno >= lo:
                out.append(f"{lineno}: {line.rstrip()[:RAW_MAX_CHARS]}")
    return out


def render(res, args, out):
    c = res["counts"]
    out.append(f"# Log digest: {res['path']}")
    out.append(f"lines: {res['lines']:,} · size: {res['size'] / 1e6:.1f} MB · "
               f"FATAL {c['FATAL']} · ERROR {c['ERROR']} · WARNING {c['WARNING']} · "
               f"pass markers {res['passes']}")
    if res["summary_lines"]:
        out.append("\n**Tool report summary lines**")
        for lineno, raw in res["summary_lines"]:
            out.append(f"- L{lineno}: `{raw}`")

    fails = [res["clusters"][k] for k in res["order"]
             if res["clusters"][k]["sev"] in ("FATAL", "ERROR")]
    warns = [res["clusters"][k] for k in res["order"]
             if res["clusters"][k]["sev"] == "WARNING"]
    if fails:
        shown = fails[:args.max_sigs]
        out.append(f"\n**Failure signatures** ({len(fails)} clusters, "
                   f"showing {len(shown)}, first-occurrence order)")
        out.append("| # | Sev | Count | First line | First occurrence |")
        out.append("|---|---|---|---|---|")
        for i, cl in enumerate(shown, 1):
            out.append(f"| {i} | {cl['sev']} | {cl['count']} | L{cl['first_line']} "
                       f"| `{cl['first_raw']}` |")
        if args.context:
            out.append("")
            for i, cl in enumerate(shown, 1):
                out.append(f"**Excerpt #{i}** (±{args.context} around L{cl['first_line']}):")
                out.append("```")
                out.extend(excerpt(res["path"], cl["first_line"], args.context))
                out.append("```")
    else:
        out.append("\nNo ERROR/FATAL signatures found.")
    if warns:
        shown = warns[:args.max_warn]
        out.append(f"\n**Warning clusters** ({len(warns)} total, top {len(shown)} by count)")
        for cl in sorted(shown, key=lambda x: -x["count"]):
            out.append(f"- {cl['count']}× L{cl['first_line']}: `{cl['first_raw']}`")
    out.append("")


def main():
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("logs", nargs="+", help="log file(s) to digest")
    p.add_argument("--context", type=int, default=0,
                   help="print ±N context lines around each failure cluster's first hit")
    p.add_argument("--max-sigs", type=int, default=20,
                   help="max failure clusters to show per file (default 20)")
    p.add_argument("--max-warn", type=int, default=5,
                   help="max warning clusters to show per file (default 5)")
    p.add_argument("--out", help="write digest to this file instead of stdout")
    args = p.parse_args()

    out, found_fail = [], False
    for path in args.logs:
        if not os.path.isfile(path):
            sys.exit(f"ERROR: not a file: {path}")
        res = scan_file(path)
        if res["counts"]["FATAL"] or res["counts"]["ERROR"]:
            found_fail = True
        render(res, args, out)
    text = "\n".join(out)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(text + "\n")
        print(f"digest written -> {args.out}")
    else:
        print(text)
    sys.exit(1 if found_fail else 0)


if __name__ == "__main__":
    main()
