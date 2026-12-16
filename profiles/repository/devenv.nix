{ pkgs, ... }:
let
  worktreeCreate = pkgs.writeShellApplication {
    name = "worktree-create";
    runtimeInputs = [ pkgs.jq pkgs.git ];
    text = builtins.readFile ../../scripts/worktree-create.sh;
  };

  worktreeRemove = pkgs.writeShellApplication {
    name = "worktree-remove";
    runtimeInputs = [ pkgs.jq pkgs.git ];
    text = builtins.readFile ../../scripts/worktree-remove.sh;
  };
in
{
  packages = [ pkgs.bun ];

  claude.code.enable = true;
  claude.code.mcpServers.devenv = {
    type = "stdio";
    command = "devenv";
    args = [ "mcp" ];
  };
  claude.code.hooks.worktree-create = {
    enable = true;
    name = "worktree-create";
    hookType = "WorktreeCreate";
    command = "${worktreeCreate}/bin/worktree-create";
  };
  claude.code.hooks.worktree-remove = {
    enable = true;
    name = "worktree-remove";
    hookType = "WorktreeRemove";
    command = "${worktreeRemove}/bin/worktree-remove";
  };

  # Skills are fetched from their source when a shell starts, and only when they are missing.
  tasks."skills:humanizer" = {
    exec = "bunx skills add https://github.com/blader/humanizer -a claude-code";
    status = "test -d .claude/skills/humanizer";
    before = [ "devenv:enterShell" ];
  };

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
