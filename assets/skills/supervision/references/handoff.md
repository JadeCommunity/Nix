# The handoff record

## Template

```markdown
## Supervisor

The session, its tab, its model, when it started, and anything odd about its state.

## In flight

- T-0005, pane "T-0005 Local Socket and Protocol" in the tab "Jade · Wave 5", worktree `Worktrees/Desktop/T-0005-local-socket-and-protocol`, pull request none yet, medium model at high effort. State: waits for the owner. Next: record the answer in D-0071, watch the pane, review.

## Waiting on the owner

- T-0005, in its pane: where the idempotency key goes. Recommended: inside `params`, as ACP does.

## Promised

- Check that GitHub shows the license of the five public repositories.

## Decided without asking

- The plugin manifest is `plugin.toml` (Notes of T-0008).

## Next

- After T-0005: T-0032 and T-0014. Both add to `jade-protocol`.

## Traps

- What cost time, and how to avoid it.
```

Write "Nothing." under a section that is empty, so a reader knows it was considered.

## Create the next handoff

Run this on a copy of the database first, as the refinement skill says. The identifier is the next number after the highest in use, and the body is set in a second call.

```
relate query --database ./Database 'MATCH (old:Handoff {status: "active"}) SET old.status = "closed" WITH old CREATE (new:Handoff {identifier: $identifier, summary: $summary, status: "active", supervisor: $supervisor}) CREATE (new)-[:FOLLOWS]->(old)' --param identifier=H-0002 --param 'summary=...' --param 'supervisor=...'
relate query --database ./Database 'MATCH (h:Handoff {identifier: $identifier}) SET h.body = $body' --param identifier=H-0002 --fetch-params body=body.json
```

## Update the active handoff

```
relate query --database ./Database 'MATCH (h:Handoff {status: "active"}) SET h.body = $body' --fetch-params body=body.json
```

Then run the check of the refinement skill, commit and push.
