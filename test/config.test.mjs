import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { readConfig } from "../src/config.mjs";

let directory;
before(async () => {
	directory = await mkdtemp(join(tmpdir(), "assign-contributors-"));
});
after(() => rm(directory, { recursive: true }));

async function envFor(event) {
	const path = join(directory, "event.json");
	await writeFile(path, JSON.stringify(event));
	return {
		INPUT_TOKEN: "secret",
		GITHUB_API_URL: "https://api.github.com",
		GITHUB_REPOSITORY: "octo/repo",
		GITHUB_EVENT_PATH: path,
	};
}

test("reads the runner settings", async () => {
	assert.deepEqual(
		await readConfig(await envFor({ pull_request: { number: 7 } })),
		{
			token: "secret",
			apiUrl: "https://api.github.com",
			repository: "octo/repo",
			pullNumber: 7,
		},
	);
});

test("fails when the event has no pull request", async () => {
	await assert.rejects(readConfig(await envFor({})), /no pull request/);
});

for (const name of [
	"INPUT_TOKEN",
	"GITHUB_API_URL",
	"GITHUB_REPOSITORY",
	"GITHUB_EVENT_PATH",
]) {
	test(`fails when ${name} is missing`, async () => {
		const env = await envFor({ pull_request: { number: 7 } });
		await assert.rejects(readConfig({ ...env, [name]: "" }), {
			message: `${name} is not set.`,
		});
	});
}
