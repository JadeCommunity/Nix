{ config, lib, pkgs, ... }:
{
  options.nsh.package = lib.mkOption {
    type = lib.types.package;
    default = pkgs.callPackage ../../packages/nsh { };
    defaultText = lib.literalExpression "pkgs.callPackage ../../packages/nsh { }";
    description = ''
      The nsh command of Native Shell, added to the shell. A Git hook runs outside the shell, so it refers to this
      package instead of looking nsh up on PATH.
    '';
  };

  config.packages = [ config.nsh.package ];
}
