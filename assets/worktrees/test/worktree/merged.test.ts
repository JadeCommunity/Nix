import { describe, expect, test } from "bun:test";

import { hasMergedPullRequest, isWhollyMerged } from "../../src/worktree/index.ts";
import { failure, fakeRunner, success } from "../support.ts";

const worktreePath = "/jade/Worktrees/Desktop/task";
const lines = {
	branch: `git -C ${worktreePath} rev-parse --abbrev-ref HEAD`,
	merged: "gh pr list --head task --state merged --json headRefOid --jq .[].headRefOid",
	isPart: (commit: string) => `git -C ${worktreePath} merge-base --is-ancestor HEAD ${commit}`,
};

describe("hasMergedPullRequest", () => {
	test("is true when the branch has a merged pull request", async () => {
		const { runner, calls } = fakeRunner({ [lines.branch]: success("task\n"), [lines.merged]: success("0a1b\n") });

		expect(await hasMergedPullRequest(runner, worktreePath)).toBe(true);
		expect(calls.at(-1)?.directory).toBe(worktreePath);
	});

	test("is false when no pull request of the branch is merged", async () => {
		const { runner } = fakeRunner({ [lines.branch]: success("task\n"), [lines.merged]: success("") });

		expect(await hasMergedPullRequest(runner, worktreePath)).toBe(false);
	});

	test("is false on a detached HEAD, without asking GitHub", async () => {
		const { runner, calls } = fakeRunner({ [lines.branch]: success("HEAD\n") });

		expect(await hasMergedPullRequest(runner, worktreePath)).toBe(false);
		expect(calls).toHaveLength(1);
	});

	test("is false when gh fails or cannot start", async () => {
		const failing = fakeRunner({ [lines.branch]: success("task\n"), [lines.merged]: failure(1, "not logged in") });
		const missing = fakeRunner({ [lines.branch]: success("task\n"), [lines.merged]: new Error("spawn gh ENOENT") });

		expect(await hasMergedPullRequest(failing.runner, worktreePath)).toBe(false);
		expect(await hasMergedPullRequest(missing.runner, worktreePath)).toBe(false);
	});

	test("is false when the branch cannot be read", async () => {
		const { runner } = fakeRunner({ [lines.branch]: failure(128, "fatal: not a git repository") });

		expect(await hasMergedPullRequest(runner, worktreePath)).toBe(false);
	});
});

describe("isWhollyMerged", () => {
	test("is true when a merged pull request has the last commit of the worktree", async () => {
		const { runner } = fakeRunner({
			[lines.branch]: success("task\n"),
			[lines.merged]: success("0a1b\n2c3d\n"),
			[lines.isPart("0a1b")]: failure(1, ""),
			[lines.isPart("2c3d")]: success(),
		});

		expect(await isWhollyMerged(runner, worktreePath)).toBe(true);
	});

	test("is false when a commit came after the merge, or the merged one is not here", async () => {
		const { runner } = fakeRunner({
			[lines.branch]: success("task\n"),
			[lines.merged]: success("0a1b\n2c3d\n"),
			[lines.isPart("0a1b")]: failure(1, ""),
			[lines.isPart("2c3d")]: failure(128, "fatal: Not a valid commit name 2c3d"),
		});

		expect(await isWhollyMerged(runner, worktreePath)).toBe(false);
	});

	test("is false when no pull request of the branch is merged", async () => {
		const { runner } = fakeRunner({ [lines.branch]: success("task\n"), [lines.merged]: success("") });

		expect(await isWhollyMerged(runner, worktreePath)).toBe(false);
	});
});
