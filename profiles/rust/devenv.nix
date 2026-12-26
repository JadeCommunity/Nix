{ config, pkgs, inputs, ... }:
let
  rustBin = inputs.rust-overlay.lib.mkRustBin { } pkgs;
  withEnvironment = pkgs.lib.getExe (pkgs.callPackage ../../packages/with-environment { });
  withPlace = pkgs.lib.getExe (pkgs.callPackage ../../packages/with-place { });
  # Every build goes through cargo gc, so it is where one gets the environment of its checkout and waits for a place.
  # `cargo gc run` can start a program that stays open, so it takes no place.
  cargoGarbageCollector = pkgs.writeShellScriptBin "cargo-gc" ''
    waits=
    case "''${2:-}" in
      build | check | clippy | doc | nextest | test) waits=${withPlace} ;;
    esac

    exec ${withEnvironment} $waits ${pkgs.lib.getExe (pkgs.callPackage ../../packages/cargo-gc { })} "$@"
  '';
  # prek runs the entry without a shell, so the script sets PATH itself.
  clippyThroughCargoGarbageCollector = pkgs.writeShellScript "clippy-through-cargo-gc" ''
    export PATH="${cargoGarbageCollector}/bin:$PATH"
    exec cargo gc clippy -- -D warnings
  '';
  # On macOS, Apple's linker (ld-prime, from Xcode) links a test binary of Host about twice as fast as the ld64 of
  # nixpkgs, which takes 1.8 s off an edit-and-test step of jade-desktop (T-0086). Without Xcode, and in CI, the build
  # keeps the default linker.
  appleLinker = "/Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/ld";
  linkerWithApple = pkgs.writeShellScript "cc-with-apple-linker" ''
    if [ -z "''${CI:-}" ] && [ -x ${appleLinker} ]; then exec cc --ld-path=${appleLinker} "$@"; fi
    exec cc "$@"
  '';
  # kache keeps the dependencies (registry and git crates, such as Rune and wasmtime) that any worktree compiled in one
  # store for the user, with keys that leave out the worktree's path, so a new worktree restores them. The workspace's
  # own crates go straight to rustc and build incrementally, as without a wrapper (T-0086). The store stays under
  # 30 GiB. CI keeps sccache, which stores in the GitHub Actions cache.
  rustcWrapper = pkgs.writeShellScript "rustc-wrapper" ''
    if [ -n "''${CI:-}" ]; then exec ${pkgs.sccache}/bin/sccache "$@"; fi
    case "''${CARGO_MANIFEST_DIR:-}" in
      "''${CARGO_HOME:-$HOME/.cargo}"/*) KACHE_MAX_SIZE="''${KACHE_MAX_SIZE:-30GiB}" exec ${pkgs.kache}/bin/kache "$@" ;;
    esac
    exec "$@"
  '';
in
{
  # A stable toolchain with a nightly rustfmt, which .rustfmt.toml needs for imports_granularity.
  languages.rust.enable = true;
  packages = [ cargoGarbageCollector ];
  languages.rust.channel = "stable";
  languages.rust.toolchain.rustfmt = rustBin.selectLatestNightlyWith (toolchain: toolchain.rustfmt);

  # The hooks use the same toolchain as the shell, so they format and lint like `cargo fmt` and `cargo clippy`.
  git-hooks.hooks.rustfmt.enable = true;
  git-hooks.hooks.rustfmt.packageOverrides.cargo = config.languages.rust.toolchain.cargo;
  git-hooks.hooks.rustfmt.packageOverrides.rustfmt = config.languages.rust.toolchain.rustfmt;
  git-hooks.hooks.clippy.enable = true;
  # Clippy needs the combined toolchain: its driver finds the standard library through its own sysroot.
  git-hooks.hooks.clippy.packageOverrides.cargo = config.languages.rust.toolchainPackage;
  git-hooks.hooks.clippy.packageOverrides.clippy = config.languages.rust.toolchainPackage;
  git-hooks.hooks.clippy.settings.denyWarnings = true;
  # Clippy runs through cargo gc, so the build directory stays bounded (see .cargo/config.toml).
  git-hooks.hooks.clippy.entry = "${clippyThroughCargoGarbageCollector}";

  pi.skills.jade-rust = ../../assets/skills/jade-rust;

  tasks."skills:rust-best-practices".exec = "bunx skills add https://github.com/apollographql/skills --skill rust-best-practices -a pi";
  # Never in CI, as the skill of profiles/repository.
  tasks."skills:rust-best-practices".status = ''test -n "''${CI:-}" || test -d .agents/skills/rust-best-practices'';
  tasks."skills:rust-best-practices".before = [ "devenv:enterShell" ];

  # cargo gc keeps sixteen generations of artefacts and trims the oldest ones past 20G per profile directory. With four,
  # an agent's cycle (its own tests, then format, lint, test and headless) outran them: each check evicted what the next
  # one needed, and a commit cycle in Host rebuilt 295 units and took 224 s instead of 121 s (T-0086).
  # The rustc wrapper above sends dependencies to kache, locally, and everything to sccache in CI.
  # On macOS, rustc asks LLVM for asynchronous unwind tables by default. They also describe each epilogue, which the
  # compact unwind format cannot express, so nearly every function got a DWARF entry as well, and the debug build of
  # Host's jade-playground had a 17 MB __eh_frame, past the 16 MB that ld-prime can index (T-0089). Without forced
  # tables, functions keep the synchronous unwind information that a Rust panic needs, and __eh_frame falls to 1.9 MB.
  # The flag sits here rather than in the wrapper so that Cargo rebuilds what was compiled without it. CI sets an empty
  # RUSTFLAGS, which replaces these flags, so its macOS builds keep the default tables.
  files.".cargo/config.toml".text = ''
    [build]
    rustc-wrapper = "${rustcWrapper}"

    [gc]
    keep = 16
    max-size = "20G"
  '' + pkgs.lib.optionalString pkgs.stdenv.hostPlatform.isDarwin ''

    [target.aarch64-apple-darwin]
    linker = "${linkerWithApple}"
    rustflags = ["-C", "force-unwind-tables=no"]
  '';

  files.".rustfmt.toml".text = ''
    chain_width = 80
    hard_tabs = true
    imports_granularity = "Item"
    max_width = 120
    unstable_features = true
    use_small_heuristics = "Max"
  '';
}
