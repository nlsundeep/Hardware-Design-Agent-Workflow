#!/usr/bin/env python3
"""Extract value-change timelines for named signals from a VCD file.

Part of the hardware-design-agent shared script catalog (see README.md).
Used by the Waveform Confirmation stage (W) and debug-loop waveform review
(S9) to answer signal-level questions from the command line instead of a
GUI viewer. Stdlib only, no network.

Usage:
    python3 vcd_signals.py <file.vcd> <signal> [<signal> ...]
    python3 vcd_signals.py <file.vcd> --list

<signal> matches on the hierarchical suffix (e.g. "sleep" matches
"testbench.uut.sleep"; "uut.sleep" also works). Vector signals print in
hex. Output: one line per value change, "<time>\t<signal>=<value>", merged
across signals in time order, preceded by a "# <signal> -> <hierarchy>"
resolution header.
"""

import sys


def parse_header(lines):
    """Return ({id_code: [hier_names]}, {id_code: width}, index of $enddefinitions)."""
    scope = []
    ids = {}
    widths = {}
    for i, line in enumerate(lines):
        tok = line.split()
        if not tok:
            continue
        if tok[0] == "$scope":
            scope.append(tok[2])
        elif tok[0] == "$upscope":
            if scope:
                scope.pop()
        elif tok[0] == "$var":
            width = int(tok[2])
            code = tok[3]
            name = tok[4]
            hier = ".".join(scope + [name])
            ids.setdefault(code, []).append(hier)
            widths[code] = width
        elif tok[0] == "$enddefinitions":
            return ids, widths, i
    return ids, widths, len(lines)


def fmt(value, width):
    if width == 1 or value in ("x", "z"):
        return value
    if any(c in "xz" for c in value):
        return value
    return "0x%x" % int(value, 2)


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    path = sys.argv[1]
    wanted = sys.argv[2:]

    with open(path) as f:
        lines = f.read().splitlines()

    ids, widths, body_start = parse_header(lines)

    if wanted == ["--list"]:
        for code, names in sorted(ids.items(), key=lambda kv: kv[1][0]):
            print("%s  [%d]" % (", ".join(names), widths[code]))
        return

    watch = {}
    for pat in wanted:
        hits = [
            code
            for code, names in ids.items()
            if any(n == pat or n.endswith("." + pat) for n in names)
        ]
        if not hits:
            sys.exit("no signal matches %r (use --list)" % pat)
        if len(hits) > 1:
            matches = [n for c in hits for n in ids[c]]
            sys.exit("%r is ambiguous: %s" % (pat, ", ".join(matches)))
        watch[hits[0]] = pat
        print("# %s -> %s" % (pat, ids[hits[0]][0]))

    t = 0
    for line in lines[body_start + 1 :]:
        line = line.strip()
        if not line or line.startswith("$"):
            continue
        if line[0] == "#":
            t = int(line[1:])
        elif line[0] in "01xz":
            code = line[1:]
            if code in watch:
                print("%d\t%s=%s" % (t, watch[code], line[0]))
        elif line[0] in "bB":
            value, code = line[1:].split()
            if code in watch:
                print("%d\t%s=%s" % (t, watch[code], fmt(value, widths[code])))


if __name__ == "__main__":
    main()
