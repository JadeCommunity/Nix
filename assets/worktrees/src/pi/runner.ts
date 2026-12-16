import type { CommandRunner } from "../utilities/process/index.ts";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** Runs commands through Pi, which stops them when `signal` aborts. */
export function piRunner(pi: ExtensionAPI, signal?: AbortSignal): CommandRunner {
	return (command, commandArguments, directory) => pi.exec(command, [...commandArguments], { cwd: directory, signal });
}
