---
name: jade-tooling
description: devenv, tasks, Nix profiles, generated files and skills in the Jade repositories. Load before adding a tool, a dependency, a task or a skill, before editing devenv.nix, devenv.yaml or a file that devenv generates, or when a devenv command fails.
---

# Tooling in Jade

## devenv

- Run project tools through devenv: `devenv shell -- <command>`, or `devenv tasks run <task>` for reusable commands.
- Reusable commands are devenv tasks (D-0008). Do not add another task runner or package manager.
- A task's script is written inside `devenv.nix`, not in a separate file. A task takes arguments with `--input name=value`, which arrive as JSON in `$DEVENV_TASK_INPUT`.
- `nsh` and `cargo gc` get the environment of their checkout by themselves, so `devenv shell -- nsh check` and the `nsh` of `.devenv/profile/bin` build the same. Plain `cargo` does not, so build and lint through `cargo gc`.
- Builds and tests wait for one of four places of the Mac and run behind the programs of the person. A command that waits says which ones have the places. `JADE_QUEUE=off` runs one at once, for a person who asks for it.
- Run a task from the folder of the repository it belongs to, or from one of its worktrees. The `devenv.nix` of the Jade workspace imports the `devenv.nix` of each repository, so `devenv tasks list` there lists every task, but the workspace cannot run a task that needs a repository's toolchain (D-0075).

## Profiles and generated files

- Each repository's `devenv.yaml` imports a profile from the Nix repository (`github:JadeCommunity/Nix`): `profiles/repository`, `profiles/rust` or `profiles/typescript`, with some modules. The profile declares the generated files, the Git hooks and the skills. The repository's `devenv.nix` holds only what is specific to it.
- Generated files (`.editorconfig`, `.rustfmt.toml`, `.cargo/config.toml`, `.pre-commit-config.yaml`, `.pi/mcp.json`, `.pi/extensions/`, `.agents/skills/`) are ignored by Git. Change the profile in the Nix repository, or the repository's `devenv.nix`, never the generated file.
- A repository's `devenv.lock` pins the Nix repository. A change there reaches the repository after `devenv update jade`.
- `pi.mcpServers` writes `.pi/mcp.json`. Pi reads it, and `.pi/extensions/`, only in a trusted project.

## Skills

- Skills from outside are installed by devenv tasks with `bunx skills add` when a shell starts, outside CI only (T-0090). `skills-lock.json`, which is committed, pins their versions.
- The project's own skills are linked into `.agents/skills/` with `pi.skills`. The shared ones come from `assets/skills/` of the Nix repository, and a repository's own from its `skills/` folder. Edit the source, then enter the shell again.

## Nix

- Prefer attribute paths (`a.b.c = value;`) to nested blocks, and `with pkgs; [ jq git ]` to `[ pkgs.jq pkgs.git ]` in package lists.
- Use a devenv module when one exists (`languages.javascript.bun.enable`, `languages.rust.enable`) instead of adding the package by hand.
