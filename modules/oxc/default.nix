{ lib, ... }:
{
  # oxlint and oxfmt come from the package.json of the repository, so its bun.lock pins them and an editor finds the same
  # ones. The install is quick when nothing changed, and the hooks need it before the first commit in a worktree.
  tasks."javascript:install".exec = "bun install --frozen-lockfile";
  tasks."javascript:install".before = [ "devenv:enterShell" ];

  # The formatter writes the files, and the hook fails when it changed one, as the hook of rustfmt does.
  git-hooks.hooks.oxfmt.enable = true;
  git-hooks.hooks.oxfmt.entry = lib.mkForce "node_modules/.bin/oxfmt --no-error-on-unmatched-pattern";
  git-hooks.hooks.oxfmt.files = lib.mkForce "\\.(ts|tsx|json|jsonc)$";

  git-hooks.hooks.oxlint.enable = true;
  git-hooks.hooks.oxlint.entry = lib.mkForce "node_modules/.bin/oxlint --deny-warnings";
  git-hooks.hooks.oxlint.files = lib.mkForce "\\.(ts|tsx)$";
}
