import type { CommandRunner } from "../../src/utilities/process/index.ts";

import { dlopen } from "bun:ffi";
import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { alignTimes, copyBuilds, copySkills, rankSources } from "../../src/worktree/warm.ts";

const lockTime = new Date("2026-01-01T10:00:00Z");
const buildTime = new Date("2026-01-01T11:00:00Z");

function write(path: string, content: string, time = lockTime): void {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, content);
	utimesSync(path, time, time);
}

/** Makes a checkout that holds `builds` builds of one crate, the last of them at `lastBuild`. */
function checkout(options: { builds?: number; lastBuild?: Date; cargoLock?: string; devenvLock?: string } = {}): string {
	const folder = mkdtempSync(join(tmpdir(), "jade-warm-"));
	const crate = join(folder, "target", "debug", "build", "serde");

	write(join(folder, "Cargo.lock"), options.cargoLock ?? "crates");
	write(join(folder, "devenv.lock"), options.devenvLock ?? "tools");

	for (let build = 0; build < (options.builds ?? 0); build++)
		write(join(crate, `${build}`, "out", "libserde.rlib"), "library");

	if (existsSync(crate))
		utimesSync(crate, options.lastBuild ?? buildTime, options.lastBuild ?? buildTime);

	return folder;
}

const realRunner: CommandRunner = async (command, commandArguments, directory) => {
	const child = Bun.spawnSync([command, ...commandArguments], { cwd: directory });

	return { code: child.exitCode, stdout: child.stdout.toString(), stderr: child.stderr.toString() };
};

/** Answers git with these checkouts and files, and runs the copy for real. */
function runnerWith(checkouts: readonly string[], files: readonly string[]): CommandRunner {
	return (command, commandArguments, directory) => {
		if (commandArguments.includes("worktree"))
			return Promise.resolve({ code: 0, stdout: checkouts.map((path) => `worktree ${path}\n`).join("\n"), stderr: "" });

		if (commandArguments.includes("ls-files"))
			return Promise.resolve({ code: 0, stdout: files.map((file) => `${file}\0`).join(""), stderr: "" });

		return realRunner(command, commandArguments, directory);
	};
}

describe("rankSources", () => {
	test("puts the checkout with the most builds first", () => {
		const few = checkout({ builds: 1 });
		const many = checkout({ builds: 3 });

		expect(rankSources([few, many], checkout())).toEqual([many, few]);
	});

	test("leaves out other crates, other tools, no builds and the worktree itself", () => {
		const worktree = checkout({ builds: 2 });
		const others = [checkout({ builds: 2, cargoLock: "others" }), checkout({ builds: 2, devenvLock: "others" }), checkout(), worktree];

		expect(rankSources(others, worktree)).toEqual([]);
	});

	test("leaves out a checkout that built nothing since its crates changed", () => {
		expect(rankSources([checkout({ builds: 2, lastBuild: new Date("2026-01-01T09:00:00Z") })], checkout())).toEqual([]);
	});
});

describe("alignTimes", () => {
	test("keeps the time of a file that is the same, and not of one that is not or that holds the path of its checkout", () => {
		const source = checkout();
		const worktree = checkout();

		write(join(source, "same.rs"), "same", buildTime);
		write(join(worktree, "same.rs"), "same");
		write(join(source, "changed.rs"), "before");
		write(join(worktree, "changed.rs"), "after");
		write(join(worktree, "new.rs"), "new");
		write(join(source, "path.rs"), 'env!("CARGO_MANIFEST_DIR")');
		write(join(worktree, "path.rs"), 'env!("CARGO_MANIFEST_DIR")');

		const begin = Date.now();

		alignTimes(source, worktree, ["same.rs", "changed.rs", "new.rs", "path.rs", "deleted.rs"]);

		expect(statSync(join(worktree, "same.rs")).mtime).toEqual(buildTime);

		for (const file of ["changed.rs", "new.rs", "path.rs"])
			expect(statSync(join(worktree, file)).mtimeMs).toBeGreaterThanOrEqual(begin - 1);
	});
});

describe.if(process.platform === "darwin")("copyBuilds", () => {
	test("copies the builds with their times, without the installed application", async () => {
		const source = checkout({ builds: 1 });
		const worktree = checkout();
		const library = "target/debug/build/serde/0/out/libserde.rlib";

		write(join(source, "target", "install", "Jade.app"), "application");

		expect(await copyBuilds(runnerWith([source, worktree], ["Cargo.lock"]), source, worktree)).toBe(source);
		expect(readFileSync(join(worktree, library), "utf8")).toBe("library");
		expect(statSync(join(worktree, library)).mtime).toEqual(lockTime);
		expect(existsSync(join(worktree, "target", "install"))).toBe(false);
	});

	test("takes the next checkout while Cargo builds in the best one", async () => {
		const busy = checkout({ builds: 2 });
		const free = checkout({ builds: 1 });
		const worktree = checkout();
		const lock = join(busy, "target", "debug", ".cargo-lock");

		write(lock, "");

		const system = dlopen("/usr/lib/libSystem.B.dylib", { flock: { args: ["i32", "i32"], returns: "i32" } });

		expect(system.symbols.flock(openSync(lock, "r"), 2)).toBe(0);
		expect(await copyBuilds(runnerWith([busy, free], []), busy, worktree)).toBe(free);
	});

	test("leaves the worktree without builds when no checkout serves", async () => {
		const worktree = checkout();

		expect(await copyBuilds(runnerWith([checkout()], []), worktree, worktree)).toBeUndefined();
		expect(existsSync(join(worktree, "target"))).toBe(false);
	});
});

describe("copySkills", () => {
	test("copies the folders and leaves the links to the shell", () => {
		const source = checkout();
		const worktree = checkout();

		write(join(source, ".agents", "skills", "humanizer", "SKILL.md"), "skill");
		symlinkSync("/nix/store/jade-code", join(source, ".agents", "skills", "jade-code"));
		copySkills(source, worktree);

		expect(readFileSync(join(worktree, ".agents", "skills", "humanizer", "SKILL.md"), "utf8")).toBe("skill");
		expect(existsSync(join(worktree, ".agents", "skills", "jade-code"))).toBe(false);
	});
});
