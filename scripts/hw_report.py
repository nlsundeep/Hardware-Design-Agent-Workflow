#!/usr/bin/env python3
"""Deterministic tooling for hw-feature session reports (AgenticWorkflow/).

Subcommands:
  init            create the per-feature folder AgenticWorkflow/<date>_<feature>/ (with logs/)
                  and a new report inside it with header + START marker
  scan            list all reports in an IP with state / last stage / mid-flight sections
                  (finds reports at AgenticWorkflow/ top level and one folder deep)
  append-section  append a stage section (stdin) to the report end — the only
                  sanctioned way to add a section; ordering is correct by
                  construction (terminal reports accept only --addendum)
  status          detail for one report (machine-parseable position)
  stage-complete  append a STAGE:<id>:COMPLETE marker after a passed stage-exit gate
                  (refuses while the stage has pending job tickets)
  job-submit      record a detached long-running tool job (farm regression,
                  synth, ...) as a JOB:<stage>:<ticket>:SUBMITTED marker; the
                  stage stays open and any later session can harvest it
  job-harvest     close a pending job ticket with a JOB:...:HARVESTED marker
                  (--result PASS/FAIL/KILLED/LOST) after checking the job
  complete        append the WORKFLOW:COMPLETE terminal marker
  abandon         append the WORKFLOW:ABANDONED terminal marker (requires --reason)

A job is PENDING iff it has SUBMITTED with no matching HARVESTED marker;
scan/status list pending jobs with their check commands so a fresh session
knows exactly what to run.

Exit codes: 0 ok / terminal, 10 in-progress work found (scan/status), 2 usage error.
stdlib only; no network; append-only — this tool never rewrites report content.
"""
import argparse
import datetime
import re
import sys
from pathlib import Path

MARKER_RE = re.compile(r"<!--\s*(WORKFLOW:[A-Z]+|STAGE:[A-Za-z0-9._]+:[A-Z]+)([^>]*?)-->")
JOB_RE = re.compile(r"<!--\s*JOB:([A-Za-z0-9._]+):([A-Za-z0-9_-]+):(SUBMITTED|HARVESTED)([^>]*?)-->")
ATTR_RE = re.compile(r'(\w+)="([^"]*)"')
JOB_RESULTS = ("PASS", "FAIL", "KILLED", "LOST")
STAGE_ID_RE = re.compile(r"^S[0-9]+[a-z]?(\.[A-Za-z0-9]+)?$")
SECTION_RE = re.compile(r"^## +(S[0-9]+[a-z]?[^ ]*) ", re.M)
STAGE_HEADING_RE = re.compile(r"^## +(S[0-9]+[a-z]?)\b", re.M)
REPORT_NAME_RE = re.compile(r"^\d{4}-\d{2}-\d{2}_(.+)_REPORT\.md$")

EXIT_IN_PROGRESS = 10


def now_iso():
    return datetime.datetime.now().astimezone().isoformat(timespec="seconds")


def wf_dir(ip_dir):
    return Path(ip_dir) / "AgenticWorkflow"


def find_reports(d):
    """All session reports: legacy top-level files plus per-feature folders."""
    if not d.is_dir():
        return []
    return sorted(set(d.glob("*_REPORT.md")) | set(d.glob("*/*_REPORT.md")))


def analyze(path):
    text = Path(path).read_text(encoding="utf-8")
    markers = [(m.group(1), m.start(), m.end()) for m in MARKER_RE.finditer(text)]
    terminal = next((k for k, _, _ in markers
                     if k in ("WORKFLOW:COMPLETE", "WORKFLOW:ABANDONED")), None)
    stage_markers = [k.split(":")[1] for k, _, _ in markers if k.startswith("STAGE:")]
    last_end = markers[-1][2] if markers else 0
    midflight = SECTION_RE.findall(text[last_end:])
    jobs = {}
    for m in JOB_RE.finditer(text):
        j = jobs.setdefault((m.group(1), m.group(2)),
                            {"stage": m.group(1), "ticket": m.group(2), "attrs": {}})
        j["state"] = m.group(3)
        j["attrs"].update(dict(ATTR_RE.findall(m.group(4))))
    pending = [j for j in jobs.values() if j["state"] == "SUBMITTED"]
    return {
        "terminal": terminal,
        "state": terminal.split(":")[1] if terminal else "IN-PROGRESS",
        "last_stage": stage_markers[-1] if stage_markers else None,
        "stages_done": stage_markers,
        "midflight_sections": midflight,
        "pending_jobs": pending,
        "has_start": any(k.startswith("WORKFLOW:START") for k, _, _ in markers),
    }


def append_marker(path, marker):
    info = analyze(path)
    if info["terminal"]:
        sys.exit(f"ERROR: {path} already terminal ({info['terminal']}); refusing to append {marker}")
    with open(path, "a", encoding="utf-8") as f:
        f.write(f"\n<!-- {marker} ts={now_iso()} -->\n")
    print(f"appended: <!-- {marker} -->  -> {path}")


def cmd_init(args):
    d = wf_dir(args.ip_dir)
    for report in find_reports(d):
        m = REPORT_NAME_RE.match(report.name)
        if not (m and m.group(1) == args.feature):
            continue
        info = analyze(report)
        if info["state"] == "IN-PROGRESS":
            sys.exit(f"ERROR: in-progress report for this feature exists: {report}\n"
                     f"Resume it (status: last stage {info['last_stage']}) or abandon it first.")
    date = datetime.date.today().isoformat()
    feature_dir = d / f"{date}_{args.feature}"
    (feature_dir / "logs").mkdir(parents=True, exist_ok=True)
    path = feature_dir / f"{date}_{args.feature}_REPORT.md"
    if path.exists():
        sys.exit(f"ERROR: {path} already exists")
    header = (
        f"# Feature Session Report: {args.title or args.feature}\n\n"
        f"| Field | Value |\n|---|---|\n"
        f"| IP / repo | {Path(args.ip_dir).name} (`{args.ip_dir}`) |\n"
        f"| Feature request (verbatim) | \"{args.request or args.title or args.feature}\" |\n"
        f"| Mode | {args.mode} |\n"
        f"| Harness / model | {args.harness} |\n"
        f"| Started | {now_iso()} |\n"
        f"| Report status | IN PROGRESS |\n"
        f"\n<!-- WORKFLOW:START feature={args.feature} ts={now_iso()} -->\n"
    )
    path.write_text(header, encoding="utf-8")
    print(f"created: {path}")


def cmd_scan(args):
    d = wf_dir(args.ip_dir)
    reports = find_reports(d)
    if not reports:
        print(f"no reports under {d}")
        return 0
    in_progress = 0
    print(f"{'report':<64} {'state':<12} {'last stage':<11} {'jobs':<6} mid-flight")
    for r in reports:
        info = analyze(r)
        if info["state"] == "IN-PROGRESS":
            in_progress += 1
        mid = ",".join(info["midflight_sections"]) or "-"
        njobs = len(info["pending_jobs"])
        jobs = f"{njobs} PEND" if njobs else "-"
        rel = str(r.relative_to(d))
        print(f"{rel:<64} {info['state']:<12} {str(info['last_stage'] or '-'):<11} {jobs:<6} {mid}")
    return EXIT_IN_PROGRESS if in_progress else 0


def cmd_status(args):
    info = analyze(args.report)
    for k in ("state", "last_stage", "stages_done", "midflight_sections"):
        print(f"{k}: {info[k]}")
    for j in info["pending_jobs"]:
        a = j["attrs"]
        print(f"pending_job: {j['stage']}/{j['ticket']} job=\"{a.get('job', '?')}\" "
              f"check=\"{a.get('check', '?')}\"")
    if info["state"] == "IN-PROGRESS":
        if info["pending_jobs"]:
            nxt = ("harvest pending jobs first (run each check command; when done, "
                   "digest logs, adjudicate, job-harvest --result ...)")
        elif info["midflight_sections"]:
            nxt = f"continue mid-flight section {info['midflight_sections']}"
        else:
            nxt = f"start stage after {info['last_stage'] or 'S0 (no stage yet)'}"
        print(f"resume: {nxt}")
        return EXIT_IN_PROGRESS
    return 0


def cmd_stage_complete(args):
    if not STAGE_ID_RE.match(args.stage):
        sys.exit(f"ERROR: bad stage id '{args.stage}' (expected e.g. S7, S7.slice2, S11a)")
    stuck = [j for j in analyze(args.report)["pending_jobs"] if j["stage"] == args.stage]
    if stuck and not args.force:
        tickets = ", ".join(f"{j['stage']}/{j['ticket']}" for j in stuck)
        sys.exit(f"ERROR: stage {args.stage} has pending job tickets ({tickets}) — "
                 f"harvest them first (job-harvest), or pass --force if intentional")
    text = Path(args.report).read_text(encoding="utf-8")
    headings = STAGE_HEADING_RE.findall(text)
    base = args.stage.split(".")[0]
    if headings and headings[-1] != base and not args.force:
        sys.exit(f"ERROR: last stage section in report is '{headings[-1]}' but marker is "
                 f"for '{args.stage}' — append the {base} section first "
                 f"(or pass --force if this is intentional)")
    append_marker(args.report, f"STAGE:{args.stage}:COMPLETE")


def _attr(value):
    """Marker attribute values live inside double quotes — normalize any."""
    return (value or "").replace('"', "'")


def cmd_job_submit(args):
    if not STAGE_ID_RE.match(args.stage):
        sys.exit(f"ERROR: bad stage id '{args.stage}' (expected e.g. S8, S8.slice2, S11d)")
    info = analyze(args.report)
    for j in info["pending_jobs"]:
        if j["stage"] == args.stage and j["ticket"] == args.ticket:
            sys.exit(f"ERROR: ticket {args.stage}/{args.ticket} is already pending "
                     f"(job=\"{j['attrs'].get('job', '?')}\") — harvest it or pick a new ticket id")
    append_marker(args.report,
                  f'JOB:{args.stage}:{args.ticket}:SUBMITTED '
                  f'job="{_attr(args.job_id)}" check="{_attr(args.check)}"')


def cmd_job_harvest(args):
    info = analyze(args.report)
    match = [j for j in info["pending_jobs"]
             if j["stage"] == args.stage and j["ticket"] == args.ticket]
    if not match:
        pend = ", ".join(f"{j['stage']}/{j['ticket']}" for j in info["pending_jobs"]) or "none"
        sys.exit(f"ERROR: no pending ticket {args.stage}/{args.ticket} "
                 f"(pending: {pend}) — nothing to harvest")
    append_marker(args.report,
                  f'JOB:{args.stage}:{args.ticket}:HARVESTED result="{args.result}"')


def cmd_append_section(args):
    body = sys.stdin.read()
    stripped = body.lstrip()
    if not (stripped.startswith("## ") or stripped.startswith("---")):
        sys.exit("ERROR: section must start with '## ' (or a '---' rule before it)")
    info = analyze(args.report)
    if info["terminal"]:
        first_heading = next((ln for ln in stripped.splitlines() if ln.startswith("## ")), "")
        if not (args.addendum and first_heading.startswith("## Addendum")):
            sys.exit(f"ERROR: {args.report} is terminal ({info['terminal']}); only "
                     f"'## Addendum …' sections may be appended, with --addendum")
    with open(args.report, "a", encoding="utf-8") as f:
        if not body.startswith("\n"):
            f.write("\n")
        f.write(body)
        if not body.endswith("\n"):
            f.write("\n")
    print(f"appended section -> {args.report}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    sp = sub.add_parser("init")
    sp.add_argument("--ip-dir", required=True)
    sp.add_argument("--feature", required=True, help="kebab-case slug")
    sp.add_argument("--title")
    sp.add_argument("--request")
    sp.add_argument("--mode", default="SUPERVISED")
    sp.add_argument("--harness", default="unspecified")
    sp.set_defaults(fn=cmd_init)

    sp = sub.add_parser("scan")
    sp.add_argument("--ip-dir", required=True)
    sp.set_defaults(fn=cmd_scan)

    sp = sub.add_parser("status")
    sp.add_argument("--report", required=True)
    sp.set_defaults(fn=cmd_status)

    sp = sub.add_parser("stage-complete")
    sp.add_argument("--report", required=True)
    sp.add_argument("--stage", required=True)
    sp.add_argument("--force", action="store_true",
                    help="skip the last-section-heading consistency check")
    sp.set_defaults(fn=cmd_stage_complete)

    sp = sub.add_parser("job-submit")
    sp.add_argument("--report", required=True)
    sp.add_argument("--stage", required=True, help="stage the job belongs to, e.g. S8.slice2")
    sp.add_argument("--ticket", required=True, help="ticket id unique within the stage, e.g. t1")
    sp.add_argument("--job-id", required=True, help="farm/tool job identifier (LSF/SLURM id, run dir, ...)")
    sp.add_argument("--check", required=True,
                    help="exact command a later session runs to check job status")
    sp.set_defaults(fn=cmd_job_submit)

    sp = sub.add_parser("job-harvest")
    sp.add_argument("--report", required=True)
    sp.add_argument("--stage", required=True)
    sp.add_argument("--ticket", required=True)
    sp.add_argument("--result", required=True, choices=JOB_RESULTS,
                    help="adjudicated outcome after checking the job and digesting its logs")
    sp.set_defaults(fn=cmd_job_harvest)

    sp = sub.add_parser("append-section")
    sp.add_argument("--report", required=True)
    sp.add_argument("--addendum", action="store_true",
                    help="allow appending an '## Addendum …' section to a terminal report")
    sp.set_defaults(fn=cmd_append_section)

    sp = sub.add_parser("complete")
    sp.add_argument("--report", required=True)
    sp.set_defaults(fn=lambda a: append_marker(a.report, "WORKFLOW:COMPLETE"))

    sp = sub.add_parser("abandon")
    sp.add_argument("--report", required=True)
    sp.add_argument("--reason", required=True)
    sp.set_defaults(fn=lambda a: append_marker(a.report, f'WORKFLOW:ABANDONED reason="{a.reason}"'))

    args = p.parse_args()
    rc = args.fn(args)
    sys.exit(rc or 0)


if __name__ == "__main__":
    main()
