# Supervising task subagents

The session in the Jade workspace launches one subagent for each task, reviews its pull request and merges it (D-0072). The rex skill and the owner's rex-conventions skill describe panes, tabs, models and names. This file adds what is specific to Jade.

## Before a task starts

- Pick tasks that can start: `scripts/check.sh` of the refinement skill lists them.
- Two running tasks never change the same file. The root `Cargo.toml`, `Cargo.lock` and `devenv.nix` are shared by many tasks, so order the waves around them and say in the Notes of each task which files another running task owns.
- Claim the task in the database: `status: doing`, and `owner` with the tab and the pane label.
- Write a Notes section at the end of the task record with what you know now and the record does not say: where to look, what another task owns, what waits for a later task, what you will do yourself after the merge. Commit the database.
- Create the worktree with `worktree_create`, named after the task, as in `T-0003-development-tasks`.

## Launch

- Give the subagent the task skill with `--skill <workspace>/.agents/skills/task`, and a prompt that names the task: "Carry out task T-0003 with the task skill."
- Until Pi has the `pi-rex` version that handles the devenv hook, open the pane with no command, wait for the devenv prompt, and type the `pi` command. A command given to `open` is lost in a directory where the hook activates.
- Add a line for the agent to `/tmp/jade-agents.tsv`, and remove it when the agent ends.
- Watch a pane with a timeout of 30 minutes, not hours. A command that hangs keeps a running timer on the screen, so the watch never reports the pane as stalled. When the watch says "still running", read the screen: an elapsed time of many minutes on one command means a hang. Press `escape`, end the processes it left, say what you saw, and watch again.

## Review

- Read the pull request description and the diff against the scenarios and the checklist of the task. Check that the diff stays inside the Scope.
- Run the Verification commands yourself in the worktree.
- Read what the subagent says it did not verify. A checklist item that was expected to hold, and not checked, goes back to the same pane.
- A watch report can arrive late, for a pane you already handled. Ignore it.

## After the merge

- Merge with rebase, the only method the repositories allow, and pull the main checkout.
- Close the pane, remove the worktree with `worktree_remove` and delete the local branch (D-0073).
- Set the task to `done` and remove its `owner`. Update the handoff note (the active Note of kind `handoff`) and commit the database.
- When the merged change is in the Nix repository, lock the new commit in the repositories that need it with `devenv update jade`.
