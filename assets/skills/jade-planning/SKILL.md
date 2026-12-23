---
name: jade-planning
description: The planning database of Jade, with its milestones, epics, tasks, refinements, decisions and handoffs. Load before reading or changing a record, before recording a task or a decision, and before changing how the project works.
---

# The planning database

- `Database/` in the Jade workspace is a private repository and a Relate database in markdown mode. It holds milestones, epics, tasks, refinements, decisions and handoffs. From a worktree it is `../../../Database`.
- Record the work there: a task for each piece of work, and a decision for each choice the owner makes. A task is `doing` from the moment its agent starts and `done` when its pull request merges (D-0072). Tasks follow the template of D-0066. `ontology.yaml` has the shape of every record.
- Read the decisions (`Decision/D-0001.md` onward) before changing the workflow.
- Query it with `relate query --database <path of Database>`, and load the relate skill for the query language. After a fresh clone, open it once with `--snapshot-format markdown`.
- Do not add Markdown files at its root, because Relate imports them as records.
- Nothing checks a change automatically (D-0116). After a change, check by hand that the store opens and that no identifier points at nothing.
- When you name a record to a person, give its summary next to its identifier, as in `D-0055 (a server entry is a live instance that the host calls on events)`. In a conversation in another language, give the summary in that language. Inside the records, the identifier alone stays the rule.
