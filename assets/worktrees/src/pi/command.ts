import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { resolve } from "node:path";

import { createWorktree, removeWorktree } from "../worktree/index.ts";
import { describeError, describeRemoval } from "./presentation.ts";
import { piRunner } from "./runner.ts";

const subcommands = [
	{ value: "create", label: "create <name> [repository]", description: "Create a worktree for a task" },
	{ value: "remove", label: "remove <path>", description: "Remove a worktree when nothing would be lost" },
];

/** Registers `/worktree create <name> [repository]` and `/worktree remove <path>`. */
export function registerWorktreeCommand(pi: ExtensionAPI): void {
	pi.registerCommand("worktree", {
		description: "Create or remove a worktree in the Jade workspace",
		getArgumentCompletions(prefix) {
			const items = subcommands.filter((item) => item.value.startsWith(prefix));

			return items.length > 0 ? items : null;
		},
		async handler(text, context) {
			const [subcommand, first, second] = text.trim().split(/\s+/);

			if (subcommand === "create" && first !== undefined) {
				context.ui.setStatus("worktrees", `Creating worktree ${first}`);
				const result = await createWorktree(piRunner(pi), resolve(context.cwd, second ?? "."), first);

				context.ui.setStatus("worktrees", undefined);
				result.match({
					ok: (path) => context.ui.notify(`Created the worktree at ${path}`, "info"),
					err: (error) => context.ui.notify(describeError(error), "error"),
				});

				return;
			}

			if (subcommand === "remove" && first !== undefined) {
				const path = resolve(context.cwd, first);

				context.ui.setStatus("worktrees", `Removing worktree ${path}`);
				const result = await removeWorktree(piRunner(pi), path, async () => true);

				context.ui.setStatus("worktrees", undefined);
				result.match({
					ok: (outcome) => context.ui.notify(describeRemoval(path, outcome), "info"),
					err: (error) => context.ui.notify(describeError(error), "error"),
				});

				return;
			}

			context.ui.notify("Usage: /worktree create <name> [repository] or /worktree remove <path>", "warning");
		},
	});
}
