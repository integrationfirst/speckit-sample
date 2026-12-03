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

Every run happens in its own git worktree, never in the main checkout. The engine runs
every step (shell and agent) in the directory the run was started from, so `run` creates
the worktree first and then starts the workflow inside it.

Commands (one JSON object on stdout; exit 0 ok, 2 refused, 3 waiting, 1 error):
  run      --story N [--integration I] [--dry-run] [--path P] [--no-install]
                                     `worktree`, then start `specify workflow run
                                     speckit-story-to-pr` inside the worktree (replaces this
                                     process; the JSON goes to stderr)
  worktree --story N [--path P] [--no-install]
                                     create (or reuse) the story's worktree from the default
                                     branch, on the temporary branch story/N; copy
                                     .claude/settings.local.json; run `npm ci` there
  cleanup  --story N [--path P] [--force]
                                     after the story's PR is merged: remove its worktree and
                                     delete its local branches (feature branch, story/N)
  worktree-check --story N           refuse unless running inside the story's worktree; print
                                     the spec folder prefix (the story number, 3+ digits)
  branch  --story N                  rename the worktree's story/N branch to the feature branch
                                     named after the spec folder that speckit.specify recorded
                                     in .specify/feature.json
  request --story N --stage S        post the spec/plan/tasks approval request on the story
                                     issue via `issue-flow request` (documents inlined; no
                                     Confluence)
  start   --story N                  commit the feature docs, record the branch, label in-progress
  open-pr --story N                  push the feature branch, open or update the PR into the
                                     default branch, label in-review

`worktree-check`, `branch`, `start` and `open-pr` run only from a workflow shell step
(ISSUE_FLOW_STEP=1), like the issue-flow CLI. `run`, `worktree` and `cleanup` are for people,
from the main checkout.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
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
    # Glob patterns allowed; contracts before quickstart so a too-long comment (issue-flow
    # truncates at ~60k characters) loses the quickstart first.
    "plan": ["plan.md", "research.md", "data-model.md", "contracts/*.md", "quickstart.md"],
    "tasks": ["tasks.md"],
}
STEP_COMMANDS = {"worktree-check", "branch", "start", "open-pr"}
WORKFLOW_ID = "speckit-story-to-pr"
LOCAL_FILES = [Path(".claude/settings.local.json")]   # untracked, needed by headless agents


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


def _feature_prefix(story: int) -> str:
    """Spec folder / feature branch prefix: the story issue number, zero-padded to 3 digits
    (#18 -> 018). Issue numbers are unique, so stories worked on in parallel can't collide
    the way the next free sequential number can."""
    return f"{story:03d}"


def _story_branch(story: int) -> str:
    """Temporary branch of the story's worktree until the spec folder name is known."""
    return f"story/{story}"


def _is_linked_worktree(root: Path) -> bool:
    gd = git(["rev-parse", "--path-format=absolute", "--git-dir"], root).strip()
    cd = git(["rev-parse", "--path-format=absolute", "--git-common-dir"], root).strip()
    return Path(gd).resolve() != Path(cd).resolve()


def _worktrees(root: Path) -> dict[Path, str]:
    """Registered worktrees: path -> branch name ('' when detached)."""
    out, path = {}, None
    for line in git(["worktree", "list", "--porcelain"], root).splitlines():
        if line.startswith("worktree "):
            path = Path(line[len("worktree "):]).resolve()
            out[path] = ""
        elif line.startswith("branch ") and path is not None:
            out[path] = line[len("branch "):].removeprefix("refs/heads/")
    return out


def _branch_exists(root: Path, name: str) -> bool:
    return subprocess.run(["git", "rev-parse", "--verify", "--quiet", f"refs/heads/{name}"],
                          cwd=root, capture_output=True).returncode == 0


# -- worktree
def worktree(args, root: Path) -> dict:
    """Create (or reuse) the story's worktree next to the main checkout:
    ../<repo>-story-<N> on branch story/<N>, from the default branch (origin's copy when it
    can be fetched). Idempotent: an existing worktree at that path is reused as is."""
    try:
        if _is_linked_worktree(root):
            raise Refusal("run this from the main checkout, not from a worktree")
        top = Path(git(["rev-parse", "--show-toplevel"], root).strip())
        path = (Path(args.path).expanduser().resolve() if args.path
                else top.parent / f"{top.name}-story-{args.story}")
        existing = _worktrees(top)
        created = False
        if path in existing:
            wt_branch = existing[path]
        elif path.exists():
            raise Refusal(f"{path} exists but is not a worktree of this repository")
        else:
            default = if_cli.Context(top).config.git.default_branch
            tmp = _story_branch(args.story)
            if _branch_exists(top, tmp):
                git(["worktree", "add", str(path), tmp], top)
            else:
                # Prefer the remote's default branch so the run starts up to date.
                fetched = subprocess.run(["git", "fetch", "--quiet", "origin", default],
                                         cwd=top, capture_output=True).returncode == 0
                base = f"origin/{default}" if fetched else default
                git(["worktree", "add", "--no-track", "-b", tmp, str(path), base], top)
            wt_branch, created = tmp, True
    except subprocess.CalledProcessError as e:
        raise Refusal(f"git failed: {(e.stderr or '').strip()}") from e
    copied = []
    for rel in LOCAL_FILES:
        if (top / rel).is_file() and not (path / rel).exists():
            (path / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(top / rel, path / rel)
            copied.append(str(rel))
    installed = False
    if (not args.no_install and (path / "package-lock.json").is_file()
            and not (path / "node_modules").exists()):
        # The test suites (issue-flow-config.yml) run npm scripts in the worktree.
        if subprocess.run(["npm", "ci"], cwd=path, stdout=sys.stderr).returncode != 0:
            raise Refusal(f"npm ci failed in {path}")
        installed = True
    return {"story": args.story, "path": str(path), "branch": wt_branch, "created": created,
            "copied": copied, "installed": installed}


# -- run
def run(args, root: Path) -> dict:
    """Create the worktree, then replace this process with the workflow run inside it."""
    out = worktree(args, root)
    print(json.dumps(out), file=sys.stderr)
    argv = ["specify", "workflow", "run", WORKFLOW_ID, "--input", f"story={args.story}",
            "--input", f"dry_run={'true' if args.dry_run else 'false'}"]
    if args.integration:
        argv += ["--input", f"integration={args.integration}"]
    print(f"cd {out['path']} && {' '.join(argv)}", file=sys.stderr)
    sys.stdout.flush()
    sys.stderr.flush()
    os.chdir(out["path"])
    os.execvp(argv[0], argv)


# -- cleanup
def cleanup(args, root: Path) -> dict:
    """Remove a story's worktree and its local branches once its PR is merged. Not a workflow
    step: the run's own state lives in the worktree, and the run ends at PR approval, before
    the merge. Refuses (unless --force) when the PR is not merged or the worktree has
    uncommitted changes to tracked files."""
    try:
        if _is_linked_worktree(root):
            raise Refusal("run this from the main checkout, not from a worktree")
        top = Path(git(["rev-parse", "--show-toplevel"], root).strip())
        path = (Path(args.path).expanduser().resolve() if args.path
                else top.parent / f"{top.name}-story-{args.story}")
        existing = _worktrees(top)
        if path not in existing and path.exists():
            raise Refusal(f"{path} is not a worktree of this repository; remove it by hand")
        tmp = _story_branch(args.story)
        branch = existing.get(path, "")
        # Only ever touch this story's own branches: story/N or <NNN>-<short-name>.
        if path in existing and branch != tmp and not branch.startswith(
                f"{_feature_prefix(args.story)}-"):
            raise Refusal(f"{path} is on '{branch or 'a detached HEAD'}', not on '{tmp}' or a "
                          f"'{_feature_prefix(args.story)}-' feature branch; remove it by hand")
        feature = branch if branch and branch != tmp else ""
        if path in existing and not args.force:
            dirty = git(["status", "--porcelain", "--untracked-files=no"], path).strip()
            if dirty:
                raise Refusal(f"{path} has uncommitted changes (--force discards them): "
                              + "; ".join(dirty.splitlines()))
        pr = None
        if feature and not args.force:
            ctx = if_cli.Context(top)
            prs = json.loads(ctx.gh.runner(["pr", "list", "--repo", ctx.config.repo,
                                            "--head", feature, "--state", "all",
                                            "--json", "number,state"]) or "[]")
            merged = [x for x in prs if x.get("state") == "MERGED"]
            if not merged:
                states = ", ".join(f"#{x['number']} {x['state'].lower()}" for x in prs) or "none"
                raise Refusal(f"no merged PR for '{feature}' (PRs: {states}); merge it first, "
                              "or --force to remove the worktree anyway")
            pr = merged[0]["number"]
        removed = False
        if path in existing:
            git(["worktree", "remove", *(["--force"] if args.force else []), str(path)], top)
            removed = True
        git(["worktree", "prune"], top)
        deleted = []
        for b in dict.fromkeys(x for x in (feature, tmp) if x):
            if _branch_exists(top, b):
                git(["branch", "-D", b], top)   # -D: a squash-merged branch is not "merged"
                deleted.append(b)
    except subprocess.CalledProcessError as e:
        raise Refusal(f"git failed: {(e.stderr or '').strip()}") from e
    return {"story": args.story, "path": str(path), "removed": removed,
            "deleted_branches": deleted, "pr": pr}


# -- worktree-check
def worktree_check(args, root: Path) -> dict:
    """First workflow step: the run must happen in the story's own worktree, so nothing is
    written to the main checkout."""
    try:
        linked = _is_linked_worktree(root)
        current = _current_branch(root)
    except subprocess.CalledProcessError as e:
        raise Refusal(f"git failed: {(e.stderr or '').strip()}") from e
    allowed = {_story_branch(args.story)}
    fb = StateDir(root, args.story).read("state").get("feature_branch")
    if fb:
        allowed.add(fb)
    if not linked or current not in allowed:
        raise Refusal(f"run this workflow inside story #{args.story}'s worktree (branch "
                      f"{_story_branch(args.story)}); start it with "
                      f"`.specify/story-flow/bin/story-flow.sh run --story {args.story}` "
                      f"from the main checkout (here: branch '{current}', "
                      f"{'a worktree' if linked else 'the main checkout'})")
    return {"story": args.story, "path": str(root.resolve()), "branch": current,
            "feature_prefix": _feature_prefix(args.story)}


# -- branch
def branch(args, root: Path) -> dict:
    """speckit.specify writes the spec folder but creates no branch in this project (no
    branch-creating before_specify hook), and issue-flow `record-feature` needs
    branch == spec folder name. Rename the worktree's temporary story/<N> branch to it."""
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
    prefix = _feature_prefix(args.story)
    if not name.startswith(f"{prefix}-"):
        raise Refusal(f"the spec folder {fdir} must start with the story number '{prefix}-' "
                      f"(specs/{prefix}-<short-name>), not a sequential number")
    current = _current_branch(root)
    default = if_cli.Context(root).config.git.default_branch
    # A spec folder that already exists on the default branch belongs to an earlier feature:
    # .specify/feature.json still points at it because the specify step wrote nothing.
    on_default = subprocess.run(["git", "cat-file", "-e", f"{default}:{fdir}/spec.md"],
                                cwd=root, capture_output=True).returncode == 0
    if on_default and current != name:
        raise Refusal(f"{fdir} already exists on '{default}', so the specify step did not write "
                      "a new spec (.specify/feature.json still points at an earlier feature)")
    # An older, sequentially numbered folder may already use this prefix.
    try:
        taken = [line.rstrip("/") for line in git(["ls-tree", "--name-only", default,
                                                   "specs/"], root).splitlines()
                 if Path(line).name.startswith(f"{prefix}-") and line.rstrip("/") != fdir]
    except subprocess.CalledProcessError:
        taken = []
    if taken:
        raise Refusal(f"prefix '{prefix}-' is already used on '{default}' by {', '.join(taken)}")
    if current == name:
        return {"branch": name, "feature_dir": fdir, "created": False}
    tmp = _story_branch(args.story)
    if current != tmp:
        raise Refusal(f"expected the worktree branch '{tmp}' (currently on '{current}'); "
                      f"start the run with `story-flow.sh run --story {args.story}`")
    if _branch_exists(root, name):
        raise Refusal(f"branch '{name}' already exists; delete it or finish that feature first")
    try:
        git(["branch", "-m", tmp, name], root)
    except subprocess.CalledProcessError as e:
        raise Refusal(f"git branch -m failed: {(e.stderr or '').strip()}") from e
    return {"branch": name, "feature_dir": fdir, "created": True}


# -- request
def request(args, root: Path) -> dict:
    state = StateDir(root, args.story)
    _, fdir = _feature(state)
    arts = []
    for pattern in STAGE_ARTIFACTS[args.stage]:
        for f in sorted((root / fdir).glob(pattern)):
            if f.is_file():
                arts.append(f.relative_to(root).as_posix())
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


COMMANDS = {"run": run, "worktree": worktree, "cleanup": cleanup,
            "worktree-check": worktree_check,
            "branch": branch, "request": request, "start": start, "open-pr": open_pr}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="story-flow")
    parser.add_argument("--root", default=None)
    sub = parser.add_subparsers(dest="command", required=True)
    for name in COMMANDS:
        sp = sub.add_parser(name)
        sp.add_argument("--story", type=int, required=True)
        if name == "request":
            sp.add_argument("--stage", required=True, choices=sorted(STAGE_ARTIFACTS))
        if name in ("run", "worktree", "cleanup"):
            sp.add_argument("--path", default=None,
                            help="worktree path (default: ../<repo>-story-<N>)")
        if name in ("run", "worktree"):
            sp.add_argument("--no-install", action="store_true", help="skip npm ci")
        if name == "cleanup":
            sp.add_argument("--force", action="store_true",
                            help="skip the merged-PR and uncommitted-changes checks")
        if name == "run":
            sp.add_argument("--integration", default=None)
            sp.add_argument("--dry-run", action="store_true")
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
