import type { CommandNotStarted, CommandRunner } from "../utilities/process/index.ts";

import { dirname } from "node:path";

import { Result } from "better-result";

import { runStep } from "../utilities/process/index.ts";
import { RepositoryNotFound } from "./error.ts";

/** Returns the path of the main checkout of the repository that contains `directory`. */
export function findRepository(
	runner: CommandRunner,
	directory: string,
): Promise<Result<string, CommandNotStarted | RepositoryNotFound>> {
	return runStep(
		runner,
		"git",
		["-C", directory, "rev-parse", "--path-format=absolute", "--git-common-dir"],
		directory,
		(exitCode, output) => new RepositoryNotFound({ directory, exitCode, output }),
	).then(Result.map((output) => dirname(output.stdout.trim())));
}
