# shellcheck shell=bash
#
# with-place <command> [<argument>...]
#
# Runs a build or a test once one of the places of this machine is free, and behind the programs of the person. The
# agents of several worktrees share the machine. With eight builds of Host at once, each was done after 141 s on average,
# and with four places after 111 s (T-0214).
#
# In CI, with JADE_QUEUE=off and inside a command that has a place, the command runs at once.

if [ -n "${CI:-}" ] || [ "${JADE_QUEUE:-}" = off ] || [ -n "${JADE_QUEUE_PLACE:-}" ]; then
	exec "$@"
fi

places=4
folder="${XDG_CACHE_HOME:-$HOME/.cache}/jade-queue"
mkdir -p "$folder"

# A place is a lock on a file, which the system gives back when this script ends, whatever ended it.
take_place() {
	local place

	for ((place = 1; place <= places; place++)); do
		exec {lock}<> "$folder/$place"

		if flock --nonblock "$lock"; then
			export JADE_QUEUE_PLACE="$place"
			description="$PWD: ${1##*/} ${*:2}"
			printf '%s\n' "${description:0:200}" > "$folder/$place"
			return
		fi

		exec {lock}>&-
	done

	return 1
}

if ! take_place "$@"; then
	{
		echo "Every place is taken, so this waits. JADE_QUEUE=off runs a command at once. The places have:"
		sed 's/^/  /' "$folder"/[0-9]
	} >&2

	SECONDS=0
	until take_place "$@"; do sleep 0.5; done
	echo "Waited $SECONDS s for a place." >&2
fi

# The command does not get the lock, because a program that it leaves behind would keep the place.
nice -n 15 "$@" {lock}>&-
