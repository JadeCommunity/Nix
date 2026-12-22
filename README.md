# Nix

Shared devenv configuration for the Jade repositories.

## Profiles

- `profiles/repository` is the base every Jade repository imports. It enables JavaScript with bun, configures Pi (the worktrees extension), runs shellcheck as a git hook, installs the humanizer skill outside CI and writes `.editorconfig`.
- `profiles/rust` adds to `profiles/repository` a stable Rust toolchain with a nightly rustfmt, clippy as a git hook, `cargo gc` built from source (`profiles/rust/cargo-gc.nix`, pinned to v0.2) so no Homebrew formula is needed, the rust-best-practices skill (outside CI too) and `.rustfmt.toml`.

## Modules

- `modules/pi` configures the Pi coding agent for a project. `pi.mcpServers` writes `.pi/mcp.json`, `pi.extensions` links extensions into `.pi/extensions/`, and `pi.skills` links skills into `.agents/skills/`.
- `modules/worktrees` builds the worktrees extension from `assets/worktrees` and adds it to `pi.extensions`.
- `modules/refinement` adds the refinement skill from `assets/skills/refinement` to `pi.skills`. Only the Jade workspace imports it.
- `modules/task` adds the task skill from `assets/skills/task` to `pi.skills`. Only the Jade workspace imports it, and passes it to subagents.
- `modules/supervision` adds the supervision skill from `assets/skills/supervision` to `pi.skills`. Only the Jade workspace imports it.
- `modules/interfaces` installs the free design skills of https://interfaces.dev/skills, outside CI only. The Application repository imports it, as `jade/modules/interfaces/default.nix` in its `devenv.yaml`, and so does the Jade workspace.
- `modules/oxc` runs oxfmt and oxlint as Git hooks, from the `package.json` of the repository, and installs its packages when a shell starts. A repository with TypeScript imports it, as `jade/modules/oxc/default.nix` in its `devenv.yaml`.

The profiles import `modules/pi` and `modules/worktrees`. The Jade workspace imports them directly, because it is not a repository and has no profile.

Pi loads `.pi/` only in a trusted project. Run `/trust` once in Pi from the Jade workspace: the decision also covers the repositories and worktrees inside it.

## Using a profile

Add the input and import a profile in the repository's `devenv.yaml`:

```yaml
inputs:
  jade:
    url: github:JadeCommunity/Nix
    flake: false
imports:
  - jade/profiles/rust
```

This needs devenv 2.4.1 or later. The repository's `devenv.lock` pins the commit of this repository; run `devenv update jade` to move to a newer one.

The files a profile writes (`.editorconfig`, `.rustfmt.toml`, `.cargo/config.toml`, `.pre-commit-config.yaml`, `.pi/mcp.json`, `.pi/extensions/` and `.agents/skills/`) are symlinks into the Nix store or are installed by tasks, so add them to the repository's `.gitignore`.

## Git hooks

The profiles install their git hooks (shellcheck, and clippy for Rust) into `.devenv/hooks` and point the repository's `core.hooksPath` there. prek refuses to install while `core.hooksPath` comes from outside the repository scope, such as a global Git configuration. The path is relative, so each worktree runs the hooks installed in its own `.devenv`.

## Worktrees extension

The extension gives the agent the `worktree_create` and `worktree_remove` tools, and gives you the `/worktree` command.

`worktree_create`, or `/worktree create <name> [repository]`, creates a worktree with `git twig` at `Worktrees/<repository>/<name>` in the Jade workspace, on a new branch from the repository's HEAD. It then runs `devenv allow` and enters the shell once, so the worktree gets its generated files and skills.

`worktree_remove`, or `/worktree remove <path>`, removes a worktree only when nothing would be lost. It refuses when the worktree has uncommitted or untracked files, ignored files other than devenv caches, generated files and Cargo's `target/`, or commits missing from its upstream (from `main` when there is no upstream). It runs `devenv revoke` first and keeps the branch. The tool asks you to confirm when Pi runs interactively, unless the pull request of the worktree's branch is merged: a finished task's worktree goes without asking.

Both expect the repository to sit directly inside the Jade workspace, which has a `devenv.nix` at its root.

## Refinement skill

The skill in `assets/skills/refinement` describes how the planning database of the Jade workspace is refined: reading every record, finding gaps, registering them as refinements, resolving them with the owner in rounds of questions, and recording the decisions and tasks that follow. `references/records.md` has the shape of each record and the task template. `scripts/apply.sh` writes a change to a copy of the database before the real one, and `scripts/check.sh` checks the database afterwards.

In Pi, run `/skill:refinement` from the Jade workspace, or ask for a refinement.

## Task skill

The skill in `assets/skills/task` holds the rules for a subagent that carries out one task of the planning database in its own worktree: what to read, where it may work, how it commits and opens its pull request, where its questions go and how it reports. The supervisor starts a subagent with `pi --skill <workspace>/.agents/skills/task` and a prompt that names the task.

## Supervision skill

The skill in `assets/skills/supervision` is the supervisor's side: taking over from another supervisor, keeping the handoff record of the planning database current, claiming a task and writing its Notes, launching, reviewing, merging and cleaning up. `scripts/status.sh` prints what a new supervisor needs: the active handoff, the tasks in flight, the open pull requests, the worktrees and the panes. `references/handoff.md` has the template of the handoff.

## Developing the extensions

Each extension is a TypeScript folder in `assets/` with its own `package.json`, `bun.lock` and `tsconfig.json`. The code is in `src/` and the tests in `test/`. Expected failures are better-result `TaggedError` values. In `assets/worktrees/src`:

- `index.ts` is the entry point that `pi.extensions` in `package.json` names.
- `worktree/` creates and removes worktrees, and `worktree/error.ts` defines their errors.
- `pi/` registers the tools and the `/worktree` command and turns errors into messages.
- `utilities/process/` runs commands and reports commands that cannot start.

Pi installs dependencies only for packages it fetches from npm or git. A local folder, such as the Nix store path that `.pi/extensions/` links to, loads as it is. `modules/worktrees` therefore copies the extension's TypeScript into the store and builds its `node_modules` from the tarballs that `bun.lock` pins, so the repositories need no `bun install`. Those runtime dependencies must not have dependencies of their own.

Check and test them with:

```sh
devenv tasks run nix:worktrees-check nix:worktrees-test
```
