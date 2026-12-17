import type { CommandRunner } from "../utilities/process/index.ts";

import { runCommand } from "../utilities/process/index.ts";

/**
 * Tells whether the branch of the worktree has a merged pull request. That is when its task is finished and the
 * worktree can go without asking the person. Any failure counts as not merged, so the caller still asks.
 */
export async function hasMergedPullRequest(runner: CommandRunner, worktreePath: string): Promise<boolean> {
	const branch = await runCommand(runner, "git", ["-C", worktreePath, "rev-parse", "--abbrev-ref", "HEAD"], worktreePath);

	if (branch.isErr() || branch.value.code !== 0)
		return false;

	const name = branch.value.stdout.trim();

	// A detached HEAD prints "HEAD" and belongs to no pull request.
	if (name === "" || name === "HEAD")
		return false;

	const merged = await runCommand(
		runner,
		"gh",
		["pr", "list", "--head", name, "--state", "merged", "--json", "number", "--jq", "length"],
		worktreePath,
	);

	return merged.isOk() && merged.value.code === 0 && Number(merged.value.stdout.trim()) > 0;
}
