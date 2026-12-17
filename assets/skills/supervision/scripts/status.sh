#!/usr/bin/env bash
# Prints what a supervisor needs to take over: the active handoff, the tasks in flight, the tasks that can
# start, the open pull requests, the worktrees, the panes and the free disk. It changes nothing.
set -uo pipefail

workspace="${1:-.}"
database="$workspace/Database"

if [ ! -f "$database/ontology.yaml" ]; then
	echo "usage: status.sh [<Jade workspace>], and $database is not the planning database" >&2
	exit 2
fi

query() {
	relate query "$1" --database "$database" --mode "${2:-table}" --max-rows 0 2>/dev/null
}

section() {
	printf '\n== %s ==\n' "$1"
}

section "Active handoff"
query 'MATCH (h:Handoff {status: "active"}) RETURN h.identifier AS handoff, h.supervisor AS supervisor, h.summary AS summary'
active="$(query 'MATCH (h:Handoff {status: "active"}) RETURN h.identifier AS identifier' csv | tail -n +2 | tr -d '"')"
for identifier in $active; do
	echo "Read it in full: $database/Handoff/$identifier.md"
done
if [ "$(printf '%s\n' "$active" | grep -c .)" != "1" ]; then
	echo "Expected exactly one active handoff."
fi

section "Tasks in flight"
query 'MATCH (t:Task {status: "doing"}) RETURN t.identifier AS task, t.summary AS summary, t.owner AS owner ORDER BY task'

section "Tasks that can start"
query 'MATCH (t:Task {status: "todo"}) WHERE NOT (t)-[:DEPENDS_ON]->(:Task {status: "todo"}) AND NOT (t)-[:DEPENDS_ON]->(:Task {status: "doing"}) RETURN t.identifier AS task, t.summary AS summary ORDER BY task'

section "Open refinements"
query 'MATCH (r:Refinement {status: "open"}) RETURN r.identifier AS refinement, r.summary AS summary ORDER BY refinement'

section "Open pull requests"
for repository in "$workspace"/*/; do
	[ -d "$repository/.git" ] || continue
	name="$(basename "$repository")"
	(cd "$repository" && gh pr list --json number,headRefName,title,mergeable --jq '.[] | "'"$name"' #\(.number) \(.headRefName) [\(.mergeable)] \(.title)"' 2>/dev/null)
done

section "Worktrees"
for worktree in "$workspace"/Worktrees/*/*/; do
	[ -e "$worktree/.git" ] || continue
	branch="$(git -C "$worktree" rev-parse --abbrev-ref HEAD 2>/dev/null)"
	changes="$(git -C "$worktree" status --porcelain 2>/dev/null | wc -l | tr -d ' ')"
	ahead="$(git -C "$worktree" rev-list --count origin/main..HEAD 2>/dev/null || echo "?")"
	echo "${worktree#"$workspace"/} on $branch: $changes uncommitted, $ahead commits ahead of origin/main"
done

section "Main checkouts"
for repository in "$workspace"/*/; do
	[ -d "$repository/.git" ] || continue
	echo "$(basename "$repository"): $(git -C "$repository" status -sb 2>/dev/null | head -n 1), $(git -C "$repository" status --porcelain 2>/dev/null | wc -l | tr -d ' ') uncommitted"
done

section "Panes"
if command -v rex >/dev/null 2>&1 && [ -n "${REX_BLOCK:-}" ]; then
	rex block ls --json 2>/dev/null | jq --raw-output '.. | objects | select(has("block_id")) | "\(.label)\t\(.block_id)"'
	echo "The states are in the rex tool: rex list."
else
	echo "Not inside Rex."
fi

section "Agents file"
if [ -f /tmp/jade-agents.tsv ]; then
	cut -f 2,4,6 /tmp/jade-agents.tsv
else
	echo "/tmp/jade-agents.tsv does not exist. Write it again from the tasks in flight."
fi

section "Disk"
df -h "$workspace" | tail -n 1 | awk '{print $4 " free"}'
