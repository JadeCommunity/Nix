import type { CommandRunner } from "../utilities/process/index.ts";

import { runCommand } from "../utilities/process/index.ts";

/** The last commit of each merged pull request of the worktree's branch. Any failure counts as none. */
async function mergedHeads(runner: CommandRunner, worktreePath: string): Promise<string[]> {
	const branch = await runCommand(runner, "git", ["-C", worktreePath, "rev-parse", "--abbrev-ref", "HEAD"], worktreePath);

	if (branch.isErr() || branch.value.code !== 0)
		return [];

	const name = branch.value.stdout.trim();

	// A detached HEAD prints "HEAD" and belongs to no pull request.
	if (name === "" || name === "HEAD")
		return [];

	const merged = await runCommand(
		runner,
		"gh",
		["pr", "list", "--head", name, "--state", "merged", "--json", "headRefOid", "--jq", ".[].headRefOid"],
		worktreePath,
	);

	if (merged.isErr() || merged.value.code !== 0)
		return [];

	return merged.value.stdout.split("\n").filter((commit) => commit !== "");
}

/**
 * Tells whether the branch of the worktree has a merged pull request. That is when its task is finished and the
 * worktree can go without asking the person. Any failure counts as not merged, so the caller still asks.
 */
export async function hasMergedPullRequest(runner: CommandRunner, worktreePath: string): Promise<boolean> {
	return (await mergedHeads(runner, worktreePath)).length > 0;
}

/**
 * Tells whether every commit of the worktree went into a merged pull request. After a merge with rebase the commits on
 * main are others, and the main of this machine can lack them, so Git alone counts the commits as not pushed.
 */
export async function isWhollyMerged(runner: CommandRunner, worktreePath: string): Promise<boolean> {
	for (const commit of await mergedHeads(runner, worktreePath)) {
		const isPart = await runCommand(
			runner,
			"git",
			["-C", worktreePath, "merge-base", "--is-ancestor", "HEAD", commit],
			worktreePath,
		);

		if (isPart.isOk() && isPart.value.code === 0)
			return true;
	}

	return false;
}
