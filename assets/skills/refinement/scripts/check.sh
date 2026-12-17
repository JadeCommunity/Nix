#!/usr/bin/env bash
# Checks the planning database after a change. It fails when a record points at an identifier that does not
# exist, when tasks depend on each other in a cycle, or when a record breaks the writing rules.
set -euo pipefail

if [ "$#" -ne 1 ]; then
	echo "usage: check.sh <database>" >&2
	exit 2
fi

database="$1"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
failures=0

query() {
	relate query "$1" --database "$database" --mode "${2:-table}" --max-rows 0
}

folders=()
for label in Milestone Epic Task Refinement Decision Asset Handoff; do
	if [ -d "$database/$label" ]; then
		folders+=("$database/$label")
	fi
done

grep --recursive --no-filename --only-matching --extended-regexp --include='*.md' '\b[METRDAH]-[0-9]{4}\b' "${folders[@]}" | sort --unique >"$work/mentioned"
query 'MATCH (n) RETURN n.identifier AS identifier' csv | tr -d '"' | sort --unique >"$work/existing"
dangling="$(comm -23 "$work/mentioned" "$work/existing" | tr '\n' ' ')"
if [ -n "$dangling" ]; then
	echo "Identifiers that point at no record: $dangling"
	failures=1
fi

cycles="$(query 'MATCH path = (t:Task)-[:DEPENDS_ON*1..40]->(t) RETURN count(path) AS cycles' csv | tail -n 1)"
if [ "$cycles" != "0" ]; then
	echo "Tasks depend on each other in a cycle:"
	query 'MATCH path = (t:Task)-[:DEPENDS_ON*1..40]->(t) RETURN DISTINCT t.identifier AS task ORDER BY task'
	failures=1
fi

styled="$(grep --recursive --files-with-matches --extended-regexp --include='*.md' --exclude='index.md' '—|–|\*\*' "${folders[@]}" | tr '\n' ' ' || true)"
if [ -n "$styled" ]; then
	echo "Records with dashes as punctuation or bold text: $styled"
	failures=1
fi

echo "Open refinements:"
query 'MATCH (r:Refinement {status: "open"}) OPTIONAL MATCH (r)-[:REFINES]->(t) RETURN r.identifier AS refinement, r.summary AS summary, collect(t.identifier) AS refines ORDER BY refinement'

echo "Decisions with open points:"
query 'MATCH (d:Decision) WHERE d.body CONTAINS "## Open" RETURN collect(d.identifier) AS decisions'

echo "Tasks that can start:"
query 'MATCH (t:Task {status: "todo"}) WHERE NOT (t)-[:DEPENDS_ON]->(:Task {status: "todo"}) AND NOT (t)-[:DEPENDS_ON]->(:Task {status: "doing"}) RETURN t.identifier AS task, t.summary AS summary ORDER BY task'

exit "$failures"
