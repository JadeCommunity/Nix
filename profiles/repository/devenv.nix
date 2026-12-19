{ ... }:
{
  imports = [
    ../../modules/pi
    ../../modules/worktrees
  ];

  languages.javascript.enable = true;
  languages.javascript.bun.enable = true;

  pi.enable = true;
  pi.mcpServers.devenv.command = "devenv";
  pi.mcpServers.devenv.args = [ "mcp" ];

  # prek refuses to install hooks while core.hooksPath is set outside the repository scope, for
  # example in the global Git configuration. The relative path resolves inside each worktree.
  tasks."git:hooks-path".exec = "git config --local core.hooksPath .devenv/hooks";
  tasks."git:hooks-path".status = ''test "$(git config --local core.hooksPath)" = .devenv/hooks'';
  tasks."git:hooks-path".before = [ "devenv:git-hooks:install" ];

  git-hooks.hooks.shellcheck.enable = true;

  # Skills are fetched from their source when a shell starts, and only when they are missing. CI needs no skill, and a
  # fetch there can hang until devenv's timeout of 300 s (T-0090), so the status check counts a skill as present in CI.
  tasks."skills:humanizer".exec = "bunx skills add https://github.com/blader/humanizer -a pi";
  tasks."skills:humanizer".status = ''test -n "''${CI:-}" || test -d .agents/skills/humanizer'';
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
