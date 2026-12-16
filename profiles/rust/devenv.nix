{ ... }: {
  imports = [ ../repository/devenv.nix ];

  tasks."skills:rust-best-practices" = {
    exec = "bunx skills add https://github.com/apollographql/rust-best-practices -a claude-code";
    status = "test -d .claude/skills/rust-code-review";
    before = [ "devenv:enterShell" ];
  };

  files.".rustfmt.toml".text = ''
    chain_width = 80
    hard_tabs = true
    imports_granularity = "Item"
    max_width = 120
    unstable_features = true
    use_small_heuristics = "Max"
  '';
}
