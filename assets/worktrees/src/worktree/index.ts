export type { CreateWorktreeError, RemoveWorktreeError } from "./error.ts";
export type { RemovalOutcome } from "./remove.ts";

export { createWorktree } from "./create.ts";
export {
	DevenvAllowFailed,
	DevenvShellFailed,
	OutsideJadeWorkspace,
	RemovalNotConfirmed,
	RepositoryNotFound,
	UnpushedCommitCountFailed,
	WorktreeCheckoutFailed,
	WorktreeHasLocalFiles,
	WorktreeHasUnpushedCommits,
	WorktreeRemovalFailed,
	WorktreeStatusFailed,
} from "./error.ts";
export { isMerged } from "./merged.ts";
export { removeWorktree, unexpectedEntries } from "./remove.ts";
