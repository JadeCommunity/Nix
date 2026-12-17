#!/usr/bin/env bash
# Applies a set of change files to the planning database. The change runs on a copy first, and on the real
# database only when the copy ends with every record, link and edit in place.
set -euo pipefail

if [ "$#" -ne 2 ]; then
	echo "usage: apply.sh <database> <folder with change files>" >&2
	exit 2
fi

database="$1"
changes="$2"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

for name in refinements decisions tasks edits; do
	if [ -f "$changes/$name.json" ]; then
		cp "$changes/$name.json" "$work/$name.json"
	else
		echo "[]" >"$work/$name.json"
	fi
done

parameters=(
	--fetch-params "refinements=$work/refinements.json"
	--fetch-params "decisions=$work/decisions.json"
	--fetch-params "tasks=$work/tasks.json"
	--fetch-params "edits=$work/edits.json"
	--fetch-params "today=$work/today.json"
)
date +'"%Y-%m-%d"' >"$work/today.json"

# shellcheck disable=SC2016 # The dollar signs are Cypher parameters, not shell variables.
statement='
UNWIND $refinements AS item
CREATE (r:Refinement {identifier: item.identifier, summary: item.summary, status: "open", body: item.body})
WITH r, item UNWIND item.refines AS target
MATCH (t {identifier: target}) CREATE (r)-[:REFINES]->(t);

UNWIND $decisions AS item
CREATE (d:Decision {identifier: item.identifier, summary: item.summary, status: "accepted", body: item.body})
WITH d, item UNWIND item.resolves AS target
MATCH (r:Refinement {identifier: target}) CREATE (d)-[:RESOLVES]->(r)
SET r.status = "resolved", r.body = rtrim(r.body) + "\n\nOutcome: resolved by " + item.identifier + " on " + $today + ".";

UNWIND $tasks AS item
CREATE (t:Task {identifier: item.identifier, summary: item.summary, status: "todo", body: item.body})
WITH t, item MATCH (e:Epic {identifier: item.epic}) CREATE (t)-[:PART_OF]->(e)
WITH t, item UNWIND item.depends_on AS target
MATCH (o:Task {identifier: target}) CREATE (t)-[:DEPENDS_ON]->(o);

UNWIND $edits AS edit
MATCH (n {identifier: edit.identifier}) WHERE n.body CONTAINS edit.old
SET n.body = replace(n.body, edit.old, edit.new)
'

# shellcheck disable=SC2016
expected_query='
RETURN size($refinements) + size($decisions) + size($tasks) AS records,
  reduce(total = 0, item IN $refinements | total + size(item.refines))
  + reduce(total = 0, item IN $decisions | total + size(item.resolves))
  + reduce(total = 0, item IN $tasks | total + 1 + size(item.depends_on)) AS links,
  size($edits) AS edits
'

# shellcheck disable=SC2016
found_query='
UNWIND $refinements + $decisions + $tasks + [null] AS item
OPTIONAL MATCH (n {identifier: item.identifier, summary: item.summary})
WITH count(DISTINCT n) AS records
UNWIND $refinements + $decisions + $tasks + [null] AS item
OPTIONAL MATCH (n {identifier: item.identifier})-[link:REFINES|RESOLVES|PART_OF|DEPENDS_ON]->()
WITH records, count(DISTINCT link) AS links
UNWIND $edits + [null] AS edit
OPTIONAL MATCH (n {identifier: edit.identifier}) WHERE n.body CONTAINS edit.new
RETURN records, links, count(n) AS edits
'

# shellcheck disable=SC2016
unmatched_query='
UNWIND $edits AS edit
OPTIONAL MATCH (n {identifier: edit.identifier}) WHERE n.body CONTAINS edit.old
WITH edit, n WHERE n IS NULL
RETURN edit.identifier AS record, left(edit.old, 60) AS text_not_found
'

run() {
	if ! relate query "$statement" --database "$1" "${parameters[@]}" >/dev/null 2>"$work/errors"; then
		cat "$work/errors" >&2
		exit 1
	fi
}

count() {
	relate query "$2" --database "$1" "${parameters[@]}" --mode jsonl 2>/dev/null | tail -n 1
}

copy="$work/database"
rsync -a --exclude .git --exclude .devenv --exclude .agents --exclude .pi "$database"/ "$copy"/

unmatched="$(relate query "$unmatched_query" --database "$copy" "${parameters[@]}" --mode jsonl 2>/dev/null)"
if [ -n "$unmatched" ]; then
	echo "These edits match no text. Nothing was written." >&2
	echo "$unmatched" >&2
	exit 1
fi

expected="$(count "$copy" "$expected_query")"
run "$copy"
found="$(count "$copy" "$found_query")"

if [ "$expected" != "$found" ]; then
	echo "The copy did not end as expected. Nothing was written to $database." >&2
	echo "expected: $expected" >&2
	echo "found:    $found" >&2
	exit 1
fi

run "$database"
echo "applied: $(count "$database" "$found_query")"
