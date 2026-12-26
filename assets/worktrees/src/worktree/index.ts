export type { CreateWorktreeError, RemoveWorktreeError } from "./error.ts";
export type { RemovalOutcome } from "./remove.ts";

export { createWorktree } from "./create.ts";
export {
	DevenvAllowFailed,
	DevenvShellFailed,
	OutsideJadeWorkspace,
	RepositoryNotFound,
	UnpushedCommitCountFailed,
	WorktreeCheckoutFailed,
	WorktreeHasLocalFiles,
	WorktreeHasUnpushedCommits,
	WorktreeRemovalFailed,
	WorktreeStatusFailed,
} from "./error.ts";
export { hasMergedPullRequest, isWhollyMerged } from "./merged.ts";
export { removeWorktree, unexpectedEntries } from "./remove.ts";
