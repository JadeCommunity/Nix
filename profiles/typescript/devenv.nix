{ config, lib, pkgs, ... }:
let
  # Git runs the hooks with its own PATH, which may hold no Node outside the shell. oxfmt, oxlint and the tsgolint of
  # oxlint-tsgolint start through `#!/usr/bin/env node`, and oxlint runs its JavaScript plugins in that Node, so the
  # hooks put the shell's Node first on PATH.
  withNode = name: pkgs.writeShellScript "${name}-with-node" ''
    export PATH="${config.languages.javascript.package}/bin:$PATH"
    exec node_modules/.bin/${name} "$@"
  '';
in
{
  # TypeScript, oxlint, oxlint-tsgolint and oxfmt come from the package.json of the repository, so its bun.lock pins them
  # and an editor finds the same ones. The install is quick when nothing changed, and the hooks need it before the first
  # commit in a worktree.
  tasks."javascript:install".exec = "bun install --frozen-lockfile";
  tasks."javascript:install".before = [ "devenv:enterShell" ];

  # The formatter writes the files, and the hook fails when it changed one, as the hook of rustfmt does. A file that
  # .oxfmtrc.json ignores is not an error.
  git-hooks.hooks.oxfmt.enable = true;
  git-hooks.hooks.oxfmt.package = lib.mkForce null;
  git-hooks.hooks.oxfmt.entry = lib.mkForce "${withNode "oxfmt"} --no-error-on-unmatched-pattern";
  git-hooks.hooks.oxfmt.files = lib.mkForce "\\.(js|jsx|mjs|cjs|ts|tsx|mts|cts|json|jsonc|md|yml|yaml|css)$";
  git-hooks.hooks.oxfmt.types_or = lib.mkForce [ ];

  # Type-aware rules are enabled in the repository's .oxlintrc.json (`options.typeAware`), and need oxlint-tsgolint in
  # its package.json.
  git-hooks.hooks.oxlint.enable = true;
  git-hooks.hooks.oxlint.package = lib.mkForce null;
  git-hooks.hooks.oxlint.settings.binPath = "${withNode "oxlint"}";
  git-hooks.hooks.oxlint.settings.denyWarnings = true;
  git-hooks.hooks.oxlint.files = lib.mkForce "\\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$";
  git-hooks.hooks.oxlint.types_or = lib.mkForce [ ];
}
