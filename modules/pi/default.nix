{ config, lib, pkgs, ... }:
let
  configuration = config.pi;
  jsonFormat = pkgs.formats.json { };
in
{
  options.pi = {
    enable = lib.mkEnableOption "the project configuration of the Pi coding agent";

    mcpServers = lib.mkOption {
      type = lib.types.attrsOf jsonFormat.type;
      default = { };
      description = ''
        MCP servers written to `.pi/mcp.json`, in the `mcpServers` format Pi reads.
        Pi reads the file only after the project is trusted.
      '';
      example = lib.literalExpression ''
        {
          devenv.command = "devenv";
          devenv.args = [ "mcp" ];
        }
      '';
    };

    extensions = lib.mkOption {
      type = lib.types.attrsOf lib.types.path;
      default = { };
      description = ''
        Extensions linked to `.pi/extensions/<name>`. A value is a directory with an `index.ts`, which can hold
        its own `node_modules`, or a single TypeScript file, whose name then needs the `.ts` suffix.
        Pi loads them only after the project is trusted.
      '';
    };
  };

  config = lib.mkIf configuration.enable {
    files = lib.mkMerge [
      (lib.mkIf (configuration.mcpServers != { }) {
        ".pi/mcp.json".json.mcpServers = configuration.mcpServers;
      })

      (lib.mapAttrs'
        (name: source: lib.nameValuePair ".pi/extensions/${name}" { inherit source; })
        configuration.extensions)
    ];
  };
}
