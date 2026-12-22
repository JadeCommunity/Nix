{ lib, ... }:
let
  # The free skills of Interfaces (https://interfaces.dev/skills, MIT). build-design is left out because it works from
  # Figma files, and the two design system skills because they need a subscription (D-0113).
  skills = [
    "afk"
    "better-accessibility"
    "better-colors"
    "better-interface"
    "better-layout"
    "better-motion"
    "better-typography"
    "better-ui"
    "better-writing"
    "break"
    "explain-interface"
    "interface-review"
    "state-machine"
    "upskill"
    "variant"
    "viewport-audit"
  ];
in
{
  # Like the skills of the repository profile, they are fetched when a shell starts, only when one is missing and never
  # in CI (T-0090), and skills-lock.json pins them.
  tasks."skills:interfaces".exec = "bunx skills add https://github.com/jakubkrehel/skills --skill ${lib.concatStringsSep " " skills} -a pi --yes";
  tasks."skills:interfaces".status = ''test -n "''${CI:-}" || { ${lib.concatMapStringsSep " && " (skill: "test -d .agents/skills/${skill}") skills}; }'';
  tasks."skills:interfaces".before = [ "devenv:enterShell" ];
}
