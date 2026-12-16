# Nix

Shared devenv configuration for the Jade repositories.

## Profiles

- `profiles/repository` is the base every Jade repository imports. It enables JavaScript with bun, configures Claude Code (the devenv MCP server and the WorktreeCreate and WorktreeRemove hooks), runs shellcheck as a git hook, installs the humanizer skill and writes `.editorconfig`.
- `profiles/rust` adds to `profiles/repository` a stable Rust toolchain with a nightly rustfmt, clippy as a git hook, the rust-best-practices skill and `.rustfmt.toml`.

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

The files a profile writes (`.editorconfig`, `.rustfmt.toml`, `.cargo/config.toml`, `.mcp.json`, `.pre-commit-config.yaml`, `.claude/settings.json` and `.claude/skills/`) are symlinks into the Nix store, so add them to the repository's `.gitignore`.

## Git hooks

The profiles install their git hooks (shellcheck, and clippy for Rust) into `.devenv/hooks` and point the repository's `core.hooksPath` there. prek refuses to install while `core.hooksPath` comes from outside the repository scope, such as a global Git configuration. The path is relative, so each worktree runs the hooks installed in its own `.devenv`.

## Worktree hooks

`scripts/worktree-create.sh` creates a worktree with `git twig` at `Worktrees/<repository>/<name>` in the Jade workspace. It then runs `devenv allow` and enters the shell once, so the worktree gets its generated files and skills.

`scripts/worktree-remove.sh` removes a worktree only when nothing would be lost. It refuses when the worktree has uncommitted or untracked files, ignored files other than devenv caches and generated files, or commits missing from its upstream (from `main` when there is no upstream). It runs `devenv revoke` first and keeps the branch.

Both scripts expect the repository to sit directly inside the Jade workspace, which has a `devenv.nix` at its root.
