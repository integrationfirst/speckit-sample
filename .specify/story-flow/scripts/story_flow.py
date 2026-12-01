"""story-flow: single-story helpers for the speckit-story-to-pr workflow.

issue-to-pr breaks an epic into new story issues (`breakdown`, `create-stories`) and keeps
them in issue-mapping.json, which `start-story`, `open-pr` and `pr-status` require. This
project's speckit-story-to-pr workflow instead processes ONE existing story issue end to end,
so the issue is both the issue-flow "epic" and its only "story" (same number), and no issue
is ever created.

This script supplies only the steps issue-flow cannot do for that shape. It reuses the
issue-flow package (config, GitHub adapter, state directory, git helper) read-only, and
writes the same keys to `.specify/issue-flow/<n>/stories/<n>/state.json` that issue-flow's
own `open-pr` writes, so issue-flow `pr-status`, `run-tests` and the `speckit.issue-flow.fix`
agent work unchanged.

Commands (one JSON object on stdout; exit 0 ok, 2 refused, 3 waiting, 1 error):
  branch  --story N                  switch to the feature branch named after the spec folder
                                     that speckit.specify recorded in .specify/feature.json
  request --story N --stage S        post the spec/plan/tasks approval request on the story
                                     issue via `issue-flow request` (documents inlined, plan
                                     includes contracts/*.md; no Confluence)
  start   --story N                  commit the feature docs, record the branch, label in-progress
  open-pr --story N                  push the feature branch, open or update the PR into the
                                     default branch, label in-review

Every command except `request` changes run state and runs only from a workflow shell step
(ISSUE_FLOW_STEP=1), like the issue-flow CLI.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

from issue_flow import cli as if_cli
from issue_flow.config import ConfigError
from issue_flow.gh import GhError
from issue_flow.prs import git
from issue_flow.state import StateDir

ISSUE_FLOW = Path(".specify/extensions/issue-flow/bin/issue-flow.sh")
FEATURE_JSON = Path(".specify/feature.json")
STAGE_ARTIFACTS = {
    "spec": ["spec.md"],
    "plan": ["plan.md", "research.md", "data-model.md", "quickstart.md"],
    "tasks": ["tasks.md"],
}
STEP_COMMANDS = {"branch", "start", "open-pr"}


class Refusal(Exception):
    """Exit 2."""


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _sname(story: int) -> str:
    return f"stories/{story}/state"


def _context(root: Path, story: int) -> if_cli.Context:
    """issue-flow Context with the same sticky dry-run rule as the issue-flow CLI."""
    env_dry = os.environ.get("ISSUE_FLOW_DRY_RUN", "").strip().lower() in if_cli.DRY_RUN_TRUE
    ctx = if_cli.Context(root, dry_run=env_dry)
    mode = StateDir(root, story).read(if_cli.DRY_RUN_FILE)
    if env_dry and "dry_run" in mode and not mode["dry_run"]:
        raise Refusal(f"#{story} state is from a real run; remove .specify/issue-flow/{story}/ "
                      "to start a dry run")
    if not env_dry:
        ctx.dry_run = bool(mode.get("dry_run"))
    return ctx


def _feature(state: StateDir) -> tuple[str, str]:
    st = state.read("state")
    fb, fdir = st.get("feature_branch"), st.get("feature_dir")
    if not fb or not fdir:
        raise Refusal("no feature recorded; run `issue-flow record-feature` first")
    return fb, fdir


def _current_branch(root: Path) -> str:
    return git(["rev-parse", "--abbrev-ref", "HEAD"], root).strip()


# -- branch
def branch(args, root: Path) -> dict:
    """speckit.specify writes the spec folder but creates no branch in this project (no
    branch-creating before_specify hook), and issue-flow `record-feature` needs
    branch == spec folder name. Create or switch to that branch, carrying the new files."""
    try:
        data = json.loads((root / FEATURE_JSON).read_text())
    except (OSError, ValueError) as e:
        raise Refusal(f"cannot read {FEATURE_JSON}: {e}") from e
    fdir = str(data.get("feature_directory") or "")
    m = re.fullmatch(r"specs/([0-9]{3,}-[a-z0-9][a-z0-9-]*)", fdir)
    if not m or not (root / fdir / "spec.md").is_file():
        raise Refusal(f"{FEATURE_JSON} does not point at a new spec folder with spec.md "
                      f"(got {fdir!r}); did the specify step write the spec?")
    name = m.group(1)
    current = _current_branch(root)
    default = if_cli.Context(root).config.git.default_branch
    # A spec folder that already exists on the default branch belongs to an earlier feature:
    # .specify/feature.json still points at it because the specify step wrote nothing.
    on_default = subprocess.run(["git", "cat-file", "-e", f"{default}:{fdir}/spec.md"],
                                cwd=root, capture_output=True).returncode == 0
    if on_default and current != name:
        raise Refusal(f"{fdir} already exists on '{default}', so the specify step did not write "
                      "a new spec (.specify/feature.json still points at an earlier feature)")
    exists = subprocess.run(["git", "rev-parse", "--verify", "--quiet", f"refs/heads/{name}"],
                            cwd=root, capture_output=True).returncode == 0
    if current == name:
        return {"branch": name, "feature_dir": fdir, "created": False}
    if current != default:
        raise Refusal(f"start the run from '{default}' (currently on '{current}')")
    try:
        git(["checkout", name] if exists else ["checkout", "-b", name], root)
    except subprocess.CalledProcessError as e:
        raise Refusal(f"git checkout failed: {(e.stderr or '').strip()}") from e
    return {"branch": name, "feature_dir": fdir, "created": not exists}


# -- request
def request(args, root: Path) -> dict:
    state = StateDir(root, args.story)
    _, fdir = _feature(state)
    arts = [f"{fdir}/{name}" for name in STAGE_ARTIFACTS[args.stage]
            if (root / fdir / name).is_file()]
    if args.stage == "plan":
        # Interface contracts are part of the plan the team lead approves.
        arts += sorted(p.relative_to(root).as_posix()
                       for p in (root / fdir / "contracts").glob("*.md") if p.is_file())
    if not arts:
        raise Refusal(f"no {args.stage} document found in {fdir}")
    argv = [str(root / ISSUE_FLOW), "request", "--epic", str(args.story), "--stage", args.stage,
            "--target", str(args.story),
            "--summary", f"Story #{args.story}: {args.stage} for `{fdir}`. Approve or reject "
                         "below; the documents are included in full (no Confluence page)."]
    for a in arts:
        argv += ["--artifact", a]
    proc = subprocess.run(argv, cwd=root, capture_output=True, text=True,
                          env={**os.environ, "ISSUE_FLOW_STEP": "1"})
    sys.stderr.write(proc.stderr)
    try:
        out = json.loads(proc.stdout.strip().splitlines()[-1])
    except (ValueError, IndexError):
        out = {"error": f"issue-flow request printed no JSON (exit {proc.returncode})"}
    if proc.returncode != 0:
        raise Refusal(out.get("error") or f"issue-flow request failed (exit {proc.returncode})")
    return out


# -- start
def start(args, root: Path) -> dict:
    ctx = _context(root, args.story)
    state = StateDir(root, args.story)
    fb, fdir = _feature(state)
    ctx.require_trigger_label(args.story)
    current = _current_branch(root)
    if current != fb:
        raise Refusal(f"expected the feature branch '{fb}' (currently on '{current}')")
    try:
        if git(["status", "--porcelain", "--", fdir], root).strip():
            git(["add", "--", fdir], root)
            git(["commit", "-q", "-m", f"docs(#{args.story}): spec, plan and tasks", "--", fdir],
                root)
    except subprocess.CalledProcessError as e:
        raise Refusal(f"git failed: {(e.stderr or '').strip()}") from e
    base = ctx.config.git.default_branch
    st = state.read(_sname(args.story))
    st.update(branch=fb, base=base, branch_point=base)
    state.write(_sname(args.story), st)
    label = ctx.config.progress_labels.get("in_progress")
    if label:
        ctx.gh.add_labels(args.story, [label])
    return {"story": args.story, "branch": fb, "base": base}


def _parent(ctx, story: int) -> int | None:
    try:
        d = json.loads(ctx.gh.runner(["api", f"repos/{ctx.config.repo}/issues/{story}"]))
    except (GhError, ValueError):
        return None
    url = d.get("parent_issue_url") or ""
    m = re.search(r"/issues/(\d+)$", url)
    return int(m.group(1)) if m else None


def _pr_body(title: str, story: int, parent: int | None, fdir: str, report: str) -> str:
    lines = [f"## {title}", "",
             f"Implements story #{story}. Spec, plan and tasks: [`{fdir}/`]({fdir}/).", "",
             f"Closes #{story}"]
    if parent:
        lines.append(f"Part of #{parent}")
    lines += ["", "### Latest test report", "", report or "_No test report available._", "",
              "🤖 Generated with [Claude Code](https://claude.com/claude-code)"]
    return "\n".join(lines)


# -- open-pr
def open_pr(args, root: Path) -> dict:
    ctx = _context(root, args.story)
    state = StateDir(root, args.story)
    _, fdir = _feature(state)
    st = state.read(_sname(args.story))
    br, base = st.get("branch"), st.get("base")
    if not br or not base:
        raise Refusal(f"story #{args.story} has no branch; run `story-flow start` first")
    if _current_branch(root) != br:
        raise Refusal(f"expected to be on '{br}' before pushing")
    rep = root / ".specify/issue-flow" / str(args.story) / "stories" / str(args.story) / "test-report.md"
    report = rep.read_text(errors="replace") if rep.is_file() else ""
    issue = ctx.gh.issue(args.story)
    if ctx.config.trigger_label not in issue["labels"]:
        raise Refusal(f"issue #{args.story} no longer has the '{ctx.config.trigger_label}' "
                      "label; flow stopped")
    # Same ordering as issue-flow open-pr: clear the reviewed head before pushing so a failed
    # push or rev-parse can never leave an older approval valid (pr-status fails closed).
    st.update(push_started_at=now(), head_sha="")
    state.write(_sname(args.story), st)
    if ctx.dry_run:
        print(f"DRY-RUN git push -u origin {br}", file=sys.stderr)
    else:
        try:
            git(["push", "-u", "origin", br], root)
        except subprocess.CalledProcessError as e:
            raise Refusal(f"git push failed: {(e.stderr or '').strip()}") from e
    head_sha = "" if ctx.dry_run else git(["rev-parse", "HEAD"], root).strip()
    st.update(last_push_at=now(), head_sha=head_sha)
    state.write(_sname(args.story), st)
    if st.get("pr"):
        pr, url, created = st["pr"], st.get("pr_url", ""), False
        ctx.gh.pr_comment(pr, f"### New push — test report\n\n{report or '_No test report available._'}")
    else:
        body = _pr_body(issue["title"], args.story, _parent(ctx, args.story), fdir, report)
        res = ctx.gh.pr_create(head=br, base=base, title=f"{issue['title']} (#{args.story})",
                               body=body)
        pr, url, created = res["number"], res["url"], True
    st.update(pr=pr, pr_url=url)
    state.write(_sname(args.story), st)
    labels = ctx.config.progress_labels
    if labels.get("in_progress"):
        try:
            ctx.gh.remove_labels(args.story, [labels["in_progress"]])
        except GhError as e:
            if "404" not in str(e) and "Not Found" not in str(e):
                raise
    if labels.get("in_review"):
        ctx.gh.add_labels(args.story, [labels["in_review"]])
    return {"story": args.story, "pr": pr, "url": url, "created": created}


COMMANDS = {"branch": branch, "request": request, "start": start, "open-pr": open_pr}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="story-flow")
    parser.add_argument("--root", default=None)
    sub = parser.add_subparsers(dest="command", required=True)
    for name in COMMANDS:
        sp = sub.add_parser(name)
        sp.add_argument("--story", type=int, required=True)
        if name == "request":
            sp.add_argument("--stage", required=True, choices=sorted(STAGE_ARTIFACTS))
    args = parser.parse_args(argv)
    root = Path(args.root) if args.root else Path.cwd()
    try:
        if args.command in STEP_COMMANDS and os.environ.get(if_cli.STEP_ENV, "") != "1":
            raise Refusal(f"'{args.command}' runs only from a workflow shell step "
                          f"({if_cli.STEP_ENV}=1)")
        out = COMMANDS[args.command](args, root)
        print(json.dumps(out))
        return 0
    except (Refusal, if_cli.Refusal, ConfigError) as e:
        print(json.dumps({"error": str(e)}))
        return 2
    except Exception as e:  # noqa: BLE001
        import traceback
        traceback.print_exc(file=sys.stderr)
        print(json.dumps({"error": f"{type(e).__name__}: {e}"}))
        return 1


if __name__ == "__main__":
    sys.exit(main())
