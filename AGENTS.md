# Nix

Shared devenv profiles, devenv modules and Pi extensions for the Jade repositories. It is one of the repositories of the Jade workspace. The workspace rules are in `../AGENTS.md`.

## Language

- Write code, identifiers, comments, commit messages, file names and documentation in English.

## Markdown

- Load the humanizer skill (`.agents/skills/humanizer`, from https://github.com/blader/humanizer) before writing or editing Markdown: documentation, decisions, pull request descriptions and comments in files.

## Naming

- Never abbreviate words in names of things the project defines: variables, functions, types, modules, files and directories.
- Use full words: `configuration` not `conf`, `application` not `app`, `response` not `res`, `request` not `req`, `error` not `err`, `context` not `ctx`, `repository` not `repo`, `database` not `db`, `identifier` not `id`, `message` not `msg`, `temporary` not `tmp`, `index` not `idx`, `count` not `cnt`, `buffer` not `buf`, `information` not `info`, `utilities` not `utils`.
- Names required by a language, tool or protocol keep their spelling, such as `impl`, `fmt`, `HTTP` and `URL`.

## Code

- Write idiomatic code for the language in use: its naming conventions, layout, error handling and standard tooling.
- Prefer composition over inheritance. Build behaviour from small units and shared interfaces.
- Borrow instead of copying. Avoid unnecessary allocations. Reserve capacity when the size is known.
- Ask before adding complex or unusual code for small performance gains.
- Do not silence warnings. Fix them. If a suppression is unavoidable, keep its scope narrow and explain it in a comment.
- Add comments only where they explain a non-obvious decision, invariant or workaround. Do not restate the code.
- Separate logical groups within a function with blank lines.

## Nix

- Prefer attribute paths (`a.b.c = value;`) to nested blocks, and `with pkgs; [ jq git ]` to `[ pkgs.jq pkgs.git ]` in package lists.
- Use a devenv module when one exists (`languages.javascript.bun.enable`, `languages.rust.enable`) instead of adding the package by hand.
- A change here reaches a repository only after `devenv update jade` runs there. Before pushing a profile change, test it from a repository by pointing its `jade` input at `path:../Nix` for that test only; do not commit that input.
- Profiles must work in every repository that imports them, alone or together (`profiles/rust` with `profiles/typescript`). Keep repository-specific configuration in that repository's `devenv.nix`.
- A package that nixpkgs lacks goes in `packages/<name>/default.nix`, written for `pkgs.callPackage`. Profiles and modules call it from there.
- Git hooks run outside the shell too, so a hook's entry refers to its tools by store path or puts them on `PATH` itself.

## TypeScript

- The Pi extensions live in `assets/` and are written in TypeScript. `modules/` links them into the repositories.
- Return expected failures as `Result` values with `TaggedError` types from better-result, and keep `throw` for defects. Load the adopt-better-result skill (`.agents/skills/adopt-better-result`, from https://github.com/dmmulroy/better-result) before changing error handling.
- Each extension is a self-contained folder with its own `package.json`, `bun.lock` and `tsconfig.json`. Code goes in `src/`, grouped in folders by concern, with an `index.ts` that re-exports each folder's public items: `src/worktree/` holds the domain logic and its `error.ts`, `src/pi/` the tools and commands, `src/utilities/` shared helpers such as `utilities/process/`. Tests mirror that layout in `test/`.
- Check and test the worktrees extension with `devenv tasks run nix:worktrees-check nix:worktrees-test`.
- Pi installs dependencies only for npm and git packages, and the extensions reach the repositories as local folders in the Nix store. `modules/worktrees` therefore builds `node_modules` from the tarballs that the extension's `bun.lock` pins, and those runtime dependencies must have no dependencies of their own.

## Tooling

- Run project tools through devenv: `devenv shell -- <command>`, or `devenv tasks run <task>` for reusable commands.
- Reusable commands are devenv tasks (decision D-0008 in the Jade planning database). Do not add another task runner or package manager.
- Generated files (`.editorconfig`, `.rustfmt.toml`, `.pi/mcp.json`, `.pi/extensions/`, `.agents/skills/`) come from `profiles/repository`, which `devenv.yaml` imports. Change the profile, not the generated files. They are ignored by git.
- Skills are installed by devenv tasks with `bunx skills add`. Their versions are pinned in `skills-lock.json`, which is committed.

## Worktrees

- Each task runs in its own agent session and its own worktree.
- Create worktrees with the `worktree_create` tool or `/worktree create <name>`, never with `git worktree add`. It runs `git twig new -b <name> <path> HEAD` and prepares the worktree's devenv shell.
- Remove worktrees with the `worktree_remove` tool or `/worktree remove <path>`, never by hand. It removes a worktree only when nothing would be lost.
- git twig copies only committed files. Commit `devenv.nix` and `devenv.lock` before creating worktrees that depend on them.

## Validation

- Before finishing a change, run the formatter, the linter and the tests through devenv. Checks must pass without warnings.
- Commit and push changes to this repository without asking, once the checks pass (D-0070). `git push --force-with-lease` needs no question, and a plain `--force` always needs the person.

## Commits

- Write commit messages as Conventional Commits: `<type>(<scope>): <summary>`, with a type such as `feat`, `fix`, `docs` or `chore`. Start the summary with a capital letter.
- When a commit carries out a record of the planning database (`Database/` in the Jade workspace), put the record's identifier in the scope: `feat(T-0012): Sign in with a passkey`, `chore(D-0005): Install the humanizer skill`. Use the task when there is one, and otherwise the decision, refinement or epic that the change carries out. Leave the scope out when no record applies.
