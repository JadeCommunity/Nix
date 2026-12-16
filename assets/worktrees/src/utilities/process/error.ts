import { TaggedError } from "better-result";

export class CommandNotStarted extends TaggedError("CommandNotStarted")<{
	command: string;
	directory: string;
	message: string;
	cause: unknown;
}> {
	constructor(properties: { command: string; directory: string; cause: unknown }) {
		super({
			...properties,
			message: `Could not start ${properties.command} in ${properties.directory}. Check that ${properties.command} is installed and that the directory exists.`,
		});
	}
}
