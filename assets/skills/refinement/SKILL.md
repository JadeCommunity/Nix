---
name: refinement
description: Refine the Jade planning database. Finds gaps in what was decided and planned, registers them as refinements, resolves each one with the owner through rounds of structured questions, and records the decisions, tasks and links that follow. Use when asked to refine, to review the planning or the architecture, to look for gaps, to break work into tasks, to detail tasks, or to resolve open points and open refinements.
---

# Refinement

The planning database is the `Database` repository of the Jade workspace, a Relate vault in markdown mode. It holds milestones, epics, tasks, refinements and decisions. A refinement is an open question. A decision answers it. Tasks carry the work.

Run everything from the Jade workspace. Load the relate skill for queries and the humanizer skill before writing any record. Records are written in English, whatever language the conversation is in.

Read `references/records.md` before writing a record. It has the shape of each record type and the task template.

## The loop

1. Read the whole database first.
2. Find gaps and compare with how other tools solve the same problem.
3. Report the gaps and ask before registering them.
4. Register each gap as a refinement.
5. Resolve the refinements in rounds of questions, the blockers of the next milestone first.
6. Record every answer at once: the decision, the records it changes, the tasks it creates.
7. Check the database and report.

Do not skip from 2 to 6. The person decides. You find, research, propose and record.

## 1. Read

Read the ontology (`ontology.yaml`), then every record. The database is small enough to read in full, and a gap is usually a contradiction between two records that are far apart.

```
relate query --database ./Database "MATCH (n) RETURN labels(n)[0] AS label, count(*) AS records ORDER BY label"
relate query --database ./Database "MATCH (r:Refinement {status: 'open'}) OPTIONAL MATCH (r)-[:REFINES]->(t) RETURN r.identifier, r.summary, collect(t.identifier)"
```

Also look at the repositories. A status line such as "Nothing is built yet" or "Not committed yet" goes stale, and `git log` tells you.

## 2. Find gaps

Look for these, in this order of weight:

- Two accepted decisions that contradict each other.
- A decision that a fact contradicts. Check the fact: read the specification, the guideline or the documentation it rests on.
- A rule that nothing enforces.
- Work that a milestone needs and no task covers: tests, CI, packaging, lifecycle, migration, failure paths.
- A task whose done-when cannot be checked, or that depends on a task that depends on it.
- A choice made in passing that deserves its own decision.

Then research how comparable tools solve the same problem, with the Ketch tools. Prefer their architecture and security documents to their marketing pages. For every claim you bring back, keep the URL and the date you read it. Say what you inferred and what you verified, and name what you did not check.

## 3. Report first

Give the person the gaps before you touch the database: what contradicts a decision, what the next milestone is missing, what can wait. Lead with the ones that would change a decision. Ask whether to register them.

## 4. Register refinements

One question per refinement. Link it with REFINES to the task, epic or milestone it holds back. A refinement with no link is allowed when it concerns the workflow or a time after the planned milestones.

## 5. Resolve in rounds

Order the open refinements by what they block. The refinements that the tasks of the next milestone depend on come first, and among them the ones that other refinements depend on.

For each round, use the question tool:

- At most four questions, each about one decision. Put the refinement's identifier in the header.
- Two to four real options for each, with the cost of each one in its description. Put your recommendation first and mark it.
- Before the round, find the facts the options rest on: which versions exist, what a specification allows, what the other tools do. An option that a fact rules out is not an option.
- State in plain text the assumptions you will take without asking, so the person can object. Keep questions for what has a real alternative.
- Show a preview when an option is a format, a command line or a layout.

Read the answers as they are:

- A custom answer that changes the premise means the options were wrong. Research again and ask again. Do not force it into the nearest option.
- An answer that is a question gets an answer: the facts, in plain words, with a Mermaid diagram when it is a flow. Then ask the same question again.
- "Skip for now" keeps the refinement open, with the person's direction noted in it. Remove the REFINES link if it no longer holds a milestone back.

## 6. Record each answer

Record after every round, not at the end. For each resolved refinement:

- Create the decision, with RESOLVES to the refinement. Its first line says what it resolves and which decisions it revises.
- Set the refinement to `resolved` and append its outcome line.
- Edit the older decisions it revises. Keep their text and add a sentence that points at the new decision, as in "D-0040 revised it".
- Edit the tasks, epics and milestones it touches.
- Create a task for work that no task covers, with PART_OF and DEPENDS_ON.
- Put what is still undecided in an Open section of the decision, or in a new refinement when it is a question of its own.

When a later answer closes a point in an Open section, edit that decision in place and remove the point.

Write changes with `scripts/apply.sh`, which tries them on a copy of the database first and touches the real one only when the copy ends as expected.

## 7. Check and report

Run `scripts/check.sh ./Database`. It lists identifiers that point at no record, cycles between tasks, dashes and bold that the writing rules forbid, the open refinements, the decisions with open points and the tasks that can start.

Then tell the person what was decided, what is still open, and what you decided without asking. The last list matters most: anything you settled on your own has to be easy to revert.

Commit and push the `Database` repository after each round that passes the check, without asking (D-0070). The same holds for tooling in the `Nix` repository. Every other repository waits for the person. `git push --force-with-lease` needs no question, and a plain `--force` always needs the person. One record gives the commit its scope, as in `docs(D-0041): ...`. A commit that covers several records has no scope. Say in the message only what that commit contains.

## Relate in this database

- `ontology.yaml` is the source of the ontology. Edit the file. `db.ontology.set` refuses.
- Relate imports every Markdown file at the root of the vault as a record. Never add one there.
- Pass long text with `--fetch-params name=file.json`. The shell mangles it otherwise.
- Put the statements of one change in one `relate query` call, separated by `;`. `log.md` keeps only the last call.
- A clone has no `.relate/` folder. Open it once with `--snapshot-format markdown`.
- Add a new label to `ontology.yaml` before its first record. Create that first record without `body`, and set `body` in a later `relate query` call. In the same call Relate names the file after the body text.
- Identifiers are a prefix and a four-digit number. Take the next number after the highest in use.

## Scripts

```
scripts/apply.sh ./Database <folder with the change files>
scripts/check.sh ./Database
```

`references/records.md` describes the change files.
