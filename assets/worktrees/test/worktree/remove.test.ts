import type { CommandOutput } from "../../src/utilities/process/index.ts";

import { describe, expect, test } from "bun:test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

import { Panic } from "better-result";

import { removeWorktree, unexpectedEntries } from "../../src/worktree/index.ts";
import { failure, fakeRunner, success, temporaryWorkspace } from "../support.ts";

/** Fails a test that asks the person, where nothing has to be asked. */
async function nobodyAsks(): Promise<boolean> {
	throw new Error("The person was asked");
}

function setup() {
	const { workspacePath, repositoryPath } = temporaryWorkspace();
	const worktreePath = join(workspacePath, "Worktrees", "Desktop", "task");

	mkdirSync(worktreePath, { recursive: true });

	const lines = {
		findRepository: `git -C ${worktreePath} rev-parse --path-format=absolute --git-common-dir`,
		status: `git -C ${worktreePath} status --porcelain --ignored=matching`,
		onMain: `git -C ${worktreePath} rev-list --count --right-only --cherry-pick origin/main...HEAD`,
		upstream: `git -C ${worktreePath} rev-parse --abbrev-ref --symbolic-full-name @{u}`,
		countFromUpstream: `git -C ${worktreePath} rev-list --count origin/task..HEAD`,
		countFromBase: `git -C ${worktreePath} rev-list --count --right-only --cherry-pick main...HEAD`,
		branch: `git -C ${worktreePath} rev-parse --abbrev-ref HEAD`,
		merged: "gh pr list --head task --state merged --json headRefOid --jq .[].headRefOid",
		isPart: `git -C ${worktreePath} merge-base --is-ancestor HEAD 0a1b`,
		revoke: "devenv revoke",
		remove: `git -C ${repositoryPath} twig remove ${worktreePath}`,
	};

	return { repositoryPath, worktreePath, lines };
}

function cleanWorktree(lines: ReturnType<typeof setup>["lines"], repositoryPath: string): Record<string, CommandOutput> {
	return {
		[lines.findRepository]: success(`${repositoryPath}/.git\n`),
		[lines.status]: success("!! .devenv/\n!! .pi/\n!! .agents/\n"),
		[lines.onMain]: success("0\n"),
		[lines.revoke]: success(),
		[lines.remove]: success(),
	};
}

/** A clean worktree with two commits that main lacks and that no merged pull request has. The branch on GitHub has them. */
function pushedWorktree(lines: ReturnType<typeof setup>["lines"], repositoryPath: string): Record<string, CommandOutput> {
	return {
		...cleanWorktree(lines, repositoryPath),
		[lines.onMain]: success("2\n"),
		[lines.branch]: success("task\n"),
		[lines.merged]: success(""),
		[lines.upstream]: success("origin/task\n"),
		[lines.countFromUpstream]: success("0\n"),
	};
}

describe("unexpectedEntries", () => {
	test("keeps changes and ignored files that nothing generates", () => {
		const status = ["!! .devenv/", "!! .pi/extensions/", "!! .cargo/", " M src/main.rs", "?? notes.md", "!! secrets.env", ""].join("\n");

		expect(unexpectedEntries(status)).toEqual([" M src/main.rs", "?? notes.md", "!! secrets.env"]);
	});

	test("lets Cargo's build directory go", () => {
		expect(unexpectedEntries("!! target/\n!! .devenv/\n")).toEqual([]);
	});

	test("lets the devenv state of a project below the root go", () => {
		expect(unexpectedEntries("!! example/.devenv/\n?? example/.devenv.md\n")).toEqual(["?? example/.devenv.md"]);
	});

	test("lets go what Bun, a package build and nsh make again, at any depth", () => {
		const status = ["!! node_modules/", "!! packages/icons/dist/", "!! application/src/.nsh/", "!! packages/icons/src/generated.ts", "!! packages/icons/src/generated-names.ts", "!! packages/icons/src/catalogue.json", "!! application/theme.json"].join("\n");

		expect(unexpectedEntries(status)).toEqual([]);
	});

	test("lets the change go that the shell makes in the list of skills, and no other one there", () => {
		expect(unexpectedEntries(" M skills-lock.json\n")).toEqual([]);
		expect(unexpectedEntries("M  skills-lock.json\n")).toEqual(["M  skills-lock.json"]);
	});

	test("keeps an ignored file whose name only resembles a build directory", () => {
		expect(unexpectedEntries("!! notes-dist/\n!! dist.env\n")).toEqual(["!! notes-dist/", "!! dist.env"]);
	});

	test("lets the build directory of a crate below the root go", () => {
		expect(unexpectedEntries("!! test-plugins/behavior/target/\n?? test-plugins/target.rs\n")).toEqual(["?? test-plugins/target.rs"]);
	});
});

describe("removeWorktree", () => {
	test("removes a clean worktree whose commits are on main, without asking", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner, calls } = fakeRunner(cleanWorktree(lines, repositoryPath));

		const result = await removeWorktree(runner, worktreePath, nobodyAsks);

		expect(result.isOk() && result.value).toBe("removed");
		expect(calls.map((call) => call.line)).toEqual([
			lines.findRepository,
			lines.status,
			lines.onMain,
			lines.revoke,
			lines.remove,
		]);

		expect(calls.at(-1)?.directory).toBe(repositoryPath);
	});

	test("asks before it removes a worktree whose commits are pushed and not merged", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner, calls } = fakeRunner(pushedWorktree(lines, repositoryPath));

		const kept = await removeWorktree(runner, worktreePath, async () => false);

		expect(kept.isErr() && kept.error._tag).toBe("RemovalNotConfirmed");
		expect(calls.map((call) => call.line)).not.toContain(lines.revoke);

		const removed = await removeWorktree(runner, worktreePath, async () => true);

		expect(removed.isOk() && removed.value).toBe("removed");
	});

	test("asks when the branch has no upstream and only the main of this machine has its commits", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner } = fakeRunner({
			...pushedWorktree(lines, repositoryPath),
			[lines.upstream]: failure(128, "fatal: no upstream configured"),
			[lines.countFromBase]: success("0\n"),
		});

		const result = await removeWorktree(runner, worktreePath, async () => false);

		expect(result.isErr() && result.error._tag).toBe("RemovalNotConfirmed");
	});

	test("does nothing when the worktree does not exist", async () => {
		const { runner, calls } = fakeRunner({});

		const result = await removeWorktree(runner, "/nonexistent/jade/worktree", nobodyAsks);

		expect(result.isOk() && result.value).toBe("alreadyAbsent");
		expect(calls).toHaveLength(0);
	});

	test("removes the worktree when devenv revoke fails", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner } = fakeRunner({ ...cleanWorktree(lines, repositoryPath), [lines.revoke]: new Error("spawn devenv ENOENT") });

		const result = await removeWorktree(runner, worktreePath, nobodyAsks);

		expect(result.isOk() && result.value).toBe("removedWithoutRevoke");
	});

	test("keeps a worktree with local files", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner, calls } = fakeRunner({
			...cleanWorktree(lines, repositoryPath),
			[lines.status]: success("!! .devenv/\n?? notes.md\n"),
		});

		const result = await removeWorktree(runner, worktreePath, nobodyAsks);

		expect(result.isErr() && result.error).toMatchObject({ _tag: "WorktreeHasLocalFiles", entries: ["?? notes.md"] });
		expect(calls.map((call) => call.line)).not.toContain(lines.remove);
	});

	test("keeps a worktree when git status fails", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner } = fakeRunner({ ...cleanWorktree(lines, repositoryPath), [lines.status]: failure(128, "fatal") });

		const result = await removeWorktree(runner, worktreePath, nobodyAsks);

		expect(result.isErr() && result.error._tag).toBe("WorktreeStatusFailed");
	});

	test("keeps a worktree with commits that are not pushed", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner, calls } = fakeRunner({ ...pushedWorktree(lines, repositoryPath), [lines.countFromUpstream]: success("2\n") });

		const result = await removeWorktree(runner, worktreePath, nobodyAsks);

		expect(result.isErr() && result.error).toMatchObject({ _tag: "WorktreeHasUnpushedCommits", count: 2 });
		expect(calls.map((call) => call.line)).not.toContain(lines.revoke);
	});

	test("removes a worktree whose commits went into a merged pull request, without asking", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner } = fakeRunner({
			...pushedWorktree(lines, repositoryPath),
			[lines.merged]: success("0a1b\n"),
			[lines.isPart]: success(),
		});

		const result = await removeWorktree(runner, worktreePath, nobodyAsks);

		expect(result.isOk() && result.value).toBe("removed");
	});

	test("keeps a worktree when the commits cannot be counted", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner } = fakeRunner({
			...pushedWorktree(lines, repositoryPath),
			[lines.countFromUpstream]: failure(128, "fatal: bad revision"),
		});

		const result = await removeWorktree(runner, worktreePath, nobodyAsks);

		expect(result.isErr() && result.error._tag).toBe("UnpushedCommitCountFailed");
	});

	test("reports a failed git twig remove", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner } = fakeRunner({ ...cleanWorktree(lines, repositoryPath), [lines.remove]: failure(1, "locked") });

		const result = await removeWorktree(runner, worktreePath, nobodyAsks);

		expect(result.isErr() && result.error).toMatchObject({ _tag: "WorktreeRemovalFailed", output: "locked" });
	});

	test("panics when git rev-list does not print a number", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner } = fakeRunner({ ...pushedWorktree(lines, repositoryPath), [lines.countFromUpstream]: success("many\n") });

		await expect(removeWorktree(runner, worktreePath, nobodyAsks)).rejects.toBeInstanceOf(Panic);
	});
});
