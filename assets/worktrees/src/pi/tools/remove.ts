import type { ToolResult } from "./result.ts";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { Static } from "typebox";

import { resolve } from "node:path";

import { Type } from "typebox";

import { removeWorktree } from "../../worktree/index.ts";
import { describeError, describeRemoval } from "../presentation.ts";
import { piRunner } from "../runner.ts";

const removeOutputSchema = Type.Object({
	path: Type.String({ description: "Absolute path of the worktree" }),
	outcome: Type.Optional(
		Type.Union([Type.Literal("removed"), Type.Literal("removedWithoutRevoke"), Type.Literal("alreadyAbsent")]),
	),
	error: Type.Optional(Type.String({ description: "Tag of the failure, when the worktree was kept" })),
});

export function registerRemoveTool(pi: ExtensionAPI): void {
	pi.registerTool({
		name: "worktree_remove",
		label: "Remove worktree",
		description: [
			"Remove a worktree of the Jade workspace and keep its branch.",
			"It refuses, and keeps the directory, when the worktree has uncommitted or untracked files, ignored files other than devenv caches, generated files, installed packages and build directories, or commits that are neither merged nor pushed.",
			"It asks nobody when every commit is merged, which is when its patch is on main or it went into a merged pull request. So a worktree without commits of its own goes too. When commits are only pushed, the user confirms the removal if Pi runs interactively.",
		].join(" "),
		promptSnippet: "Remove a worktree of the Jade workspace when nothing would be lost",
		promptGuidelines: [
			"Use worktree_remove to remove worktrees in the Jade workspace instead of git worktree remove or git twig remove.",
		],
		outputSchema: removeOutputSchema,
		parameters: Type.Object({
			path: Type.String({ description: "Path of the worktree, relative to the working directory" }),
		}),
		async execute(_toolCallIdentifier, parameters, signal, _onUpdate, context) {
			const path = resolve(context.cwd, parameters.path.replace(/^@/, ""));

			const result = await removeWorktree(
				piRunner(pi, signal),
				path,
				async () => !context.hasUI || context.ui.confirm("Remove a worktree whose commits are not merged?", path),
			);

			return result.match<ToolResult<Static<typeof removeOutputSchema>, { path: string }>>({
				ok: (outcome) => ({
					content: [{ type: "text", text: describeRemoval(path, outcome) }],
					structuredContent: { path, outcome },
					details: { path },
				}),
				err: (error) => ({
					content: [{ type: "text", text: describeError(error) }],
					structuredContent: { path, error: error._tag },
					details: { path },
					isError: true,
				}),
			});
		},
	});
}
