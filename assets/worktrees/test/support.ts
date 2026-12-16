import type { CommandOutput, CommandRunner } from "../src/utilities/process/index.ts";

import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type RecordedCall = {
	readonly line: string;
	readonly directory: string;
};

/** A runner that answers each command line from `responses`; an Error makes the command fail to start. */
export function fakeRunner(responses: Record<string, CommandOutput | Error>) {
	const calls: RecordedCall[] = [];
	const runner: CommandRunner = async (command, commandArguments, directory) => {
		const line = [command, ...commandArguments].join(" ");

		calls.push({ line, directory });
		const response = responses[line];

		if (response === undefined)
			throw new Error(`Unexpected command: ${line}`);

		if (response instanceof Error)
			throw response;

		return response;
	};

	return { runner, calls };
}

export function success(stdout = ""): CommandOutput {
	return { code: 0, stdout, stderr: "" };
}

export function failure(code: number, stderr: string): CommandOutput {
	return { code, stdout: "", stderr };
}

/** Creates a workspace folder with a Desktop repository folder, and devenv.nix unless `isJadeWorkspace` is false. */
export function temporaryWorkspace(isJadeWorkspace = true) {
	const workspacePath = mkdtempSync(join(tmpdir(), "jade-worktrees-"));
	const repositoryPath = join(workspacePath, "Desktop");

	mkdirSync(repositoryPath);

	if (isJadeWorkspace)
		writeFileSync(join(workspacePath, "devenv.nix"), "{ ... }: { }\n");

	return { workspacePath, repositoryPath };
}
