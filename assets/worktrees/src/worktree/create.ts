import type { CommandRunner } from "../utilities/process/index.ts";
import type { CreateWorktreeError } from "./error.ts";

import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { Result } from "better-result";

import { runStep } from "../utilities/process/index.ts";
import { DevenvAllowFailed, DevenvShellFailed, OutsideJadeWorkspace, WorktreeCheckoutFailed } from "./error.ts";
import { findRepository } from "./repository.ts";
import { copyBuilds, copySkills } from "./warm.ts";

/**
 * Creates a git twig worktree at `<Jade>/Worktrees/<repository>/<name>`, on a new branch `name` from the HEAD
 * of the repository that contains `sourceDirectory`, and returns its path. It then copies the builds of another
 * checkout and the skills from outside, runs `devenv allow` and enters the devenv shell once, because git twig copies
 * only tracked files and the shell generates the rest.
 */
export function createWorktree(
	runner: CommandRunner,
	sourceDirectory: string,
	name: string,
): Promise<Result<string, CreateWorktreeError>> {
	return Result.gen(async function* () {
		const repositoryPath = yield* Result.await(findRepository(runner, sourceDirectory));
		const workspacePath = dirname(repositoryPath);

		if (!existsSync(join(workspacePath, "devenv.nix")))
			return Result.err(new OutsideJadeWorkspace({ repositoryPath, workspacePath }));

		const worktreePath = join(workspacePath, "Worktrees", basename(repositoryPath), name);

		yield* Result.await(
			runStep(
				runner,
				"git",
				["-C", repositoryPath, "twig", "new", "-b", name, worktreePath, "HEAD"],
				repositoryPath,
				(exitCode, output) => new WorktreeCheckoutFailed({ worktreePath, branch: name, exitCode, output }),
			),
		);

		await copyBuilds(runner, repositoryPath, worktreePath);
		copySkills(repositoryPath, worktreePath);

		yield* Result.await(
			runStep(
				runner,
				"devenv",
				["allow"],
				worktreePath,
				(exitCode, output) => new DevenvAllowFailed({ worktreePath, exitCode, output }),
			),
		);

		yield* Result.await(
			runStep(
				runner,
				"devenv",
				["shell", "--", "true"],
				worktreePath,
				(exitCode, output) => new DevenvShellFailed({ worktreePath, exitCode, output }),
			),
		);

		return Result.ok(worktreePath);
	});
}
