import type { ToolResult } from "./result.ts";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { Static } from "typebox";

import { resolve } from "node:path";

import { Type } from "typebox";

import { createWorktree } from "../../worktree/index.ts";
import { describeError } from "../presentation.ts";
import { piRunner } from "../runner.ts";

const createOutputSchema = Type.Object({
	path: Type.Optional(Type.String({ description: "Path of the created worktree" })),
	error: Type.Optional(Type.String({ description: "Tag of the failure, when the worktree was not created" })),
});

export function registerCreateTool(pi: ExtensionAPI): void {
	pi.registerTool({
		name: "worktree_create",
		label: "Create worktree",
		description: [
			"Create a worktree for a task in the Jade workspace, at Worktrees/<repository>/<name>, on a new branch <name> from the repository's HEAD.",
			"It runs git twig new, copies on write the builds of another checkout that has the same crates and tools, and runs devenv allow and devenv shell once, so the worktree gets its generated files and skills.",
			"Returns the path of the worktree.",
		].join(" "),
		promptSnippet: "Create a worktree for a task in the Jade workspace",
		promptGuidelines: [
			"Use worktree_create to create worktrees in the Jade workspace instead of git worktree add or git twig new.",
		],
		outputSchema: createOutputSchema,
		parameters: Type.Object({
			name: Type.String({ description: "Name of the branch and of the worktree folder" }),
			repository: Type.Optional(
				Type.String({
					description:
						"A directory inside the repository to branch from, relative to the working directory, such as Host. Defaults to the working directory.",
				}),
			),
		}),
		async execute(_toolCallIdentifier, parameters, signal, _onUpdate, context) {
			const repository = resolve(context.cwd, parameters.repository ?? ".");
			const result = await createWorktree(piRunner(pi, signal), repository, parameters.name);

			return result.match<ToolResult<Static<typeof createOutputSchema>, undefined>>({
				ok: (path) => ({
					content: [{ type: "text", text: `Created the worktree at ${path}` }],
					structuredContent: { path },
					details: undefined,
				}),
				err: (error) => ({
					content: [{ type: "text", text: describeError(error) }],
					structuredContent: { error: error._tag },
					details: undefined,
					isError: true,
				}),
			});
		},
	});
}
