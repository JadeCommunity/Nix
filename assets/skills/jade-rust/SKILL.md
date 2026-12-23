---
name: jade-rust
description: Rust rules of the Jade repositories, with cargo gc, the shared lints and the ban on unsafe. Load before writing, changing or reviewing Rust code or a Cargo.toml.
---

# Rust in Jade

- Run Cargo through cargo gc: `cargo gc build`, `cargo gc test`, `cargo gc clippy`, and so on. It removes the build artefacts that no recent build used, and `.cargo/config.toml` caps each profile directory at 20G. Do not run `cargo clean` to free space.
- Load the rust-best-practices skill before writing or reviewing Rust.
- Use idiomatic Rust: `Result` and the `?` operator for errors, `thiserror` for library error types, iterators instead of index loops, and explicit lifetimes only where elision does not apply.
- The toolchain is stable, with a nightly rustfmt for the unstable options in `.rustfmt.toml`, such as `imports_granularity`. Format with `cargo fmt`. rustfmt and clippy run as Git hooks.
- Group code into folders whose names say what they contain, with one concern per module. For example, `configuration/mod.rs` re-exports the module's public items, `configuration/error.rs` defines its errors and `configuration/database.rs` holds the database configuration.

## Lints

- The root `Cargo.toml` of every workspace configures the lints exactly like this (D-0014):

  ```toml
  [workspace.lints.clippy]
  needless_return = "allow"

  nursery = { level = "warn", priority = -1 }
  pedantic = { level = "warn", priority = -1 }

  [workspace.lints.rust]
  unsafe_code = "forbid"
  ```

- Every member crate opts in with `[lints] workspace = true` in its own `Cargo.toml`. Without it the workspace lints do not apply, and Cargo warns `missing [lints] to inherit [workspace.lints]`. Check for that warning and fix it.
- A crate that is a WebAssembly component is the one exception, because wit-bindgen generates `unsafe` code: it has its own `[lints]` table with the same clippy lints and `unsafe_code = "deny"`, and a narrow, commented `allow` on the generated bindings only (D-0014).
- Do not write `unsafe` code. Ask before adding a dependency or a change that needs it.
- Fix `pedantic` and `nursery` warnings instead of allowing them. The clippy hook denies warnings, so these lints block commits. If one must be allowed, put a narrow `#[allow(clippy::...)]` on the item, with a comment that says why. Do not allow a lint for a whole crate without asking.
