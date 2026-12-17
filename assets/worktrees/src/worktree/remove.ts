import type { CommandNotStarted, CommandRunner } from "../utilities/process/index.ts";
import type { RemoveWorktreeError } from "./error.ts";

import { existsSync } from "node:fs";

import { panic, Result } from "better-result";

import { runCommand, runStep } from "../utilities/process/index.ts";
import {
	UnpushedCommitCountFailed,
	WorktreeHasLocalFiles,
	WorktreeHasUnpushedCommits,
	WorktreeRemovalFailed,
	WorktreeStatusFailed,
} from "./error.ts";
import { findRepository } from "./repository.ts";

export type RemovalOutcome = "removed" | "removedWithoutRevoke" | "alreadyAbsent";

const baseBranch = "main";

// Ignored entries that devenv, its tasks or the skills installer generate, and Cargo's build directory, which
// a build makes again. git status names a directory instead of its files when everything inside it is ignored,
// so both forms are listed.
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
]);

/** Returns the `git status --porcelain --ignored=matching` lines that removing the worktree would lose. */
export function unexpectedEntries(status: string): string[] {
	return status
		.split("\n")
		.filter((line) => line !== "" && !(line.startsWith("!! ") && generatedEntries.has(line.slice(3))));
}

function countUnpushedCommits(
	runner: CommandRunner,
	worktreePath: string,
): Promise<Result<number, CommandNotStarted | UnpushedCommitCountFailed>> {
	return Result.gen(async function* () {
		const upstream = yield* Result.await(
			runCommand(runner, "git", ["-C", worktreePath, "rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"], worktreePath),
		);

		// Without an upstream, unpushed work is every commit that is not on the base branch.
		const range = upstream.code === 0 ? [`${upstream.stdout.trim()}..HEAD`] : ["HEAD", "--not", baseBranch];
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
 * Removes a git twig worktree only when nothing would be lost: no uncommitted or untracked files, no ignored files
 * other than devenv caches, generated files and Cargo's build directory, and no commits missing from its upstream (from `main` when it has
 * no upstream). It revokes the worktree's devenv permission first and keeps the branch.
 */
export function removeWorktree(
	runner: CommandRunner,
	worktreePath: string,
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

		const count = yield* Result.await(countUnpushedCommits(runner, worktreePath));

		if (count > 0)
			return Result.err(new WorktreeHasUnpushedCommits({ worktreePath, count }));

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
