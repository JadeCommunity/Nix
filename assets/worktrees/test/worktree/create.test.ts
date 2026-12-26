import { describe, expect, test } from "bun:test";
import { join } from "node:path";

import { createWorktree } from "../../src/worktree/index.ts";
import { failure, fakeRunner, success, temporaryWorkspace } from "../support.ts";

function commandLines(repositoryPath: string, worktreePath: string) {
	return {
		findRepository: `git -C ${repositoryPath} rev-parse --path-format=absolute --git-common-dir`,
		checkout: `git -C ${repositoryPath} twig new -b task ${worktreePath} HEAD`,
		checkouts: `git -C ${repositoryPath} worktree list --porcelain`,
		files: `git -C ${worktreePath} ls-files -z`,
		allow: "devenv allow",
		shell: "devenv shell -- true",
	};
}

function setup() {
	const { workspacePath, repositoryPath } = temporaryWorkspace();
	const worktreePath = join(workspacePath, "Worktrees", "Desktop", "task");

	return { workspacePath, repositoryPath, worktreePath, lines: commandLines(repositoryPath, worktreePath) };
}

describe("createWorktree", () => {
	test("creates the worktree, allows it and enters its shell once", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner, calls } = fakeRunner({
			[lines.findRepository]: success(`${repositoryPath}/.git\n`),
			[lines.checkout]: success(),
			[lines.checkouts]: success(`worktree ${repositoryPath}\nHEAD 0a1b\nbranch refs/heads/main\n`),
			[lines.files]: success("Cargo.toml\0"),
			[lines.allow]: success(),
			[lines.shell]: success(),
		});

		const result = await createWorktree(runner, repositoryPath, "task");

		expect(result.isOk() && result.value).toBe(worktreePath);
		expect(calls).toEqual([
			{ line: lines.findRepository, directory: repositoryPath },
			{ line: lines.checkout, directory: repositoryPath },
			{ line: lines.checkouts, directory: repositoryPath },
			{ line: lines.files, directory: worktreePath },
			{ line: lines.allow, directory: worktreePath },
			{ line: lines.shell, directory: worktreePath },
		]);
	});

	test("reports a directory outside a Git repository", async () => {
		const { repositoryPath, lines } = setup();
		const { runner, calls } = fakeRunner({ [lines.findRepository]: failure(128, "fatal: not a git repository") });

		const result = await createWorktree(runner, repositoryPath, "task");

		expect(result.isErr() && result.error._tag).toBe("RepositoryNotFound");
		expect(result.isErr() && result.error).toMatchObject({ exitCode: 128, output: "fatal: not a git repository" });
		expect(calls).toHaveLength(1);
	});

	test("refuses a repository whose parent folder is not the Jade workspace", async () => {
		const { workspacePath, repositoryPath } = temporaryWorkspace(false);
		const lines = commandLines(repositoryPath, join(workspacePath, "Worktrees", "Desktop", "task"));
		const { runner, calls } = fakeRunner({ [lines.findRepository]: success(`${repositoryPath}/.git\n`) });

		const result = await createWorktree(runner, repositoryPath, "task");

		expect(result.isErr() && result.error).toMatchObject({ _tag: "OutsideJadeWorkspace", workspacePath });
		expect(calls).toHaveLength(1);
	});

	test("stops when git twig cannot check out the branch", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner, calls } = fakeRunner({
			[lines.findRepository]: success(`${repositoryPath}/.git\n`),
			[lines.checkout]: failure(255, "fatal: a branch named 'task' already exists"),
		});

		const result = await createWorktree(runner, repositoryPath, "task");

		expect(result.isErr() && result.error).toMatchObject({ _tag: "WorktreeCheckoutFailed", worktreePath, branch: "task" });
		expect(calls).toHaveLength(2);
	});

	test("reports a failed devenv allow and skips the shell", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner, calls } = fakeRunner({
			[lines.findRepository]: success(`${repositoryPath}/.git\n`),
			[lines.checkout]: success(),
			[lines.allow]: failure(1, "allow failed"),
		});

		const result = await createWorktree(runner, repositoryPath, "task");

		expect(result.isErr() && result.error).toMatchObject({ _tag: "DevenvAllowFailed", worktreePath, exitCode: 1 });
		expect(calls.map((call) => call.line)).not.toContain(lines.shell);
	});

	test("reports a failed devenv shell", async () => {
		const { repositoryPath, worktreePath, lines } = setup();
		const { runner } = fakeRunner({
			[lines.findRepository]: success(`${repositoryPath}/.git\n`),
			[lines.checkout]: success(),
			[lines.allow]: success(),
			[lines.shell]: failure(1, "evaluation failed"),
		});

		const result = await createWorktree(runner, repositoryPath, "task");

		expect(result.isErr() && result.error).toMatchObject({ _tag: "DevenvShellFailed", output: "evaluation failed" });
	});

	test("reports a command that cannot start", async () => {
		const { repositoryPath, lines } = setup();
		const cause = new Error("spawn git ENOENT");
		const { runner } = fakeRunner({ [lines.findRepository]: cause });

		const result = await createWorktree(runner, repositoryPath, "task");

		expect(result.isErr() && result.error).toMatchObject({ _tag: "CommandNotStarted", command: "git", cause });
	});
});
