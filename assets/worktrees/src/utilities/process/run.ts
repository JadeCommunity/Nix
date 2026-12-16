import { Result } from "better-result";

import { CommandNotStarted } from "./error.ts";

export type CommandOutput = {
	readonly code: number;
	readonly stdout: string;
	readonly stderr: string;
};

/** Runs a program without a shell. Rejects only when the program cannot start. */
export type CommandRunner = (
	command: string,
	commandArguments: readonly string[],
	directory: string,
) => Promise<CommandOutput>;

export function runCommand(
	runner: CommandRunner,
	command: string,
	commandArguments: readonly string[],
	directory: string,
): Promise<Result<CommandOutput, CommandNotStarted>> {
	return Result.tryPromise({
		try: () => runner(command, commandArguments, directory),
		catch: (cause) => new CommandNotStarted({ command, directory, cause }),
	});
}

/** Runs a command and maps a nonzero exit code to the error built by `onFailure`. */
export function runStep<StepError>(
	runner: CommandRunner,
	command: string,
	commandArguments: readonly string[],
	directory: string,
	onFailure: (exitCode: number, output: string) => StepError,
): Promise<Result<CommandOutput, CommandNotStarted | StepError>> {
	return runCommand(runner, command, commandArguments, directory).then(
		Result.andThen((output: CommandOutput) =>
			output.code === 0
				? Result.ok<CommandOutput, StepError>(output)
				: Result.err<CommandOutput, StepError>(onFailure(output.code, `${output.stderr}\n${output.stdout}`.trim())),
		),
	);
}
