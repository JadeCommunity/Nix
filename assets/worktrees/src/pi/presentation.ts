import type { CreateWorktreeError, RemovalOutcome, RemoveWorktreeError } from "../worktree/index.ts";

function withOutput(message: string, output: string): string {
	return output === "" ? message : `${message}\n\n${output}`;
}

export function describeError(error: CreateWorktreeError | RemoveWorktreeError): string {
	return error.match({
		CommandNotStarted: (failure) => `${failure.message}\n\n${String(failure.cause)}`,
		RepositoryNotFound: (failure) => withOutput(failure.message, failure.output),
		OutsideJadeWorkspace: (failure) => failure.message,
		WorktreeCheckoutFailed: (failure) => withOutput(failure.message, failure.output),
		DevenvAllowFailed: (failure) => withOutput(failure.message, failure.output),
		DevenvShellFailed: (failure) => withOutput(failure.message, failure.output),
		WorktreeStatusFailed: (failure) => withOutput(failure.message, failure.output),
		WorktreeHasLocalFiles: (failure) => `${failure.message}\n\n${failure.entries.join("\n")}`,
		UnpushedCommitCountFailed: (failure) => withOutput(failure.message, failure.output),
		WorktreeHasUnpushedCommits: (failure) => failure.message,
		RemovalNotConfirmed: (failure) => failure.message,
		WorktreeRemovalFailed: (failure) => withOutput(failure.message, failure.output),
	});
}

export function describeRemoval(worktreePath: string, outcome: RemovalOutcome): string {
	switch (outcome) {
		case "removed":
			return `Removed the worktree at ${worktreePath}. Its branch is kept.`;
		case "removedWithoutRevoke":
			return `Removed the worktree at ${worktreePath}. Its branch is kept. devenv revoke failed, so its permission entry remains.`;
		case "alreadyAbsent":
			return `${worktreePath} does not exist, so there was nothing to remove.`;
	}
}
