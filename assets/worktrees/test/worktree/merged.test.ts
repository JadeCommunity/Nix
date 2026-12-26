import { describe, expect, test } from "bun:test";

import { isMerged } from "../../src/worktree/index.ts";
import { failure, fakeRunner, success } from "../support.ts";

const worktreePath = "/jade/Worktrees/Desktop/task";
const lines = {
	onMain: `git -C ${worktreePath} rev-list --count --right-only --cherry-pick origin/main...HEAD`,
	branch: `git -C ${worktreePath} rev-parse --abbrev-ref HEAD`,
	merged: "gh pr list --head task --state merged --json headRefOid --jq .[].headRefOid",
	isPart: (commit: string) => `git -C ${worktreePath} merge-base --is-ancestor HEAD ${commit}`,
};

describe("isMerged", () => {
	test("is true when main has the patch of every commit, without asking GitHub", async () => {
		const { runner, calls } = fakeRunner({ [lines.onMain]: success("0\n") });

		expect(await isMerged(runner, worktreePath)).toBe(true);
		expect(calls).toEqual([{ line: lines.onMain, directory: worktreePath }]);
	});

	test("is true when a merged pull request has the last commit of the worktree", async () => {
		const { runner } = fakeRunner({
			[lines.onMain]: success("2\n"),
			[lines.branch]: success("task\n"),
			[lines.merged]: success("0a1b\n2c3d\n"),
			[lines.isPart("0a1b")]: failure(1, ""),
			[lines.isPart("2c3d")]: success(),
		});

		expect(await isMerged(runner, worktreePath)).toBe(true);
	});

	test("is false when a commit came after the merge, or the merged one is not here", async () => {
		const { runner } = fakeRunner({
			[lines.onMain]: success("1\n"),
			[lines.branch]: success("task\n"),
			[lines.merged]: success("0a1b\n2c3d\n"),
			[lines.isPart("0a1b")]: failure(1, ""),
			[lines.isPart("2c3d")]: failure(128, "fatal: Not a valid commit name 2c3d"),
		});

		expect(await isMerged(runner, worktreePath)).toBe(false);
	});

	test("is false when no pull request of the branch is merged", async () => {
		const { runner } = fakeRunner({ [lines.onMain]: success("1\n"), [lines.branch]: success("task\n"), [lines.merged]: success("") });

		expect(await isMerged(runner, worktreePath)).toBe(false);
	});

	test("does not ask GitHub about a detached HEAD", async () => {
		const { runner, calls } = fakeRunner({ [lines.onMain]: success("1\n"), [lines.branch]: success("HEAD\n") });

		expect(await isMerged(runner, worktreePath)).toBe(false);
		expect(calls).toHaveLength(2);
	});

	test("is false when git and gh fail or cannot start", async () => {
		const failing = fakeRunner({
			[lines.onMain]: failure(128, "fatal: bad revision"),
			[lines.branch]: success("task\n"),
			[lines.merged]: failure(1, "not logged in"),
		});
		const missing = fakeRunner({ [lines.onMain]: new Error("spawn git ENOENT"), [lines.branch]: new Error("spawn git ENOENT") });

		expect(await isMerged(failing.runner, worktreePath)).toBe(false);
		expect(await isMerged(missing.runner, worktreePath)).toBe(false);
	});
});
