{ stdenvNoCC, fetchurl }:
let
  # The nsh command of Native Shell, from the archives of its release. Each archive holds the CLI and the runtime of its
  # own platform. nixpkgs has another program with this name. The nsh crates that ext/ of the Application
  # will hold keep the same version.
  version = "0.10.1";
  archives = {
    aarch64-darwin.name = "nsh-macos-arm64";
    aarch64-darwin.hash = "sha256:cc5d47a2b914517ccf87d1077562daf8c4f1849ae2bd5a885290642f1aa50678";
    x86_64-darwin.name = "nsh-macos-x86_64";
    x86_64-darwin.hash = "sha256:c30785be36c32b79ab788fd0aa60a2b316a4bb188a43daf3311490b36f7835e3";
    aarch64-linux.name = "nsh-linux-arm64";
    aarch64-linux.hash = "sha256:5930aa77a4ad1d809f06dabf4dafd65f474e6ac0e751d51923c14e68a4e3acbf";
    x86_64-linux.name = "nsh-linux-x86_64";
    x86_64-linux.hash = "sha256:2db39dbf996459f477d34d7ab95e730ec4af1902965fd0b6cb9ea34bc1a18ed6";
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
