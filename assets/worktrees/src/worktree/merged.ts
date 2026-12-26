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

/** Tells whether main of GitHub, as this machine last saw it, has the change of every commit of the worktree. */
async function isOnMain(runner: CommandRunner, worktreePath: string): Promise<boolean> {
	const missing = await runCommand(
		runner,
		"git",
		["-C", worktreePath, "rev-list", "--count", "--right-only", "--cherry-pick", "origin/main...HEAD"],
		worktreePath,
	);

	return missing.isOk() && missing.value.code === 0 && missing.value.stdout.trim() === "0";
}

/**
 * Tells whether every commit of the worktree is on main by its patch, or went into a merged pull request. A merge with
 * rebase makes other commits on main, and this machine may not have fetched them, so GitHub tells of the second. Any
 * failure counts as not merged.
 */
export async function isMerged(runner: CommandRunner, worktreePath: string): Promise<boolean> {
	if (await isOnMain(runner, worktreePath))
		return true;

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
