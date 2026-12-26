# shellcheck shell=bash
#
# with-environment <command> [<argument>...]
#
# Runs a command with the variables of the devenv shell of the checkout that it is in, also when only .devenv/profile/bin
# is on PATH. Cargo keeps the variables that a build script read, such as CC, and builds the crate again when one
# differs. A build with only the PATH and the next one in a devenv task built 31 crates of Application again each time,
# for 18 to 33 s (T-0214).

checkout="$PWD"
while [ -n "$checkout" ] && [ ! -e "$checkout/.devenv/gc/shell" ]; do
	checkout="${checkout%/*}"
done

if [ -z "$checkout" ] || [ -n "${DEVENV_ROOT:-}" ]; then
	exec "$@"
fi

# What the program that calls has set stays as it is. The variables that take several lines are those of the build of the
# shell itself, and the ones left out are of the process that wrote the file.
while IFS= read -r declaration; do
	assignment="${declaration#declare -x }"
	name="${assignment%%=*}"

	case "$name" in
		PATH) eval "shell_path=${assignment#*=}" ;;
		HOME | NIX_BUILD_TOP | NIX_ENFORCE_PURITY | NIX_LOG_FD | OLDPWD | PWD | SHELL | SHLVL | TEMP | TEMPDIR | TERM | TMP | TMPDIR | TZ | *SSL_CERT_FILE) ;;
		*) [ -n "${!name+set}" ] || eval "export $assignment" ;;
	esac
done < <(grep -E '^declare -x [A-Za-z_][A-Za-z0-9_]*="[^"]*"$' "$checkout/.devenv/gc/shell")

# Cargo puts its own folder first when PATH lacks it, and then `cargo clippy` is the one of rustup and not that of the
# project. The shell has the folder last.
export PATH="${shell_path:+$shell_path:}$PATH:${CARGO_HOME:-$HOME/.cargo}/bin"
exec "$@"
