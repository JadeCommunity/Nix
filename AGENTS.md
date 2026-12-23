# Nix

Shared devenv profiles, modules, packages, skills and Pi extensions for the Jade repositories. README.md describes each one.

- Write code, comments, commit messages, file names and documentation in English.
- Never abbreviate a word in a name the project defines: `configuration`, not `conf`.
- Create and remove worktrees only with the `worktree_create` and `worktree_remove` tools.
- Commit and push changes to this repository without asking once its checks pass (D-0070). A plain `--force` always needs the person.
- Record the work in the planning database: a task for each piece of work, a decision for each choice of the owner.
- Before finishing, run the checks through devenv and test a profile change from a repository. Checks pass without warnings.

## Skills

Load a skill before the work it covers:

| Skill | Work |
| --- | --- |
| `nix-development` | a profile, module, package, hook, shared skill or extension of this repository |
| `jade-code` | writing or reviewing code |
| `jade-tooling` | devenv files, tasks, tools and skills |
| `jade-workflow` | a worktree, a commit, a push or a pull request |
| `jade-planning` | a record of the planning database |
| `humanizer` | Markdown, a commit body or the text of a pull request |
