{ config, lib, pkgs, ... }:
let
  nsh = lib.getExe (pkgs.callPackage ../../packages/nsh { });
  withEnvironment = lib.getExe (pkgs.callPackage ../../packages/with-environment { });
  withPlace = lib.getExe (pkgs.callPackage ../../packages/with-place { });

  # What builds or tests waits for a place. `run` and `dev` stay open, and so can a test in a window, so they take none.
  nshOfProject = pkgs.writeShellScriptBin "nsh" ''
    waits=
    case "''${1:-}" in
      build | check | package | test) waits=${withPlace} ;;
    esac
    case " $* " in
      *" --target"* | *" --attach"*) waits= ;;
    esac

    exec ${withEnvironment} $waits ${nsh} "$@"
  '';
in
{
  options.nsh.package = lib.mkOption {
    type = lib.types.package;
    default = nshOfProject;
    defaultText = lib.literalMD "the package in `packages/nsh`, which runs in the environment of the checkout and waits for a place";
    description = ''
      The nsh command of Native Shell, added to the shell. A Git hook runs outside the shell, so it refers to this
      package instead of looking nsh up on PATH.
    '';
  };

  config.packages = [ config.nsh.package ];
}
