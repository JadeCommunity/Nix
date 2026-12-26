import type { CommandNotStarted, CommandRunner } from "../utilities/process/index.ts";
import type { RemoveWorktreeError } from "./error.ts";

import { existsSync } from "node:fs";

import { panic, Result } from "better-result";

import { runCommand, runStep } from "../utilities/process/index.ts";
import {
	RemovalNotConfirmed,
	UnpushedCommitCountFailed,
	WorktreeHasLocalFiles,
	WorktreeHasUnpushedCommits,
	WorktreeRemovalFailed,
	WorktreeStatusFailed,
} from "./error.ts";
import { isMerged } from "./merged.ts";
import { findRepository } from "./repository.ts";

export type RemovalOutcome = "removed" | "removedWithoutRevoke" | "alreadyAbsent";

const baseBranch = "main";

// Ignored entries that devenv, its tasks or the skills installer generate, and Cargo's build directory, which
// a build makes again. git status names a directory instead of its files when everything inside it is ignored,
// so both forms are listed. A crate built on its own, such as a test plugin, has a build directory below the root,
// and a devenv project below the root, such as an example, has its own state directory. isNestedRebuildable accepts both.
const generatedEntries = new Set([
	".devenv/",
	".devenv.flake.nix",
	".direnv/",
	".editorconfig",
	".rustfmt.toml",
	".cargo/",
	".cargo/config.toml",
	".pre-commit-config.yaml",
	".pi/",
	".pi/mcp.json",
	".pi/extensions/",
	".agents/",
	".agents/skills/",
	"target/",
	"application/theme.json",
	"packages/icons/src/catalogue.json",
	"packages/icons/src/generated-names.ts",
]);

// What Bun installs, the packages of a workspace build and nsh writes, at the root or in a package below it.
const rebuildableNames = new Set(["target/", ".devenv/", "node_modules/", "dist/", ".nsh/", "generated.ts"]);

function isNestedRebuildable(path: string): boolean {
	const parent = path.replace(/\/$/, "").lastIndexOf("/");

	return rebuildableNames.has(path.slice(parent + 1));
}

// The shell of a new worktree fetches the skills from outside that are missing, and that writes this file.
const writtenByShell = " M skills-lock.json";

/** Returns the `git status --porcelain --ignored=matching` lines that removing the worktree would lose. */
export function unexpectedEntries(status: string): string[] {
	return status.split("\n").filter((line) => {
		if (line === "" || line === writtenByShell)
			return false;

		if (!line.startsWith("!! "))
			return true;

		const path = line.slice(3);

		return !(generatedEntries.has(path) || isNestedRebuildable(path));
	});
}

function countUnpushedCommits(
	runner: CommandRunner,
	worktreePath: string,
): Promise<Result<number, CommandNotStarted | UnpushedCommitCountFailed>> {
	return Result.gen(async function* () {
		const upstream = yield* Result.await(
			runCommand(runner, "git", ["-C", worktreePath, "rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"], worktreePath),
		);

		// Without an upstream, unpushed work is every commit whose change is not on the base branch. A pull request
		// merged with rebase puts new commits with the same patches on the base branch and deletes the remote branch,
		// so the commits are compared by patch with --cherry-pick.
		const range = upstream.code === 0
			? [`${upstream.stdout.trim()}..HEAD`]
			: ["--right-only", "--cherry-pick", `${baseBranch}...HEAD`];
		const output = yield* Result.await(
			runStep(
				runner,
				"git",
				["-C", worktreePath, "rev-list", "--count", ...range],
				worktreePath,
				(exitCode, text) => new UnpushedCommitCountFailed({ worktreePath, exitCode, output: text }),
			),
		);

		const count = Number(output.stdout.trim());

		if (!Number.isInteger(count))
			panic(`git rev-list --count printed ${JSON.stringify(output.stdout)} for ${worktreePath}, which is not a number`);

		return Result.ok(count);
	});
}

/**
 * Removes a git twig worktree only when nothing would be lost, and keeps its branch. It refuses while there are
 * uncommitted or untracked files, ignored files other than devenv caches, generated files, installed packages and build
 * directories, or commits that are neither merged nor pushed.
 *
 * When every commit is merged, the worktree goes without a question (D-0073). When some are only pushed, its work goes
 * on, and `confirm` asks the person. It revokes the worktree's devenv permission first.
 */
export function removeWorktree(
	runner: CommandRunner,
	worktreePath: string,
	confirm: () => Promise<boolean>,
): Promise<Result<RemovalOutcome, RemoveWorktreeError>> {
	if (!existsSync(worktreePath))
		return Promise.resolve(Result.ok("alreadyAbsent"));

	return Result.gen(async function* () {
		const repositoryPath = yield* Result.await(findRepository(runner, worktreePath));
		const status = yield* Result.await(
			runStep(
				runner,
				"git",
				["-C", worktreePath, "status", "--porcelain", "--ignored=matching"],
				worktreePath,
				(exitCode, output) => new WorktreeStatusFailed({ worktreePath, exitCode, output }),
			),
		);

		const entries = unexpectedEntries(status.stdout);

		if (entries.length > 0)
			return Result.err(new WorktreeHasLocalFiles({ worktreePath, entries }));

		if (!(await isMerged(runner, worktreePath))) {
			const count = yield* Result.await(countUnpushedCommits(runner, worktreePath));

			if (count > 0)
				return Result.err(new WorktreeHasUnpushedCommits({ worktreePath, count }));

			if (!(await confirm()))
				return Result.err(new RemovalNotConfirmed({ worktreePath }));
		}

		// A failed revoke leaves a stale permission entry behind, which does not justify keeping the worktree.
		const revoke = await runCommand(runner, "devenv", ["revoke"], worktreePath);
		const revoked = revoke.isOk() && revoke.value.code === 0;

		yield* Result.await(
			runStep(
				runner,
				"git",
				["-C", repositoryPath, "twig", "remove", worktreePath],
				repositoryPath,
				(exitCode, output) => new WorktreeRemovalFailed({ worktreePath, exitCode, output }),
			),
		);

		return Result.ok<RemovalOutcome>(revoked ? "removed" : "removedWithoutRevoke");
	});
}
