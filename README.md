# Nix

Shared devenv configuration for the Jade repositories.

## Profiles

- `profiles/repository` is the base every Jade repository imports. It configures Claude Code (the devenv MCP server and the WorktreeCreate and WorktreeRemove hooks), installs the humanizer skill and writes `.editorconfig`.
- `profiles/rust` adds the rust-best-practices skill (installed as `rust-code-review`) and `.rustfmt.toml` to `profiles/repository`.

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

The files a profile writes (`.editorconfig`, `.rustfmt.toml`, `.mcp.json`, `.claude/settings.json` and `.claude/skills/`) are symlinks into the Nix store, so add them to the repository's `.gitignore`.

## Worktree hooks

`scripts/worktree-create.sh` creates a worktree with `git twig` at `Worktrees/<repository>/<name>` in the Jade workspace. It then runs `devenv allow` and enters the shell once, so the worktree gets its generated files and skills.

`scripts/worktree-remove.sh` removes a worktree only when nothing would be lost. It refuses when the worktree has uncommitted or untracked files, ignored files other than devenv caches and generated files, or commits missing from its upstream (from `main` when there is no upstream). It runs `devenv revoke` first and keeps the branch.

Both scripts expect the repository to sit directly inside the Jade workspace, which has a `devenv.nix` at its root.
