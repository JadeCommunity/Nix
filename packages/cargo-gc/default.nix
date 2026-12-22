{ lib, rustPlatform, fetchFromGitHub }:
rustPlatform.buildRustPackage (finalAttrs: {
  pname = "cargo-gc";
  version = "0.2.0";

  src = fetchFromGitHub {
    owner = "leostera";
    repo = "cargo-gc";
    tag = "v0.2";
    hash = "sha256-4aojN1tzzj4bRm+SgMIw5BtJ32PDSbdpJbNMFCzeSQQ=";
  };

  cargoHash = "sha256-OTm+31X5nPWkskcJYh1CzZrHhpZR+X+XwyALM1cxD6I=";

  # The tests need a Cargo project and a network.
  doCheck = false;

  meta = {
    description = "Cargo subcommand that bounds the size of the target directory";
    homepage = "https://github.com/leostera/cargo-gc";
    license = lib.licenses.mit;
    mainProgram = "cargo-gc";
  };
})
