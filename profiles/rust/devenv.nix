{ pkgs, inputs, ... }:
let
  rustBin = inputs.rust-overlay.lib.mkRustBin { } pkgs;
in
{
  # A stable toolchain with a nightly rustfmt, which .rustfmt.toml needs for imports_granularity.
  languages.rust.enable = true;
  languages.rust.channel = "stable";
  languages.rust.toolchain.rustfmt = rustBin.selectLatestNightlyWith (toolchain: toolchain.rustfmt);

  git-hooks.hooks.clippy.enable = true;

  tasks."skills:rust-best-practices".exec = "bunx skills add https://github.com/apollographql/skills --skill rust-best-practices -a claude-code";
  tasks."skills:rust-best-practices".status = "test -d .claude/skills/rust-best-practices";
  tasks."skills:rust-best-practices".before = [ "devenv:enterShell" ];

  files.".rustfmt.toml".text = ''
    chain_width = 80
    hard_tabs = true
    imports_granularity = "Item"
    max_width = 120
    unstable_features = true
    use_small_heuristics = "Max"
  '';
}
