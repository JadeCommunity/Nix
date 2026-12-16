/** The result shape of the worktree tools: text for the model, structured output for codemode scripts. */
export type ToolResult<Output, Details> = {
	content: { type: "text"; text: string }[];
	structuredContent: Output;
	details: Details;
	isError?: boolean;
};
