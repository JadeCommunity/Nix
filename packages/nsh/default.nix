{ stdenvNoCC, fetchurl }:
let
  # The nsh command of Native Shell, from the archives of its release. Each archive holds the CLI and the runtime of its
  # own platform. nixpkgs has another program with this name. The nsh crates that ext/ of the Application
  # will hold keep the same version.
  version = "0.11.0";
  archives = {
    aarch64-darwin.name = "nsh-macos-arm64";
    aarch64-darwin.hash = "sha256:0a226c02f5fed9f2259394f8aabd0ffb5bbdbdf226711ea4be429639ca91761c";
    x86_64-darwin.name = "nsh-macos-x86_64";
    x86_64-darwin.hash = "sha256:dea350654299c81bfbaf2bfbad4a9bbc870e565da49b327f8e489cd38c0370b2";
    aarch64-linux.name = "nsh-linux-arm64";
    aarch64-linux.hash = "sha256:c2b75bdb91ee7eb65af74b26f2a74f7e446e73c6675ef7db9666caea1b7040de";
    x86_64-linux.name = "nsh-linux-x86_64";
    x86_64-linux.hash = "sha256:518c8536ce9c4bbcf47b5827af70404027a2bb7d287c05f1537d0dbbdd4dc287";
  };
  archive = archives.${stdenvNoCC.hostPlatform.system};
in
stdenvNoCC.mkDerivation {
  pname = "nsh";
  inherit version;

  src = fetchurl {
    url = "https://github.com/longbridge/nsh/releases/download/v${version}/${archive.name}.tar.gz";
    hash = archive.hash;
  };

  # The runtimes are signed ad hoc, and changing them breaks the signature.
  dontFixup = true;
  installPhase = ''
    mkdir -p $out
    cp -R . $out/
  '';

  meta = {
    description = "Command line and runtimes of Native Shell";
    homepage = "https://nsh.dev";
    mainProgram = "nsh";
    platforms = builtins.attrNames archives;
  };
}
