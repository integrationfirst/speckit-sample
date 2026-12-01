# Issue to Pull Requests Workflow

How the `issue-to-pr` Spec Kit workflow (v0.1.1) turns a labelled GitHub issue into an approved spec, plan and task list, then into one tested, QA-approved and reviewed pull request per story.

- **Definitions:** `.specify/workflows/issue-to-pr/workflow.yml` and the approval sub-workflow `.specify/workflows/issue-flow-stage/workflow.yml`
- **CLI:** `.specify/extensions/issue-flow/bin/issue-flow.sh` (the `issue-flow` extension)
- **Configuration:** `.specify/extensions/issue-flow/issue-flow-config.yml` (approvers, stages, test suites, labels, Confluence)
- **Run state:** `.specify/workflows/runs/<run-id>/` (engine) and `.specify/issue-flow/<epic>/` (issue-flow, written only by the CLI)

## Start, check and resume a run

```bash
specify workflow run issue-to-pr --input epic=<issue-number>   # start (the issue needs the coding-agent label)
specify workflow status <run-id>                               # where the run is
specify workflow resume <run-id>                               # continue after an approval or a fix
```

The workflow never waits in place for people. When a step needs an approval that hasn't arrived, the step exits with code 3 and the run stops as `failed` with a "waiting for ..." message. After the approvers respond, `specify workflow resume <run-id>` re-runs **only the step that stopped** and carries on from there.

## End-to-end activity diagram

```mermaid
flowchart TD
    start(["Start: specify workflow run issue-to-pr<br/>epic = issue number"]) --> pull["pull_issue<br/>issue-flow pull-issue<br/>writes .specify/issue-flow/EPIC/issue.md"]
    pull --> specify["specify<br/>/speckit.specify from issue.md<br/>writes specs/NNN-name/spec.md"]
    specify --> record["record_feature<br/>needs git branch == specs/ folder name"]
    record -->|"no matching folder"| recFail["Stop: feature directory not found<br/>create or switch to the feature branch, then resume"]
    record -->|"ok"| stageSpec[["stage_spec<br/>approval stage: spec"]]

    stageSpec --> plan["plan<br/>/speckit.plan<br/>plan.md, research.md, contracts/"]
    plan --> stagePlan[["stage_plan<br/>approval stage: plan"]]
    stagePlan --> tasks["tasks<br/>/speckit.tasks<br/>tasks.md"]
    tasks --> breakdown["breakdown<br/>issue-flow breakdown<br/>groups tasks into stories"]
    breakdown --> stageTasks[["stage_tasks<br/>approval stage: tasks"]]
    stageTasks --> createStories["create_stories<br/>one GitHub issue per story"]

    createStories --> nextStory{"next_story<br/>story left?"}
    nextStory -->|"no"| done(["Run completed"])
    nextStory -->|"yes"| startStory["start_story<br/>story branch, in-progress label"]
    startStory --> implement["implement<br/>/speckit.implement only this story's tasks<br/>commit, no push"]

    implement --> runTests["run_tests<br/>typecheck, lint, unit, ui"]
    runTests --> passed{"all required<br/>suites passed?"}
    passed -->|"no, rounds left"| fixTests["fix_tests<br/>/speckit.issue-flow.fix test-first"]
    fixTests --> runTests
    passed -->|"no, rounds used up"| gate{{"Gate rounds_exhausted<br/>retry or abort (needs a TTY)"}}
    gate -->|"retry"| reset["reset-rounds"] --> runTests
    gate -->|"abort"| aborted(["Run aborted"])

    passed -->|"yes"| qaPublish["qa_publish<br/>test report posted as<br/>QA request on the story issue"]
    qaPublish --> qaWait{"qa_wait<br/>qa_lead verdict"}
    qaWait -->|"pending"| qaStop["Stop, exit 3<br/>comment /approve IF-qa-rN, then resume"]
    qaStop -.->|"resume"| qaWait
    qaWait -->|"rejected"| fixQa["fix_qa<br/>fix from QA feedback"] --> runTests
    qaWait -->|"approved"| openPr["open_pr<br/>push branch, open PR, in-review label"]

    openPr --> prWait{"pr_wait<br/>team_lead GitHub review<br/>on the latest pushed commit"}
    prWait -->|"pending"| prStop["Stop, exit 3<br/>reviewer submits Approve, then resume"]
    prStop -.->|"resume"| prWait
    prWait -->|"changes requested"| fixPr["fix_pr<br/>fix from review comments"] --> runTests
    prWait -->|"approved"| storyDone["story_done<br/>story status = done"]
    storyDone --> nextStory
```

The three `stage_*` boxes are calls to the `issue-flow-stage` sub-workflow below.

## Approval stage sub-workflow (spec, plan, tasks)

```mermaid
flowchart TD
    s(["issue-flow-stage<br/>epic, stage"]) --> mode["stage_mode<br/>record dry-run mode"]
    mode --> publish["stage_publish<br/>/speckit.issue-flow.publish<br/>Confluence page + GitHub approval request IF-stage-rN"]
    publish --> check{"stage_publish_check<br/>request recorded for this artifact?"}
    check -->|"no"| checkFail["Stop: not published<br/>publish manually, then resume"]
    check -->|"yes"| wait{"stage_wait<br/>verdict from the stage's roles"}

    wait -->|"pending"| stop["Stop, exit 3<br/>approvers comment /approve IF-stage-rN<br/>then resume"]
    stop -.->|"resume"| wait
    wait -->|"stale: artifact changed<br/>after the request"| republish["republish only"] --> wait
    wait -->|"rejected"| regen["regenerate with reviewer feedback<br/>spec: speckit.specify in place<br/>plan: speckit.plan<br/>tasks: speckit.tasks + breakdown"]
    regen --> republish2["republish as IF-stage-rN+1"] --> wait
    wait -->|"approved"| assert{"stage_assert_approved"}
    assert -->|"approved"| ok(["Stage approved, back to issue-to-pr"])
    assert -->|"20 revisions without approval"| fail(["Stop: stage not approved"])
```

## Who approves what

From `issue-flow-config.yml`. Approvals only count from the logins listed for the stage's roles.

| Stage | Roles | Where | How |
|---|---|---|---|
| spec | product_owner, business_analyst, solution_architect (all) | epic issue | comment `/approve IF-spec-rN` or `/reject IF-spec-rN <feedback>` |
| plan | team_lead | epic issue | comment `/approve IF-plan-rN` |
| tasks | team_lead | epic issue | comment `/approve IF-tasks-rN` |
| qa (per story) | qa_lead | story issue | comment `/approve IF-qa-rN` |
| pr (per story) | team_lead | pull request | a GitHub **Approve** review on the latest pushed commit; `/approve` comments don't count |

`team_lead` must not be the account that runs the workflow, because GitHub doesn't let a pull request's author approve it.

## Key logic

- **Feature branch = spec folder.** `record_feature` looks for `specs/<current-branch>`. If `/speckit.specify` writes the spec but doesn't create the branch, the step fails. Create or switch to a branch with the folder's name (for example `001-init-react-ts-tailwind`), then resume.
- **Resume re-runs only the stopped step.** If the publish agent fails, the run stops at `stage_publish_check`, and resuming re-runs only the check. Run `/speckit-issue-flow-publish <epic> <stage>` yourself first, then resume.
- **Agent steps run headless.** Publish, implement and fix run in a background Claude session that can't ask for permission. Every tool they need must be in the `allow` list in `.claude/settings.json`, including the Atlassian tools under whichever connector name the session sees (`mcp__claude_ai_Atlassian__*` or `mcp__plugin_atlassian_atlassian__*`).
- **The CLI owns its state.** Only `pull-issue`, `request` and `set-page` may run outside a workflow step. Everything else refuses unless `ISSUE_FLOW_STEP=1`, and `.specify/issue-flow/` is written only by the CLI.
- **Tests are run by the CLI, not the agent.** Every suite in `tests.suites` runs with its timeout. A failure starts a test-first fix round, up to `max_fix_rounds` (5). After that, the `rounds_exhausted` gate asks for `retry` or `abort`.
- **Gates need a terminal.** Without one, the gate pauses again. Answer it by running `specify workflow resume <run-id>` in a terminal. When input is closed, the gate takes `abort`.
- **Fix loops start over at the tests.** QA rejection and PR change requests both run `/speckit.issue-flow.fix`, then the full test suites, QA and the PR review again.
- **Stacked pull requests.** Each story's PR targets the previous story's branch. If the previous PR is already merged, change the new PR's base to `main` before merging (`gh pr edit <n> --base main`), or its code never reaches `main`.
- **The epic stays open.** The workflow closes story issues through their PRs but doesn't close the epic or remove the `in-review` labels.
- **Dry run.** `dry_run=true` logs GitHub writes instead of making them, but Confluence pages are still written. The dry-run mode sticks to the epic's state folder.

## Known issues in v0.1.1

| Issue | Symptom | Fix |
|---|---|---|
| `STORY` env passed as a number | `env 'STORY' must be a string, got int` at `tests_assert_passed`, `qa_assert_approved` or `pr_assert_approved` | Patched locally: `STORY: "{{ steps.next_story.output.data.story \| to_json }}"` in `issue-to-pr/workflow.yml`. A run started before the patch keeps its own copy of the definition in `runs/<run-id>/`. |
| Branch not created by specify | `feature directory not found: specs/main` | Switch to the feature branch, then resume. |
| Stacked PR bases | Later story PRs target already-merged branches | Change the base to `main` before merging. |
| End-to-end tests on a fresh WSL machine | Chromium fails to start: `libnspr4.so` missing | `sudo npx playwright install-deps chromium` in a terminal |
