# Story to Pull Request Workflow

`speckit-story-to-pr` (v0.2.0) is a project-local Spec Kit workflow. It takes **one** GitHub story issue to an approved spec, plan and task list, then to **one** tested, QA-approved and reviewed pull request. It is the single-story version of [`issue-to-pr`](issue-to-pr-workflow.md). It writes no Confluence pages and creates no GitHub issues. Each run happens in the story's own git worktree, so the main checkout is never switched or modified, and several stories can run side by side.

- **Definitions:** `.specify/workflows/speckit-story-to-pr/workflow.yml` and the approval sub-workflow `.specify/workflows/speckit-story-stage/workflow.yml`
- **Helper:** `.specify/story-flow/bin/story-flow.sh`, a project script for `run`, `worktree`, `cleanup`, `worktree-check`, `branch`, `request`, `start` and `open-pr`
- **Reused unchanged:** the `issue-flow` extension's CLI, approver config (`issue-flow-config.yml`), test suites and `speckit.issue-flow.fix`
- **Worktree:** `../<repo>-story-<story>` (for example `../speckit-sample-story-42`). Its branch starts as `story/<story>` and is renamed to the spec folder name after `specify`.
- **Spec folder:** `specs/<NNN>-<short-name>`, where `NNN` is the story issue number zero-padded to 3 digits (issue #42 → `specs/042-book-loans`). The workflow doesn't use the next sequential number, because two stories in progress at the same time would get the same one. The `branch` step refuses a folder without this prefix, or a prefix that an older folder on `main` already uses.
- **Run state:** inside the worktree: `.specify/workflows/runs/<run-id>/` (engine) and `.specify/issue-flow/<story>/` (story issue number)

## Start, check and resume a run

```bash
# from the main checkout; the issue needs the coding-agent label
.specify/story-flow/bin/story-flow.sh run --story <issue>          # [--dry-run] [--integration I] [--path P] [--no-install]

cd ../speckit-sample-story-<issue>                                 # every later command runs in the worktree
specify workflow status <run-id>
specify workflow resume <run-id>                                   # after an approval or a fix

# after the PR is merged
.specify/story-flow/bin/story-flow.sh cleanup --story <issue>   # from the main checkout
```

`story-flow run` does four things:
1. Fetches `origin/main` and creates the worktree from it on the branch `story/<issue>`. If that fetch fails, it uses the local `main`.
2. Copies `.claude/settings.local.json`, which isn't tracked but the headless agents need.
3. Runs `npm ci`, because the test suites need `node_modules`.
4. Starts `specify workflow run speckit-story-to-pr` inside the worktree.

Running `run` again for the same story reuses the existing worktree. Use `story-flow worktree --story <issue>` to only create the worktree.

The engine runs every step, shell and agent alike, in the directory where the run started, and has no per-step working directory. That is why the worktree has to exist before the run starts and can't be created by a step partway through. The first step, `worktree_check`, refuses a run that was not started inside the story's worktree.

As with `issue-to-pr`, the run never waits in place. A pending approval stops it (exit 3) with a "waiting for ..." message. `resume` re-runs only the step that stopped.

## Flow

```mermaid
flowchart TD
    start(["story-flow run --story N<br/>worktree ../repo-story-N on story/N"]) --> check["worktree_check"]
    check --> pull["pull_issue<br/>issue-flow pull-issue"]
    pull --> specify["specify<br/>/speckit.specify: ONE user story"]
    specify --> branch["branch<br/>story-flow: rename story/N → spec folder"]
    branch --> record["record_feature"]
    record --> sSpec[["stage spec"]] --> plan["plan"] --> sPlan[["stage plan"]] --> tasks["tasks"] --> sTasks[["stage tasks"]]
    sTasks --> startS["start<br/>story-flow: commit docs, in-progress label"]
    startS --> impl["implement<br/>all tasks, commit, no push"]
    impl --> tests["run_tests"] -->|fail| fix["fix_tests"] --> tests
    tests -->|pass| qa["qa_publish → qa_wait<br/>qa_lead /approve IF-qa-rN"]
    qa -->|rejected| fixqa["fix_qa"] --> tests
    qa -->|approved| pr["open_pr<br/>story-flow: push, PR into main,<br/>Closes #story, Part of #parent"]
    pr --> prw["pr_wait<br/>team_lead GitHub Approve review"]
    prw -->|changes requested| fixpr["fix_pr"] --> tests
    prw -->|approved| done(["Run completed"])
```

Each `stage` box calls `speckit-story-stage`:
1. `story-flow request` posts the documents inline on the story issue as a "Review requested" comment. The spec stage posts `spec.md`; the plan stage posts `plan.md`, `research.md`, `data-model.md`, every `contracts/*.md` and `quickstart.md` when they exist; the tasks stage posts `tasks.md`.
2. `issue-flow check-approval --wait` waits for the approvers.
3. If the document changed after the request (stale), the stage posts a new request. If it was rejected, the stage regenerates the document from the feedback and posts a new request.

## Who approves what

These come from `issue-flow-config.yml`, the same as for `issue-to-pr`. Every request and approval happens on the **story issue**, except the PR review.

| Stage | Roles | How |
|---|---|---|
| spec | product_owner, business_analyst, solution_architect (all) | comment `/approve IF-spec-rN` or `/reject IF-spec-rN <feedback>` on the story issue |
| plan | team_lead | comment `/approve IF-plan-rN` |
| tasks | team_lead | comment `/approve IF-tasks-rN` |
| qa | qa_lead | comment `/approve IF-qa-rN` |
| pr | team_lead | a GitHub **Approve** review on the latest pushed commit |

## Differences from issue-to-pr

| | issue-to-pr | speckit-story-to-pr |
|---|---|---|
| Input | epic issue | one story issue, which is both the "epic" and its only story |
| Story issues | created by `create-stories` | none created |
| Review documents | Confluence page + GitHub comment (publish agent) | GitHub comment with the documents inline (CLI, no agent) |
| Feature branch | must already exist (known issue) | `branch` step renames the worktree's `story/<N>` branch to the spec folder name |
| Working copy | the main checkout | the story's own worktree `../<repo>-story-<N>` |
| Branches and PRs | docs on the feature branch, one stacked branch and PR per story | one feature branch, one PR into `main` carrying docs and code |
| Epic | stays open, gets story sub-issues | not touched; the PR body says `Part of #<parent>` when the story is a sub-issue |

## Notes

- **Start with `story-flow run`, from the main checkout.** `worktree_check` refuses any other place, and `branch` refuses unless the worktree is on `story/<N>` or already on the feature branch. The worktree is created from `main`, so changes to the workflow or `story-flow` only reach a run once they are on `main`.
- **One worktree per story. Clean it up after the merge** with `story-flow cleanup --story <N>`, run from the main checkout. It removes the worktree and deletes the local `story/<N>` and `<NNN>-…` branches. It refuses in these cases:
  - the feature branch has no merged PR;
  - the worktree has uncommitted changes;
  - the worktree is on any other branch.

  `--force` skips the first two checks. For example, use it after a run you stopped before its `branch` step: the spec files it left behind aren't committed, so git won't remove the worktree without `--force`. The remote branch is left alone.
- **Cleanup isn't a workflow step,** for two reasons. The run keeps its own state in the worktree (`.specify/workflows/runs/`, `.specify/issue-flow/`), so a step can't delete the worktree it's running in. And the run ends when the team lead approves the PR, which is before anyone merges it.
- **State compatibility.** `story-flow start` and `open-pr` write the same keys to `.specify/issue-flow/<story>/stories/<story>/state.json` that issue-flow's own `open-pr` writes: `branch`, `base`, `pr`, `pr_url`, `last_push_at` and `head_sha`. That is why issue-flow `pr-status` and the fix agent work unchanged. Change those keys only together with issue-flow.
- **Agent steps run headless.** Specify, plan, tasks, implement and fix run in background Claude sessions that can't ask for permission. Every command they need must be allowed, including `python3 .specify/extensions/companion/scripts/...` (the companion tracker's hooks) and `.specify/scripts/bash/...` scripts. Unlike `issue-to-pr`, this workflow needs no Atlassian tools.
- **Dry run.** `--input dry_run=true` logs every GitHub write instead of making it. Nothing goes to Confluence, so a dry run here has no side effects outside the repository.
