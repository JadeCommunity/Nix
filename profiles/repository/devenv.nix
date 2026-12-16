{ pkgs, ... }:
let
  worktreeCreate = pkgs.writeShellApplication {
    name = "worktree-create";
    runtimeInputs = with pkgs; [ jq git ];
    text = builtins.readFile ../../scripts/worktree-create.sh;
  };

  worktreeRemove = pkgs.writeShellApplication {
    name = "worktree-remove";
    runtimeInputs = with pkgs; [ jq git ];
    text = builtins.readFile ../../scripts/worktree-remove.sh;
  };
in
{
  languages.javascript.enable = true;
  languages.javascript.bun.enable = true;

  claude.code.enable = true;
  claude.code.mcpServers.devenv.type = "stdio";
  claude.code.mcpServers.devenv.command = "devenv";
  claude.code.mcpServers.devenv.args = [ "mcp" ];

  claude.code.hooks.worktree-create.enable = true;
  claude.code.hooks.worktree-create.name = "worktree-create";
  claude.code.hooks.worktree-create.hookType = "WorktreeCreate";
  claude.code.hooks.worktree-create.command = "${worktreeCreate}/bin/worktree-create";

  claude.code.hooks.worktree-remove.enable = true;
  claude.code.hooks.worktree-remove.name = "worktree-remove";
  claude.code.hooks.worktree-remove.hookType = "WorktreeRemove";
  claude.code.hooks.worktree-remove.command = "${worktreeRemove}/bin/worktree-remove";

  # prek refuses to install hooks while core.hooksPath is set outside the repository scope, for
  # example in the global Git configuration. The relative path resolves inside each worktree.
  tasks."git:hooks-path".exec = "git config --local core.hooksPath .devenv/hooks";
  tasks."git:hooks-path".status = ''test "$(git config --local core.hooksPath)" = .devenv/hooks'';
  tasks."git:hooks-path".before = [ "devenv:git-hooks:install" ];

  git-hooks.hooks.shellcheck.enable = true;

  # Skills are fetched from their source when a shell starts, and only when they are missing.
  tasks."skills:humanizer".exec = "bunx skills add https://github.com/blader/humanizer -a claude-code";
  tasks."skills:humanizer".status = "test -d .claude/skills/humanizer";
  tasks."skills:humanizer".before = [ "devenv:enterShell" ];

  files.".editorconfig".text = ''
    [*]
    indent_size = unset
    indent_style = tab
    tab_width = 2
    insert_final_newline = true

    [*.{yml,yaml}]
    indent_size = 2
    indent_style = space
  '';
}
