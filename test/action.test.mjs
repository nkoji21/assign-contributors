import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);

async function runAction(t, handler, headRepo = "octo/repo") {
	const requests = [];
	const server = createServer(async (request, response) => {
		const body = await text(request);
		const call = `${request.method} ${request.url}`;
		requests.push({ call, body });
		const { status = 200, json } = handler(call);
		response.writeHead(status, { "Content-Type": "application/json" });
		response.end(JSON.stringify(json));
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	t.after(() => server.close());

	const directory = await mkdtemp(join(tmpdir(), "assign-contributors-"));
	t.after(() => rm(directory, { recursive: true }));
	const eventPath = join(directory, "event.json");
	const event = {
		pull_request: {
			number: 7,
			head: { repo: { full_name: headRepo } },
			base: { repo: { full_name: "octo/repo" } },
		},
	};
	await writeFile(eventPath, JSON.stringify(event));

	const metadata = await readFile(new URL("action.yml", root), "utf8");
	const main = metadata.match(/^ {2}main: (.+)$/m)[1];
	const child = spawn(process.execPath, [fileURLToPath(new URL(main, root))], {
		cwd: directory,
		env: {
			INPUT_TOKEN: "secret",
			GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`,
			GITHUB_REPOSITORY: "octo/repo",
			GITHUB_EVENT_PATH: eventPath,
		},
	});
	const [stdout, stderr, [exitCode]] = await Promise.all([
		text(child.stdout),
		text(child.stderr),
		once(child, "close"),
	]);
	return { requests, stdout, stderr, exitCode };
}

const pull = "GET /repos/octo/repo/pulls/7";
const commits = `${pull}/commits?per_page=100&page=1`;
const assign = "POST /repos/octo/repo/issues/7/assignees";

test("assigns the commit authors", async (t) => {
	const replies = {
		[pull]: { json: { assignees: [{ login: "alice" }], commits: 2 } },
		[commits]: {
			json: [
				{ sha: "a", author: { login: "alice", type: "User" } },
				{ sha: "b", author: { login: "bob", type: "User" } },
			],
		},
		[assign]: {
			status: 201,
			json: { assignees: [{ login: "alice" }, { login: "bob" }] },
		},
	};
	const result = await runAction(t, (call) => replies[call]);

	assert.equal(result.stderr, "");
	assert.equal(result.stdout, "Added: bob\n");
	assert.equal(result.exitCode, 0);
	assert.deepEqual(result.requests.at(-1), {
		call: assign,
		body: '{"assignees":["bob"]}',
	});
});

test("fails the job when GitHub returns an error", async (t) => {
	const result = await runAction(t, () => ({
		status: 403,
		json: { message: "Forbidden" },
	}));

	assert.equal(result.exitCode, 1);
	assert.match(
		result.stdout,
		/^::error::GitHub API error: .* 403 \(Forbidden\)/,
	);
	assert.doesNotMatch(result.stdout + result.stderr, /secret/);
});

test("does not call GitHub for a pull request from a fork", async (t) => {
	const result = await runAction(t, () => ({ json: {} }), "someone/repo");

	assert.equal(result.exitCode, 1);
	assert.match(result.stdout, /^::error::.*forks are not supported/);
	assert.deepEqual(result.requests, []);
});
