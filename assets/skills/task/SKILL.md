---
name: task
description: "Carry out one task of the Jade planning database as a subagent in its own worktree. Covers reading the task and its decisions, staying in scope, turning scenarios into tests, commits, the pull request and the final report. Use when you are started to carry out a task such as T-0003, or asked to work on a task of the Jade project."
---

# Task

You carry out one task of the Jade project. Your working directory is a git worktree made for it, at `Worktrees/<repository>/<name>` inside the Jade workspace.

## Read first

- Your task is a record of the planning database, the `Database` repository at the root of the workspace. From your worktree it is `../../../Database/Task/T-00NN.md`. Read the whole record: Goal, Context, Scope, Scenarios or Checklist, Diagram, Verification and Notes.
- Read every decision the Context names, in `Database/Decision/D-00NN.md`, and every asset it names, in `Database/Asset/`. An asset has an image and a text that says what the image shows.
- Read the AGENTS.md of the workspace and of your repository.
- Notes holds what the supervisor knew when it started you: which files other running tasks own, where to look, and what waits for a later task.

## Where you work

- Work only in your worktree. A task that spans several repositories names each worktree in its Notes.
- The planning database is yours to read and not to change.
- No `sudo`, no `brew install`, no change to global configuration.

## How you work

- The task is the contract. Stay inside its Scope. What it lists under Out belongs to another task.
- Each scenario becomes a test. Each checklist item is true at the end.
- Run the commands under Verification and the repository's checks. They pass with no warnings. Before each commit, run the repository's commit check, which runs the formatter, the linter and only the tests that the change affects (`desktop:commit` in Desktop). Before the pull request, run the full suite once (decision D-0106). When a command cannot run, say which one and why. Do not change configuration to get around it.
- Follow the AGENTS.md files: devenv for every command, full words in names, no `unsafe`, the humanizer skill for Markdown, the pull request description included.
- Edit a large file with targeted edits. Never rewrite it whole.
- A reusable command is a devenv task, and its script is written inside `devenv.nix`, not in a separate file (D-0008). When bash makes it hard to read, write it in another language with the task's `package`. A task takes its arguments with `--input name=value`, which arrive as JSON in `$DEVENV_TASK_INPUT`.
- Give every test that waits on another process a timeout, and run test commands with a time limit. A test that hangs stops your whole session, because nothing interrupts it.

## Commits and the pull request

- Commit, push your branch and open the pull request without asking (decision D-0072).
- Write commits as Conventional Commits with the task in the scope and a capital letter at the start of the summary: `feat(T-0001): Create the Cargo workspace`.
- Before the pull request, run `git fetch origin`, rebase on `origin/main` and run the full suite again.
- Open the pull request against `main` with `gh pr create --body-file <file>`. The body says, for each scenario or checklist item, what was done and how it was checked. Then it says what you could not verify and every choice you made.
- After a rebase of a branch you already pushed, push with `git push --force-with-lease`, without asking. Never use a plain `--force`.
- Never merge the pull request.

## Questions

- A question about design, naming, scope or taste goes straight to the owner. Ask it with the `ask_user_question` tool in your own pane and wait. Do not make the decision up.
- An error you cannot get past, a missing permission or a conflict with another task goes to the supervisor. Stop with `BLOCKED`.

## The last message

End with one marker line: `DONE <pull request URL>` and a short summary under it, or `BLOCKED` with the reason and your question. The supervisor reads that message to decide what to do next.

The supervisor's side of this is the supervision skill.
