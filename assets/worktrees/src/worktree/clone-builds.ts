// bun clone-builds.ts <target of a checkout> <target of a new worktree>
//
// Copies the build directory of Cargo on write: the copy takes about a second and no space, whatever its size. It is a
// program of its own because Pi runs in Node, which copies a folder file by file, and only Bun can call clonefile.
// It exits with an error, and copies nothing, while Cargo builds in the first one, and where macOS cannot copy on write.

import { dlopen } from "bun:ffi";
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const lockShared = 1;
const lockWithoutWaiting = 4;

// What application:install builds there is the release of the person.
const leftOut = new Set(["install"]);

// Cargo locks the folder of a profile, which is below that of the platform in a build for another one.
const lockNames = [".cargo-lock", ".cargo-build-lock", ".cargo-artifact-lock"];

const system = dlopen("/usr/lib/libSystem.B.dylib", {
	clonefile: { args: ["cstring", "cstring", "u32"], returns: "i32" },
	flock: { args: ["i32", "i32"], returns: "i32" },
}).symbols;

function text(value: string): Buffer {
	return Buffer.from(`${value}\0`);
}

/** The folders in `folder`, without those that are left out. */
function foldersIn(folder: string): string[] {
	return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
		entry.isDirectory() && !leftOut.has(entry.name) ? [join(folder, entry.name)] : [],
	);
}

/** Takes the locks that a build in `target` holds, so that none starts during the copy. */
function lockBuilds(target: string): number[] {
	const locks: number[] = [];

	for (const folder of foldersIn(target).flatMap((first) => [first, ...foldersIn(first)])) {
		for (const name of lockNames) {
			const path = join(folder, name);

			if (!existsSync(path))
				continue;

			const lock = openSync(path, "r");

			if (system.flock(lock, lockShared | lockWithoutWaiting) !== 0)
				throw new Error(`Cargo builds in ${target}`);

			locks.push(lock);
		}
	}

	return locks;
}

const [source, destination] = process.argv.slice(2);

if (source === undefined || destination === undefined)
	throw new Error("Usage: clone-builds.ts <target of a checkout> <target of a new worktree>");

const locks = lockBuilds(source);

mkdirSync(destination);

for (const name of readdirSync(source)) {
	if (leftOut.has(name))
		continue;

	if (system.clonefile(text(join(source, name)), text(join(destination, name)), 0) !== 0) {
		// Half of a build directory is worth nothing.
		rmSync(destination, { recursive: true, force: true });
		throw new Error(`macOS could not copy ${join(source, name)}`);
	}
}

for (const lock of locks)
	closeSync(lock);
