#!/usr/bin/env python3
"""Token usage for a feature run: join report markers with harness transcripts.

Part of the hardware-design-agent shared script catalog (see README.md).
The session report's machine markers carry ISO timestamps; Claude Code
transcripts (~/.claude/projects/<cwd-slug>/*.jsonl) carry per-message token
usage with timestamps. This script joins the two: total and per-stage token
usage for one feature, across however many sessions the feature spanned.
Stdlib only, no network, read-only.

Usage:
    python3 token_usage.py --report <..._REPORT.md> [--transcripts-dir DIR]
        [--per-stage] [--grace-min 10]

Notes on honesty:
  - Counts every assistant message in the window, including subagent
    sidechains — that IS part of the feature's cost.
  - Messages are deduplicated by message id (streamed records repeat usage).
  - --grace-min extends the window BEFORE the WORKFLOW:START marker: the
    S0 conversation begins before `init` writes the marker.
  - Cache reads/writes are counted separately from fresh input — they are
    billed differently; do not add the four columns into one number.
  - Post-completion activity (addenda) is reported as its own row, bounded
    by the last transcript message, only with --include-post.
  - USD cost is computed per message from its model id and the PRICING
    table (API list prices; source and as-of date next to the table).
    5-minute and 1-hour cache writes are priced separately when the
    transcript carries the breakdown; without it, writes are priced at
    the 5m rate and flagged as a lower bound. Unknown models are never
    guessed: their tokens go to an UNPRICED bucket (fix with --price).
    Subscription (Max) sessions aren't billed per token — the USD figure
    is then the API-equivalent value of the usage, not an invoice.
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

MARKER_RE = re.compile(
    r"<!--\s*(WORKFLOW:START|STAGE:([A-Za-z0-9._]+):COMPLETE|WORKFLOW:COMPLETE|"
    r"WORKFLOW:ABANDONED)[^>]*?ts=([0-9T:+.-]+)\s*-->")


def parse_ts(s):
    return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))


def report_windows(report, grace_min):
    """Return ordered [(label, start, end)] stage windows from markers."""
    text = Path(report).read_text(encoding="utf-8")
    events = []
    for m in MARKER_RE.finditer(text):
        label = m.group(2) or m.group(1).split(":")[1]
        events.append((label, parse_ts(m.group(3))))
    if not events or events[0][0] != "START":
        sys.exit("ERROR: report has no WORKFLOW:START marker with ts=")
    windows = []
    cursor = events[0][1] - datetime.timedelta(minutes=grace_min)
    for label, ts in events[1:]:
        windows.append((label, cursor, ts))
        cursor = ts
    return windows, events[0][1], cursor


# API list prices, USD per million tokens, from
# https://platform.claude.com/docs/en/about-claude/pricing (as of 2026-07-19).
# Keys are model-id prefixes (longest match wins). Order per model:
# (input, output, cache_write_5m, cache_write_1h, cache_read)
PRICING = {
    "claude-fable-5":   (10.0, 50.0, 12.50, 20.0, 1.00),
    "claude-mythos-5":  (10.0, 50.0, 12.50, 20.0, 1.00),
    "claude-opus-4":    (5.0,  25.0,  6.25, 10.0, 0.50),   # 4.5–4.8
    "claude-opus-4-1":  (15.0, 75.0, 18.75, 30.0, 1.50),
    "claude-sonnet-5":  (2.0,  10.0,  2.50,  4.0, 0.20),   # intro thru 2026-08-31
    "claude-sonnet-4":  (3.0,  15.0,  3.75,  6.0, 0.30),
    "claude-haiku-4":   (1.0,   5.0,  1.25,  2.0, 0.10),
}


def rates_for(model, overrides):
    for prefix in sorted({**PRICING, **overrides}, key=len, reverse=True):
        if model.startswith(prefix):
            return ({**PRICING, **overrides})[prefix]
    return None


def load_usage(transcripts_dir):
    """Yield (ts, model, usage_dict) for every assistant message, deduped."""
    seen = {}
    for f in sorted(Path(transcripts_dir).glob("*.jsonl")):
        for line in f.open(encoding="utf-8", errors="replace"):
            if '"usage"' not in line:
                continue
            try:
                rec = json.loads(line)
            except json.JSONDecodeError:
                continue
            msg = rec.get("message") or {}
            usage = msg.get("usage")
            ts = rec.get("timestamp")
            if not (usage and ts):
                continue
            mid = msg.get("id") or f"{f.name}:{ts}"
            seen[mid] = (parse_ts(ts), msg.get("model", "?"), usage)
    return sorted(seen.values())


COLS = ("input_tokens", "output_tokens",
        "cache_creation_input_tokens", "cache_read_input_tokens")


def split_writes(u):
    """(5m, 1h, breakdown_known) cache-write tokens for one usage record."""
    cc = u.get("cache_creation")
    if isinstance(cc, dict):
        return (cc.get("ephemeral_5m_input_tokens", 0),
                cc.get("ephemeral_1h_input_tokens", 0), True)
    return (u.get("cache_creation_input_tokens", 0), 0, False)


def record_cost(model, u, overrides):
    """(usd, priced?) for one record; unknown model -> (0, False)."""
    r = rates_for(model, overrides)
    if r is None:
        return 0.0, False
    w5, w1, _ = split_writes(u)
    return ((u.get("input_tokens", 0) * r[0]
             + u.get("output_tokens", 0) * r[1]
             + w5 * r[2] + w1 * r[3]
             + u.get("cache_read_input_tokens", 0) * r[4]) / 1e6), True


def sum_window(rows, start, end, overrides):
    tot = {c: 0 for c in COLS}
    n, usd = 0, 0.0
    for ts, model, u in rows:
        if start <= ts < end:
            n += 1
            for c in COLS:
                tot[c] += u.get(c, 0)
            usd += record_cost(model, u, overrides)[0]
    return n, tot, usd


def fmt(n):
    return f"{n:,}"


def main():
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--report", required=True)
    p.add_argument("--transcripts-dir",
                   default=str(Path.home() / ".claude" / "projects" /
                               str(Path.cwd()).replace("/", "-")))
    p.add_argument("--per-stage", action="store_true")
    p.add_argument("--grace-min", type=int, default=10)
    p.add_argument("--include-post", action="store_true",
                   help="also report activity after the terminal marker")
    p.add_argument("--price", action="append", default=[], metavar="MODEL=in,out[,w5,w1h,rd]",
                   help="USD/MTok rates for a model prefix not in the built-in "
                        "table (w5/w1h/rd default to 1.25x/2x/0.1x of input)")
    args = p.parse_args()

    overrides = {}
    for spec in args.price:
        try:
            model, rest = spec.split("=", 1)
            v = [float(x) for x in rest.split(",")]
            if len(v) == 2:
                v = [v[0], v[1], v[0] * 1.25, v[0] * 2, v[0] * 0.1]
            if len(v) != 5:
                raise ValueError
            overrides[model] = tuple(v)
        except ValueError:
            sys.exit(f"ERROR: bad --price spec: {spec!r}")

    if not Path(args.transcripts_dir).is_dir():
        sys.exit(f"ERROR: transcripts dir not found: {args.transcripts_dir}\n"
                 f"(pass --transcripts-dir; transcripts may have been cleaned up)")

    windows, t_start, t_end = report_windows(args.report, args.grace_min)
    rows = load_usage(args.transcripts_dir)
    if not rows:
        sys.exit("ERROR: no usage records found in transcripts")

    header = (f"{'stage':<12} {'msgs':>5} {'input':>10} {'output':>10} "
              f"{'cache-wr':>12} {'cache-rd':>13} {'usd':>9}")
    print(f"feature window: {windows[0][1].strftime('%Y-%m-%d %H:%M')} → "
          f"{t_end.strftime('%H:%M %Z') or t_end.isoformat()}  "
          f"(grace {args.grace_min} min before START)")
    print(header)
    grand = {c: 0 for c in COLS}
    grand_n, grand_usd = 0, 0.0
    for label, ws, we in windows:
        n, tot, usd = sum_window(rows, ws, we, overrides)
        grand_n += n
        grand_usd += usd
        for c in COLS:
            grand[c] += tot[c]
        if args.per_stage:
            print(f"{label:<12} {n:>5} {fmt(tot[COLS[0]]):>10} {fmt(tot[COLS[1]]):>10} "
                  f"{fmt(tot[COLS[2]]):>12} {fmt(tot[COLS[3]]):>13} {usd:>9.2f}")
    print(f"{'TOTAL':<12} {grand_n:>5} {fmt(grand[COLS[0]]):>10} {fmt(grand[COLS[1]]):>10} "
          f"{fmt(grand[COLS[2]]):>12} {fmt(grand[COLS[3]]):>13} {grand_usd:>9.2f}")

    # Per-model cost breakdown over the feature window (START-grace .. end).
    w_start = windows[0][1]
    by_model, unpriced, no_split = {}, {c: 0 for c in COLS}, 0
    unpriced_models = set()
    for ts, model, u in rows:
        if not (w_start <= ts < t_end):
            continue
        usd, priced = record_cost(model, u, overrides)
        w5, w1, known = split_writes(u)
        if not known and (w5 or w1):
            no_split += 1
        if priced:
            m = by_model.setdefault(model, {"n": 0, "usd": 0.0, "w5": 0, "w1": 0,
                                            **{c: 0 for c in COLS}})
            m["n"] += 1
            m["usd"] += usd
            m["w5"] += w5
            m["w1"] += w1
            for c in COLS:
                m[c] += u.get(c, 0)
        else:
            if any(u.get(c, 0) for c in COLS):
                unpriced_models.add(model)
                for c in COLS:
                    unpriced[c] += u.get(c, 0)
    print("\ncost by model (USD, API list prices — see PRICING table for source/date):")
    print(f"{'model':<22} {'msgs':>5} {'input':>10} {'output':>10} "
          f"{'wr-5m':>10} {'wr-1h':>10} {'cache-rd':>13} {'usd':>9}")
    for model, m in sorted(by_model.items(), key=lambda kv: -kv[1]["usd"]):
        print(f"{model:<22} {m['n']:>5} {fmt(m[COLS[0]]):>10} {fmt(m[COLS[1]]):>10} "
              f"{fmt(m['w5']):>10} {fmt(m['w1']):>10} {fmt(m[COLS[3]]):>13} {m['usd']:>9.2f}")
    print(f"{'TOTAL':<22} {'':>5} {'':>10} {'':>10} {'':>10} {'':>10} {'':>13} {grand_usd:>9.2f}")
    if unpriced_models:
        print(f"UNPRICED (no rate; pass --price): {sorted(unpriced_models)} — "
              f"tokens excluded from USD total: "
              f"{ {c: unpriced[c] for c in COLS if unpriced[c]} }")
    if no_split:
        print(f"note: {no_split} records lacked the 5m/1h cache-write split — "
              f"their writes were priced at the 5m rate (lower bound)")
    print("note: subscription (Max) sessions are not billed per token — "
          "USD is the API-equivalent value of the usage")

    if args.include_post:
        last_ts = rows[-1][0]
        n, tot, usd = sum_window(rows, t_end, last_ts + datetime.timedelta(seconds=1), overrides)
        print(f"{'(post)':<12} {n:>5} {fmt(tot[COLS[0]]):>10} {fmt(tot[COLS[1]]):>10} "
              f"{fmt(tot[COLS[2]]):>12} {fmt(tot[COLS[3]]):>13} {usd:>9.2f}  "
              f"# after terminal marker, until last transcript message")


if __name__ == "__main__":
    main()
