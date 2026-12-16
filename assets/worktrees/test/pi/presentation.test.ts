import { describe, expect, test } from "bun:test";

import { describeError, describeRemoval } from "../../src/pi/presentation.ts";
import { CommandNotStarted } from "../../src/utilities/process/index.ts";
import { DevenvShellFailed, OutsideJadeWorkspace, WorktreeHasLocalFiles } from "../../src/worktree/index.ts";

describe("describeError", () => {
	test("appends the command output", () => {
		const error = new DevenvShellFailed({ worktreePath: "/jade/Worktrees/Desktop/task", exitCode: 1, output: "boom" });

		expect(describeError(error)).toBe(`${error.message}\n\nboom`);
	});

	test("lists the files that would be lost", () => {
		const error = new WorktreeHasLocalFiles({ worktreePath: "/jade/task", entries: ["?? a.md", " M b.rs"] });

		expect(describeError(error)).toEndWith("\n\n?? a.md\n M b.rs");
	});

	test("includes the cause of a command that did not start", () => {
		const error = new CommandNotStarted({ command: "git", directory: "/jade", cause: new Error("spawn git ENOENT") });

		expect(describeError(error)).toContain("spawn git ENOENT");
	});

	test("uses the message alone when there is no output", () => {
		const error = new OutsideJadeWorkspace({ repositoryPath: "/other/Desktop", workspacePath: "/other" });

		expect(describeError(error)).toBe(error.message);
	});
});

describe("describeRemoval", () => {
	test("mentions a permission entry left by a failed revoke", () => {
		expect(describeRemoval("/jade/task", "removedWithoutRevoke")).toContain("devenv revoke failed");
	});
});
