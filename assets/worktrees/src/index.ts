import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { registerWorktreeCommand } from "./pi/command.ts";
import { registerCreateTool, registerRemoveTool } from "./pi/tools/index.ts";

// Pi loads extensions through their default export.
// ast-grep-ignore: no-default-exports-typescript
export default function worktreesExtension(pi: ExtensionAPI): void {
	registerCreateTool(pi);
	registerRemoveTool(pi);
	registerWorktreeCommand(pi);
}
