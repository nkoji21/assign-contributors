import assert from "node:assert/strict";
import { test } from "node:test";
import { createPullRequestClient } from "../src/github.mjs";

function setup(t, respond) {
	const requests = [];
	t.mock.method(globalThis, "fetch", async (url, options) => {
		requests.push({ url: String(url), ...options });
		return respond(new URL(url));
	});
	const client = createPullRequestClient({
		token: "secret",
		apiUrl: "https://api.example.com",
		repository: "octo/repo",
		pullNumber: 7,
	});
	return { client, requests };
}

const commits = (count) =>
	Array.from({ length: count }, (_, i) => ({ sha: String(i), author: null }));

test("gets the assignees and the commit count", async (t) => {
	const { client, requests } = setup(t, () =>
		Response.json({ assignees: [{ login: "alice" }], commits: 3 }),
	);
	assert.deepEqual(await client.getPullRequest(), {
		assignees: ["alice"],
		commitCount: 3,
	});
	assert.equal(
		requests[0].url,
		"https://api.example.com/repos/octo/repo/pulls/7",
	);
	assert.equal(requests[0].headers.Authorization, "Bearer secret");
});

for (const { total, pages } of [
	{ total: 0, pages: 1 },
	{ total: 99, pages: 1 },
	{ total: 100, pages: 2 },
	{ total: 101, pages: 2 },
	{ total: 250, pages: 3 },
]) {
	test(`reads ${total} commits in ${pages} page(s)`, async (t) => {
		const all = commits(total);
		const { client, requests } = setup(t, (url) => {
			const page = Number(url.searchParams.get("page"));
			return Response.json(all.slice((page - 1) * 100, page * 100));
		});
		assert.deepEqual(await client.listCommits(), all);
		assert.equal(requests.length, pages);
	});
}

test("stops at the last page even if GitHub returns more commits", async (t) => {
	const { client, requests } = setup(t, () => Response.json(commits(100)));
	await client.listCommits();
	assert.equal(requests.length, 3);
});

test("adds assignees and returns the new list", async (t) => {
	const { client, requests } = setup(t, () =>
		Response.json(
			{ assignees: [{ login: "alice" }, { login: "bob" }] },
			{ status: 201 },
		),
	);
	assert.deepEqual(await client.addAssignees(["bob"]), ["alice", "bob"]);
	assert.equal(requests[0].method, "POST");
	assert.equal(
		requests[0].url,
		"https://api.example.com/repos/octo/repo/issues/7/assignees",
	);
	assert.deepEqual(JSON.parse(requests[0].body), { assignees: ["bob"] });
});

test("explains a permission error without showing the token", async (t) => {
	const { client } = setup(t, () =>
		Response.json(
			{ message: "Resource not accessible by integration" },
			{ status: 403 },
		),
	);
	await assert.rejects(client.addAssignees(["bob"]), (error) => {
		assert.match(
			error.message,
			/403 \(Resource not accessible by integration\)/,
		);
		assert.match(error.message, /pull-requests: write/);
		assert.doesNotMatch(error.message, /secret/);
		return true;
	});
});

test("handles an error that is not JSON", async (t) => {
	const { client } = setup(
		t,
		() => new Response("<html>", { status: 502, statusText: "Bad Gateway" }),
	);
	await assert.rejects(
		client.getPullRequest(),
		/returned 502 \(Bad Gateway\)\.$/,
	);
});

for (const { name, error, reason } of [
	{
		name: "a connection error",
		error: new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } }),
		reason: "ECONNREFUSED",
	},
	{
		name: "a connection error without a code",
		error: new TypeError("fetch failed", { cause: new Error("bad port") }),
		reason: "bad port",
	},
	{
		name: "a timeout",
		error: new DOMException("The operation timed out", "TimeoutError"),
		reason: "The operation timed out",
	},
]) {
	test(`shows the request and the reason for ${name}`, async (t) => {
		const { client } = setup(t, () => {
			throw error;
		});
		await assert.rejects(client.addAssignees(["bob"]), {
			message: `GitHub API error: POST /issues/7/assignees failed (${reason}).`,
			cause: error,
		});
	});
}
