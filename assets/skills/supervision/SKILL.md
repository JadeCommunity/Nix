---
name: supervision
description: "Supervise the task subagents of the Jade project, and hand the supervision over. Covers taking over from another supervisor, the handoff record in the planning database, claiming and launching tasks, reviewing and merging pull requests, and cleaning up. Use when asked to supervise tasks, to start the next tasks, to take over as supervisor, to continue where another session stopped, or to write, read or update the handoff."
---

# Supervision

One session in the Jade workspace is the supervisor. It launches a subagent for each task, reviews its pull request and merges it (D-0072). The owner can replace the supervisor at any moment, so everything a successor needs is in the planning database, never only in your context (D-0077).

Load the rex skill and the owner's rex-conventions skill for panes, tabs, models and names. Load the refinement skill before changing records. This skill adds what is specific to Jade.

## Take over

1. Run `scripts/status.sh` from the Jade workspace. It prints the active handoff, the tasks in flight with their owners, the tasks that can start, the open pull requests, the worktrees, the panes and the free disk.
2. Read the active handoff record in full, `Database/Handoff/H-00NN.md`, and the decisions it names.
3. Compare the handoff with what the script found. A pane, a worktree or a pull request that the handoff does not mention is the first thing to understand. When the two disagree, trust what the script found and correct the record.
4. Close the handoff you took over and create the next one, with FOLLOWS to it and yourself as `supervisor`. Copy what still holds and drop what is done.
5. Name your tab `Jade · Supervisor`. Read the screen of every pane in flight, watch the ones that work, and leave the ones that wait for the owner.
6. Tell the owner what you found: what runs, what waits for them, and what you will do next.

## The handoff record

A Handoff is a record of the database, `H-0001` onward, with `status` (`active` or `closed`), `supervisor` and a body. Exactly one is active. Its body has these sections, in this order:

- Supervisor: the session, its tab, its model, and anything odd about its state.
- In flight: for each task, the pane, the worktree, the pull request, the model, its state and what the supervisor does next for it.
- Waiting on the owner: each open question, where it is, and your recommendation.
- Promised: what you told the owner you would do and have not done yet.
- Decided without asking: choices you made that the owner has not reviewed.
- Next: the tasks to launch after the ones in flight, their order, and the files they will fight over.
- Traps: what cost you time and would cost a successor the same.

Update it whenever the state changes: a task claimed or merged, a question raised or answered, a promise made or kept. Then commit and push the database. A handoff that is one event behind is a wrong handoff. Leave out what the status script already finds by itself, such as branch names, and write what it cannot know: why, what next, and what the owner said.

`references/handoff.md` has the template and the statements that create and close a handoff.

## Before a task starts

- Pick tasks that can start. The status script lists them.
- Two running tasks never change the same file without knowing it. The root `Cargo.toml`, `Cargo.lock`, `devenv.nix` and the `lib.rs` of a crate are shared by many tasks. Order the waves around them, and say in the Notes of each task which files another running task owns.
- Check the free disk. A Desktop worktree grows to about 6G.
- Claim the task: `status: doing`, and `owner` with the tab and the pane label.
- Write a Notes section at the end of the task record with what you know now and the record does not say: where to look, what another task owns, what waits for a later task, what you will do yourself after the merge.
- Update the handoff, and commit the database.
- Create the worktree with `worktree_create`, named after the task, as in `T-0003-development-tasks`.

## Launch

- Start the subagent in the worktree with the task skill and a prompt that names the task:

  ```
  pi --provider autorouter --model <model>:<level> --name "<pane label>" --skill <workspace>/.agents/skills/task
  Carry out task T-0003 with the task skill.
  ```

- Choose the model by the table of rex-conventions: the cheapest that does the task well.
- Add a line for the agent to `/tmp/jade-agents.tsv`, and remove it when the agent ends.
- Watch a pane with a timeout of 30 minutes, not hours. A command that hangs keeps a running timer on the screen, so the watch never reports the pane as stalled. When the watch says "still running", read the screen: an elapsed time of many minutes on one command means a hang. Press `escape`, end the processes it left, say what you saw, and watch again.

## Questions from subagents

- A subagent asks the owner about design in its own pane. Rename the pane `! <label> · Question`, and tell the owner where it is, what the options are and what you recommend. Do not answer for the owner unless a decision or the owner's own words already settle it.
- Do not watch a pane that waits for the owner: the watch reports it again every minute. Check it when another report arrives, and watch it again once it works.
- Record the owner's answer in the decision it belongs to.

## Review

- Read the pull request description and the diff against the scenarios and the checklist of the task. Check that the diff stays inside the Scope and follows the decisions, D-0008 and the dependency rules included.
- Run the Verification commands and the repository's tasks yourself in the worktree, with a time limit.
- Read what the subagent says it did not verify. A checklist item that was expected to hold, and not checked, goes back to the same pane.
- A recording, a log or a fixture taken from the owner's machine is read field by field before it goes to a public repository.
- Send a change back to the pane that owns the work. It still holds the context.
- A watch report can arrive late, for a pane you already handled. Ignore it.

## After the merge

- Merge with rebase, the only method the repositories allow, and pull the main checkout.
- Tell the panes whose tasks touch the same files to rebase. `git push --force-with-lease` needs no question (D-0070).
- Close the pane, remove the worktree with `worktree_remove` and delete the local branch (D-0073).
- Set the task to `done` and remove its `owner`. Update the handoff and commit the database.
- When the merged change is in the Nix repository, lock the new commit in the repositories that need it with `devenv update jade`.
