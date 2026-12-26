import type { CommandRunner } from "../utilities/process/index.ts";

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { runCommand } from "../utilities/process/index.ts";

const cloneBuilds = fileURLToPath(new URL("./clone-builds.ts", import.meta.url));

function hasSameContent(first: string, second: string): boolean {
	return existsSync(first) && existsSync(second) && readFileSync(first).equals(readFileSync(second));
}

/**
 * How many builds of a crate the debug profile of `checkout` holds, which tells how much of the work was done there.
 * None when nothing was built there since its Cargo.lock changed: such builds are of other versions and features.
 */
function countBuilds(checkout: string): number {
	const folder = join(checkout, "target", "debug", "build");
	const lock = join(checkout, "Cargo.lock");

	if (!existsSync(folder) || !existsSync(lock))
		return 0;

	const crates = readdirSync(folder).map((name) => join(folder, name));
	const lastBuild = crates.reduce((latest, crate) => Math.max(latest, statSync(crate).mtimeMs), 0);

	if (lastBuild < statSync(lock).mtimeMs)
		return 0;

	return crates.reduce((count, crate) => count + readdirSync(crate).length, 0);
}

/**
 * Orders the checkouts whose builds a new worktree can begin with, the best first. Only those with the same compiler and
 * the same crates serve, which the two lock files pin. The builds of others would only take their place on the disk.
 */
export function rankSources(checkouts: readonly string[], worktreePath: string): string[] {
	const sources = checkouts.flatMap((checkout) => {
		const isSource =
			checkout !== worktreePath &&
			hasSameContent(join(checkout, "devenv.lock"), join(worktreePath, "devenv.lock")) &&
			hasSameContent(join(checkout, "Cargo.lock"), join(worktreePath, "Cargo.lock"));
		const builds = isSource ? countBuilds(checkout) : 0;

		return builds > 0 ? [{ checkout, builds }] : [];
	});

	return sources.sort((first, second) => second.builds - first.builds).map(({ checkout }) => checkout);
}

// The variables with which Cargo gives a crate the path of its folder, or of one in target. The path stays in the program
// or in the output of the build script, and Cargo does not see that it is that of another checkout.
const readsPathOfCheckout = /\b(CARGO_BIN_EXE_|CARGO_MANIFEST_|CARGO_TARGET_TMPDIR|OUT_DIR)/;

function holdsPathOfCheckout(path: string): boolean {
	return path.endsWith(".rs") && readsPathOfCheckout.test(readFileSync(path, "utf8"));
}

/**
 * Makes the times of the files in `worktreePath` say what changed since the builds of `source`. Cargo compiles a crate
 * again when one of its files is newer than its last build. So a file that is the same in both gets the time that it has
 * in `source`. The time of now goes to every other one, and to those that keep the path of their checkout in what they
 * build, such as a test that looks for its data there.
 */
export function alignTimes(source: string, worktreePath: string, files: readonly string[]): void {
	const now = new Date();

	for (const file of files) {
		const path = join(worktreePath, file);

		if (!existsSync(path) || !lstatSync(path).isFile())
			continue;

		const original = join(source, file);

		// Node reads the time with a fraction of a millisecond and does not write all of it. A later time is the safe one.
		const isKnown = hasSameContent(original, path) && !holdsPathOfCheckout(path);
		const time = isKnown ? new Date(Math.ceil(statSync(original).mtimeMs)) : now;

		utimesSync(path, time, time);
	}
}

/**
 * Gives a new worktree the builds of another checkout of its repository, copied on write, and returns that checkout.
 * Without one that serves, it returns nothing, and Cargo builds everything, as in any new checkout.
 */
export async function copyBuilds(
	runner: CommandRunner,
	repositoryPath: string,
	worktreePath: string,
): Promise<string | undefined> {
	const list = await runCommand(runner, "git", ["-C", repositoryPath, "worktree", "list", "--porcelain"], repositoryPath);
	const tracked = await runCommand(runner, "git", ["-C", worktreePath, "ls-files", "-z"], worktreePath);

	if (list.isErr() || list.value.code !== 0 || tracked.isErr() || tracked.value.code !== 0)
		return undefined;

	const prefix = "worktree ";
	const checkouts = list.value.stdout
		.split("\n")
		.flatMap((line) => (line.startsWith(prefix) ? [line.slice(prefix.length)] : []));

	for (const source of rankSources(checkouts, worktreePath)) {
		const copy = await runCommand(
			runner,
			"bun",
			[cloneBuilds, join(source, "target"), join(worktreePath, "target")],
			worktreePath,
		);

		if (copy.isOk() && copy.value.code === 0) {
			alignTimes(source, worktreePath, tracked.value.stdout.split("\0").filter((file) => file !== ""));

			return source;
		}
	}

	return undefined;
}

/**
 * Copies the skills from outside that the repository has. The shell would fetch each missing one, and that writes
 * skills-lock.json, a change that nobody made and that keeps the worktree from being removed. The skills of the project
 * are links, which the shell makes.
 */
export function copySkills(repositoryPath: string, worktreePath: string): void {
	const source = join(repositoryPath, ".agents", "skills");
	const destination = join(worktreePath, ".agents", "skills");

	if (!existsSync(source))
		return;

	mkdirSync(destination, { recursive: true });

	for (const entry of readdirSync(source, { withFileTypes: true })) {
		if (entry.isDirectory() && !existsSync(join(destination, entry.name)))
			cpSync(join(source, entry.name), join(destination, entry.name), { recursive: true });
	}
}
