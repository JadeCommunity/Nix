# Records

Every record is one Markdown file named after its identifier, with front matter for its properties and links, and its text in `body`. Write the text in English, in plain prose: no dashes as punctuation, no bold, no words that sell. Name other records by identifier, as in "D-0041".

| Type | Prefix | Status values | Links |
|---|---|---|---|
| Milestone | M | planned, active, done, cancelled | |
| Epic | E | planned, active, done, cancelled | PART_OF a milestone |
| Task | T | todo, doing, done, cancelled | PART_OF an epic, DEPENDS_ON tasks |
| Refinement | R | open, resolved, dropped | REFINES a task, an epic or a milestone |
| Decision | D | proposed, accepted, rejected, superseded | RESOLVES refinements, SUPERSEDES decisions |
| Asset | A | current, replaced | ILLUSTRATES any record |
| Handoff | H | active, closed | FOLLOWS the handoff before it |

## Refinement

```markdown
Question: one question that a person can answer.

Why it matters: which decisions it touches and what goes wrong if nobody answers.

Related: D-0028, D-0029, T-0010.

Open points:
- A point the answer has to cover.
- What another tool does, with the URL.
```

A resolved refinement ends with `Outcome: resolved by D-0040 on 2026-12-17.` The apply script appends it.

## Decision

```markdown
Resolves R-0016. Revises D-0028 and D-0029, which passed ACP session updates to clients without translation.

## Section named after the subject

- What was decided, one statement for each bullet.
- A fact the decision rests on, with its URL and the date it was read.

## Consequences

- Which tasks change, and what the decision costs.

## Open

- What is still undecided, and which milestone decides it.

## Diagram

A Mermaid diagram, when the decision describes a flow between components.

## Status

Accepted on 2026-12-17. Nothing is built yet.
```

Leave out the sections that would be empty. Record what was considered and left out when the person weighed it. A decision that resolves no refinement starts with "Revises D-0028." or with one sentence that says what it sets.

## Task

A task is read by an agent that starts with no memory of the refinement. Give it everything it needs.

````markdown
## Goal

One sentence that says what is true when the task is done.

## Context

The decisions that rule the task, by identifier, and what already exists.

## Scope

In:

- What the task builds.

Out:

- What it leaves alone, with the task or milestone that owns it.

## Scenarios

### Name of the scenario

- Given a starting state
- When something happens
- Then a result that a test can check
- And a second result

## Checklist

- For setup work, where scenarios would be forced: a statement that is true or false.

## Diagram

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Host
    C->>H: request
    H-->>C: update
```

## Verification

```
devenv tasks run desktop:test
```

## Notes

- What the supervisor knows when the task starts and the rest of the record does not say.
````

- Behaviour gets scenarios, and each scenario becomes a test. Cover the failure paths: the second answer, the restart in the middle, the missing program.
- Setup work gets a checklist. A task can have both.
- Add a diagram when the task crosses more than one component. Use a sequence diagram for messages, a state diagram for a lifecycle and a flowchart for branching. Keep labels free of semicolons.
- Dependencies are DEPENDS_ON links. Do not repeat them in the text. Two tasks must never depend on each other: move the shared part to the one that comes first.
- A task is a unit that one agent finishes in one session and one worktree. Split a task that needs two.
- Notes is written by the supervisor when the task starts: which files another running task owns, where to look, what waits for a later task. The task skill tells the subagent to read it.

## Task ownership and the handoff

A task that an agent carries out has `status: doing` and an `owner`, the agent's session and pane label. Set both before the agent starts, and clear the owner when the work ends. Never start a task that has another owner.

The supervisor keeps one Handoff with status `active`, so that another session can take over at any moment. The supervision skill has its sections and the rules for keeping it current.

## Asset

An asset is a file kept with the planning, such as a mockup or a reference image. The file sits next to its record, as `Asset/A-0001.jpg` beside `Asset/A-0001.md`, and Relate ignores it.

- `kind` is `mockup` for a design the project made, `reference` for something the project did not make, `diagram` or `document`.
- `path` is the path of the file from the root of the repository.
- `origin` says where a reference came from. Without it, nobody can tell the project's own design from someone else's.
- The body says in words what the file shows: the screen, its parts and the text on it. An agent that cannot see the image works from this text, so write what a task would need.
- ILLUSTRATES links the asset to the tasks and decisions it shows. A task that follows an asset names it in its Context.

Create an asset with `relate query`, on a copy first. The apply script does not create assets.

## Change files

`scripts/apply.sh` reads these files from a folder. Each one is optional and holds a JSON list.

`refinements.json`

```json
[{"identifier": "R-0040", "summary": "One line", "body": "Question: ...", "refines": ["M-0002", "T-0008"]}]
```

`decisions.json`

```json
[{"identifier": "D-0068", "summary": "One line", "body": "Resolves R-0040. ...", "resolves": ["R-0040"]}]
```

`tasks.json`

```json
[{"identifier": "T-0031", "summary": "One line", "body": "## Goal ...", "epic": "E-0004", "depends_on": ["T-0010"]}]
```

`edits.json` replaces one exact piece of a record's text. The script stops before writing when a piece is not found.

```json
[{"identifier": "T-0010", "old": "exact text in the record", "new": "its replacement"}]
```

To rewrite a whole body, close an open point or remove a link, use `relate query` directly, on a copy first.
