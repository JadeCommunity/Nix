# Nix

Shared devenv configuration for the Jade repositories.

## Profiles

- `profiles/repository` is the base every Jade repository imports. It enables JavaScript with bun, configures Pi (the worktrees extension and the shared skills), runs shellcheck as a git hook, installs the humanizer skill outside CI and writes `.editorconfig`.
- `profiles/rust` adds to `profiles/repository` a stable Rust toolchain with a nightly rustfmt, clippy as a git hook, `cargo gc` built from source (`packages/cargo-gc`, pinned to v0.2) so no Homebrew formula is needed, which goes through `with-environment` and, for what builds or tests, through `with-place`, the rust-best-practices skill (outside CI too), the `jade-rust` skill and `.rustfmt.toml`.
- `profiles/typescript` adds to `profiles/repository` a `bun install --frozen-lockfile` when a shell starts, and oxfmt and oxlint as git hooks. TypeScript, oxlint, oxlint-tsgolint and oxfmt come from the repository's `package.json`, so its `bun.lock` pins them and the profile installs none of them. oxfmt formats JavaScript, TypeScript, JSON, Markdown, YAML and CSS. oxlint runs with `--deny-warnings`; type-aware rules are turned on in the repository's `.oxlintrc.json` (`options.typeAware`).

A repository can import both profiles, as the Application does.

## Packages

`packages/` holds the derivations that nixpkgs lacks, each called with `pkgs.callPackage`:

- `packages/cargo-gc` builds the `cargo gc` subcommand from source.
- `packages/with-environment` runs a command with the variables of the devenv shell of its checkout, also when only `.devenv/profile/bin` is on PATH. Cargo builds a crate again when a variable that its build script read is another one, so a worktree that changed between the two ways built about 30 crates each time. With only the PATH, Cargo also took the Clippy of rustup in place of that of the profile.
- `packages/with-place` runs a command once one of the four places of the machine is free, with `nice`. A place is a lock on a file in `~/.cache/jade-queue`, which the system gives back when the command ends. While all are taken, it says which commands have them. In CI and with `JADE_QUEUE=off` the command runs at once.
- `packages/nsh` installs the nsh command of Native Shell (https://nsh.dev) from its release archives, which hold the CLI and the runtime of each platform. nixpkgs has another program with this name.

## Modules

- `modules/pi` configures the Pi coding agent for a project. `pi.mcpServers` writes `.pi/mcp.json`, `pi.extensions` links extensions into `.pi/extensions/`, and `pi.skills` links skills into `.agents/skills/`.
- `modules/skills` links the skills that every repository shares, from `assets/skills`, with `pi.skills`.
- `modules/worktrees` builds the worktrees extension from `assets/worktrees` and adds it to `pi.extensions`.
- `modules/interfaces` installs the free design skills of https://interfaces.dev/skills, outside CI only. The Application repository imports it, as `jade/modules/interfaces/default.nix` in its `devenv.yaml`, and so does the Jade workspace.
- `modules/nsh` adds nsh from `packages/nsh` to the shell, through `with-environment` and, for what builds or tests without a window, through `with-place`. Its `nsh.package` option holds the package, for git hooks, which run outside the shell. The Application imports it, as `jade/modules/nsh/default.nix` in its `devenv.yaml`.

The profiles import `modules/pi`, `modules/skills` and `modules/worktrees`. The Jade workspace imports them directly, because it is not a repository and has no profile.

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

A repository with TypeScript imports `jade/profiles/typescript` the same way, next to `jade/profiles/rust` when it has Rust too.

This needs devenv 2.4.1 or later. The repository's `devenv.lock` pins the commit of this repository; run `devenv update jade` to move to a newer one.

The files a profile writes (`.editorconfig`, `.rustfmt.toml`, `.cargo/config.toml`, `.pre-commit-config.yaml`, `.pi/mcp.json`, `.pi/extensions/` and `.agents/skills/`) are symlinks into the Nix store or are installed by tasks, so add them to the repository's `.gitignore`.

## Git hooks

The profiles install their git hooks (shellcheck, clippy and rustfmt for Rust, oxfmt and oxlint for TypeScript) into `.devenv/hooks` and point the repository's `core.hooksPath` there. prek refuses to install while `core.hooksPath` comes from outside the repository scope, such as a global Git configuration. The path is relative, so each worktree runs the hooks installed in its own `.devenv`.

Git runs the hooks with its own `PATH`, also when the commit starts outside the shell. oxfmt, oxlint and tsgolint start through `#!/usr/bin/env node`, and oxlint runs its JavaScript plugins in that Node, so the TypeScript hooks put the shell's Node first on `PATH`.

The npm package oxlint-tsgolint installs the tsgolint binary of each platform. On macOS it runs as installed. On Linux, the x86-64 binary is linked against glibc (`/lib64/ld-linux-x86-64.so.2`), so it runs on a GitHub Actions Ubuntu runner after `bun install`, while NixOS needs nix-ld or a patched binary. The arm64 binary is static.

## Worktrees extension

The extension gives the agent the `worktree_create` and `worktree_remove` tools, and gives you the `/worktree` command.

`worktree_create`, or `/worktree create <name> [repository]`, creates a worktree with `git twig` at `Worktrees/<repository>/<name>` in the Jade workspace, on a new branch from the repository's HEAD. It then runs `devenv allow` and enters the shell once, so the worktree gets its generated files and skills.

Before the shell, it gives the worktree the `target` of another checkout of the repository, copied on write, which takes under a second and no space. The source is the main checkout or a worktree with the same `devenv.lock` and the same `Cargo.lock`, that built something since that `Cargo.lock` came and where no build runs now. Among those it takes the one with the most builds. Without one, the worktree starts with no builds. Nothing has to keep a source fresh, because the last worktree that ran its checks is one.

Cargo decides by the times of the files what to compile again. Each file that is the same in both checkouts gets the time that it has in the source, and every other one the time of now. So the crates that differ, and those that hold the path of their folder, are compiled again, and nothing else. Skills from outside are copied from the main checkout, so that the shell does not fetch them and change `skills-lock.json`.

`worktree_remove`, or `/worktree remove <path>`, removes a worktree only when nothing would be lost. It refuses when the worktree has uncommitted or untracked files, ignored files other than devenv caches, generated files, installed packages and build directories, or commits that are neither merged nor pushed. It runs `devenv revoke` first and keeps the branch.

The tool asks nobody when every commit of the worktree is merged, whether or not its branch has a pull request (D-0073). A commit is merged when `origin/main` has its patch or when it went into a merged pull request, so a worktree without commits of its own goes too. When some commits are only pushed, the work on them goes on, and the tool asks you to confirm if Pi runs interactively.

Both expect the repository to sit directly inside the Jade workspace, which has a `devenv.nix` at its root.

## Skills

The project's own skills hold the rules that an agent needs only for some tasks, so that each `AGENTS.md` stays short. Their sources are tracked, and `pi.skills` links them into `.agents/skills/`, which Git ignores.

- `assets/skills/` holds the skills that every repository shares: `jade-code` (naming and code), `jade-workflow` (worktrees, commits, pushes and pull requests), `jade-tooling` (devenv, tasks, generated files and skills) and `jade-planning` (the planning database). `modules/skills` links them. `profiles/rust` links `jade-rust` (Rust and its lints).
- A repository keeps its own skills in its `skills/` folder and links them from its `devenv.nix`, only when `config.devenv.root` is the repository, because the Jade workspace imports that file too. This repository's own skill is `skills/nix-development`.

Pi looks for `.agents/skills/` from the working directory up to the root of the Git repository, or of the worktree. A session in a repository or a worktree therefore sees that checkout's links and not the workspace's, and a session in the workspace sees the workspace's.

## Developing the extensions

Each extension is a TypeScript folder in `assets/` with its own `package.json`, `bun.lock` and `tsconfig.json`. The code is in `src/` and the tests in `test/`. Expected failures are better-result `TaggedError` values. In `assets/worktrees/src`:

- `index.ts` is the entry point that `pi.extensions` in `package.json` names.
- `worktree/` creates and removes worktrees, and `worktree/error.ts` defines their errors. `worktree/warm.ts` copies the builds and the skills, and starts `worktree/clone-builds.ts` with Bun, because Node cannot copy a folder on write.
- `pi/` registers the tools and the `/worktree` command and turns errors into messages.
- `utilities/process/` runs commands and reports commands that cannot start.

Pi installs dependencies only for packages it fetches from npm or git. A local folder, such as the Nix store path that `.pi/extensions/` links to, loads as it is. `modules/worktrees` therefore copies the extension's TypeScript into the store and builds its `node_modules` from the tarballs that `bun.lock` pins, so the repositories need no `bun install`. Those runtime dependencies must not have dependencies of their own.

Check and test them with:

```sh
devenv tasks run nix:worktrees-check nix:worktrees-test
```
