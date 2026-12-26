---
name: jade-workflow
description: How a task of a Jade repository goes from its worktree to a pull request, and who may commit and push. Load before creating or removing a worktree, committing, pushing or opening a pull request.
---

# From worktree to pull request

## Worktrees

- Each task runs in its own agent session and its own worktree, at `Worktrees/<repository>/<branch>` in the Jade workspace.
- Create a worktree with the `worktree_create` tool or `/worktree create <name>`, never with `git worktree add` or by hand. It runs `git twig new -b <name> <path> HEAD`, copies the builds of another checkout and prepares the worktree's devenv shell.
- Remove a worktree with the `worktree_remove` tool or `/worktree remove <path>`, never by hand. It removes a worktree only when nothing would be lost.
- Remove a worktree as soon as its work is finished: its pull request merged, or its commits on `main`. The agent that merges removes it. The tool asks nobody when every commit is merged, also for a worktree without a pull request or without commits, and asks the person when commits are only pushed (D-0073). When it refuses, read what would be lost before you do anything else.
- git twig copies only committed files. Commit `devenv.nix` and `devenv.lock` before creating worktrees that depend on them.

## Checks

- Before finishing a change, run the repository's formatter, linter and tests through devenv. The skill or the AGENTS.md of the repository names its tasks. Checks pass without warnings.

## Commits and pushes

- Do not commit or push unless the person asks. There are three exceptions:
  - In the Database and Nix repositories, commit and push without asking once their checks pass (D-0070).
  - A subagent that carries out a task commits in its worktree, pushes its branch and opens a pull request without asking, in any repository. It never merges (D-0072).
  - The session that the person talks to commits, pushes and opens pull requests for the work that the person asked for, and merges them with a rebase, without asking, in any repository (D-0134). It first reviews the whole diff, also that of a subagent, and sees the checks pass on the head that it merges. It does not merge what waits for a choice of the person.
- `git push --force-with-lease` needs no question. A plain `--force` always needs the person.
- Write commit messages as Conventional Commits: `<type>(<scope>): <summary>`, with a type such as `feat`, `fix`, `docs` or `chore`. Start the summary with a capital letter.
- When a commit carries out a record of the planning database, put the record's identifier in the scope: `feat(T-0012): Sign in with a passkey`, `chore(D-0005): Install the humanizer skill`. Use the task when there is one, and otherwise the decision, refinement or epic that the change carries out. Leave the scope out when no record applies.
- Load the humanizer skill before writing a commit body or the text of a pull request.
