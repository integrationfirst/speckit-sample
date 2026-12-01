# Story to Pull Request Workflow

`speckit-story-to-pr` (v0.1.0) is a project-local Spec Kit workflow. It takes **one** GitHub story issue to an approved spec, plan and task list, then to **one** tested, QA-approved and reviewed pull request. It is the single-story version of [`issue-to-pr`](issue-to-pr-workflow.md). It writes no Confluence pages and creates no GitHub issues.

- **Definitions:** `.specify/workflows/speckit-story-to-pr/workflow.yml` and the approval sub-workflow `.specify/workflows/speckit-story-stage/workflow.yml`
- **Helper:** `.specify/story-flow/bin/story-flow.sh`, a project script for `branch`, `request`, `start` and `open-pr`
- **Reused unchanged:** the `issue-flow` extension's CLI, approver config (`issue-flow-config.yml`), test suites and `speckit.issue-flow.fix`
- **Run state:** `.specify/workflows/runs/<run-id>/` (engine) and `.specify/issue-flow/<story>/` (story issue number)

## Start, check and resume a run

```bash
git switch main && git pull --ff-only                              # start from an up-to-date main
specify workflow run speckit-story-to-pr --input story=<issue>     # the issue needs the coding-agent label
specify workflow status <run-id>
specify workflow resume <run-id>                                   # after an approval or a fix
```

As with `issue-to-pr`, the run never waits in place. A pending approval stops it (exit 3) with a "waiting for ..." message. `resume` re-runs only the step that stopped.

## Flow

```mermaid
flowchart TD
    start(["specify workflow run speckit-story-to-pr<br/>story = issue number"]) --> pull["pull_issue<br/>issue-flow pull-issue"]
    pull --> specify["specify<br/>/speckit.specify: ONE user story"]
    specify --> branch["branch<br/>story-flow: switch to branch = spec folder"]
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
1. `story-flow request` posts the documents inline on the story issue as a "Review requested" comment. The spec stage posts `spec.md`; the plan stage posts `plan.md`, `research.md`, `data-model.md`, `quickstart.md` and every `contracts/*.md` file that exists; the tasks stage posts `tasks.md`.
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
| Feature branch | must already exist (known issue) | `branch` step creates it from the spec folder name |
| Branches and PRs | docs on the feature branch, one stacked branch and PR per story | one feature branch, one PR into `main` carrying docs and code |
| Epic | stays open, gets story sub-issues | not touched; the PR body says `Part of #<parent>` when the story is a sub-issue |

## Notes

- **Start on `main`.** The `branch` step refuses to run from any other branch, unless that branch is already the story's feature branch.
- **State compatibility.** `story-flow start` and `open-pr` write the same keys to `.specify/issue-flow/<story>/stories/<story>/state.json` that issue-flow's own `open-pr` writes: `branch`, `base`, `pr`, `pr_url`, `last_push_at` and `head_sha`. That is why issue-flow `pr-status` and the fix agent work unchanged. Change those keys only together with issue-flow.
- **Agent steps run headless.** Specify, plan, tasks, implement and fix run in background Claude sessions that can't ask for permission. Every command they need must be allowed, including `python3 .specify/extensions/companion/scripts/...` (the companion tracker's hooks) and `.specify/scripts/bash/...` scripts. Unlike `issue-to-pr`, this workflow needs no Atlassian tools.
- **Dry run.** `--input dry_run=true` logs every GitHub write instead of making it. Nothing goes to Confluence, so a dry run here has no side effects outside the repository.
