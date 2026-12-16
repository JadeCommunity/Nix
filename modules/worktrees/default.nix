{ lib, pkgs, ... }:
let
  source = ../../assets/worktrees;

  # bun.lock is JSON with trailing commas, which builtins.fromJSON rejects.
  lockfile = builtins.fromJSON (lib.concatMapStrings
    (part: if builtins.isList part then builtins.head part else part)
    (builtins.split ",([[:space:]]*[]}])" (builtins.readFile (source + "/bun.lock"))));

  # Pi installs dependencies only for npm and git packages, and this extension is a local directory in the Nix
  # store, so its node_modules is built here. Each runtime dependency is fetched at the version and hash that
  # bun.lock pins. Only packages without dependencies of their own can be installed this way.
  fetchDependency = name:
    let
      entry = lockfile.packages.${name};
      version = lib.removePrefix "${name}@" (builtins.elemAt entry 0);
      metadata = builtins.elemAt entry 2;
    in
    lib.throwIfNot ((metadata.dependencies or { }) == { })
      "${name} has dependencies of its own, which the worktrees extension cannot install"
      (pkgs.fetchurl {
        url = "https://registry.npmjs.org/${name}/-/${baseNameOf name}-${version}.tgz";
        hash = builtins.elemAt entry 3;
      });

  dependencies = builtins.attrNames (lib.importJSON (source + "/package.json")).dependencies;

  # Pi finds the entry point, src/index.ts, through the `pi.extensions` field of package.json.
  extension = pkgs.runCommand "pi-extension-worktrees" { } ''
    mkdir $out
    cp -r --no-preserve=mode ${lib.fileset.toSource {
      root = source;
      fileset = lib.fileset.unions [ (source + "/package.json") (source + "/src") ];
    }}/. $out
    ${lib.concatMapStrings (name: ''
      mkdir -p $out/node_modules/${name}
      tar -xzf ${fetchDependency name} -C $out/node_modules/${name} --strip-components=1
    '') dependencies}
  '';
in
{
  pi.extensions.worktrees = extension;
}
