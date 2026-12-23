{ config, lib, ... }:
{
  # The skill of this repository, only in its checkouts: the Jade workspace imports this file too.
  pi.skills = lib.mkIf (config.devenv.root == toString ./.) {
    nix-development = ./skills/nix-development;
  };

  # The worktrees extension in assets/. toString keeps the path of the checkout, so the tasks run there also
  # when the Jade workspace imports this file.
  tasks."nix:worktrees-install".exec = "bun install --frozen-lockfile";
  tasks."nix:worktrees-install".cwd = toString ./assets/worktrees;

  tasks."nix:worktrees-check".exec = "bunx tsc --noEmit";
  tasks."nix:worktrees-check".cwd = toString ./assets/worktrees;
  tasks."nix:worktrees-check".after = [ "nix:worktrees-install" ];

  tasks."nix:worktrees-test".exec = "bun test";
  tasks."nix:worktrees-test".cwd = toString ./assets/worktrees;
  tasks."nix:worktrees-test".after = [ "nix:worktrees-install" ];

  tasks."skills:adopt-better-result".exec = "bunx skills add https://github.com/dmmulroy/better-result --skill adopt-better-result -a pi";
  tasks."skills:adopt-better-result".status = "test -d .agents/skills/adopt-better-result";
  tasks."skills:adopt-better-result".cwd = toString ./.;
  tasks."skills:adopt-better-result".before = [ "devenv:enterShell" ];
}
