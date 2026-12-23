---
name: nix-development
description: How to change the Nix repository of Jade, with its profiles, modules, packages, Git hooks, shared skills and Pi extensions. Load before changing any of them, and before testing a change of this repository from another one.
---

# Changing the Nix repository

README.md describes each profile, module and package.

## Profiles, modules and packages

- A change here reaches a repository only after `devenv update jade` runs there. Before pushing a change, test it from a repository, or a worktree of one, with its `jade` input pointed at `path:` and the absolute path of your Nix checkout or worktree, for that test only. Do not commit that input.
- Profiles must work in every repository that imports them, alone or together (`profiles/rust` with `profiles/typescript`). Keep the configuration of one repository in that repository's `devenv.nix`.
- A package that nixpkgs lacks goes in `packages/<name>/default.nix`, written for `pkgs.callPackage`. Profiles and modules call it from there.
- Git hooks run outside the shell too, so a hook's entry refers to its tools by store path or puts them on `PATH` itself.

## Skills

- The skills that every repository shares are in `assets/skills/`. `modules/skills` links them with `pi.skills`, and both `profiles/repository` and the Jade workspace import it. `profiles/rust` adds `jade-rust`.
- This repository's own skills are in `skills/`, linked by `devenv.nix`.
- A skill's description says when to load it, because an agent sees only the name and the description until it loads the skill.

## Extensions

- The Pi extensions live in `assets/` and are written in TypeScript. `modules/` links them into the repositories.
- Return expected failures as `Result` values with `TaggedError` types from better-result, and keep `throw` for defects. Load the adopt-better-result skill before changing error handling.
- Each extension is a self-contained folder with its own `package.json`, `bun.lock` and `tsconfig.json`. Code goes in `src/`, grouped in folders by concern, with an `index.ts` that re-exports each folder's public items: `src/worktree/` holds the domain logic and its `error.ts`, `src/pi/` the tools and commands, `src/utilities/` shared helpers such as `utilities/process/`. Tests mirror that layout in `test/`.
- Check and test the worktrees extension with `devenv tasks run nix:worktrees-check nix:worktrees-test`.
- Pi installs dependencies only for npm and git packages, and the extensions reach the repositories as local folders in the Nix store. `modules/worktrees` therefore builds `node_modules` from the tarballs that the extension's `bun.lock` pins, and those runtime dependencies must have no dependencies of their own.
