import assert from "node:assert/strict";
import { test } from "node:test";
import { assignContributors } from "../src/assign-contributors.mjs";

async function run({
	authors,
	assignees = [],
	commitCount,
	unassignable = [],
}) {
	const commits = authors.map((login, i) => ({
		sha: `${i}`.repeat(40),
		author: login && { login, type: "User" },
	}));
	const calls = [];
	const logs = { info: [], warning: [], error: [] };
	await assignContributors(
		{
			getPullRequest: async () => ({
				assignees,
				commitCount: commitCount ?? commits.length,
			}),
			listCommits: async () => commits,
			addAssignees: async (logins) => {
				calls.push(logins);
				return [
					...assignees,
					...logins.filter((login) => !unassignable.includes(login)),
				];
			},
		},
		{
			info: (message) => logs.info.push(message),
			warning: (message) => logs.warning.push(message),
			error: (message) => logs.error.push(message),
		},
	);
	return { calls, logs };
}

const users = (count, prefix = "user") =>
	Array.from({ length: count }, (_, i) => `${prefix}${i}`);

test("adds only the missing authors", async () => {
	const { calls, logs } = await run({
		authors: ["alice", "bob"],
		assignees: ["alice", "reviewer"],
	});
	assert.deepEqual(calls, [["bob"]]);
	assert.deepEqual(logs, { info: ["Added: bob"], warning: [], error: [] });
});

test("does nothing when all authors are assignees", async () => {
	const { calls, logs } = await run({
		authors: ["alice"],
		assignees: ["alice"],
	});
	assert.deepEqual(calls, []);
	assert.deepEqual(logs.info, ["No new assignees to add."]);
});

test("logs commits without a GitHub account", async () => {
	const { calls, logs } = await run({ authors: [null] });
	assert.deepEqual(calls, []);
	assert.match(logs.info[0], /^Skipped commit 0000000:/);
});

test("warns about users that GitHub did not add", async () => {
	const { logs } = await run({
		authors: ["alice", "outsider"],
		unassignable: ["outsider"],
	});
	assert.deepEqual(logs.info, ["Added: alice"]);
	assert.deepEqual(logs.warning, [
		"GitHub cannot assign these users: outsider",
	]);
});

test("adds authors up to the limit of 10", async () => {
	const { calls, logs } = await run({
		authors: users(4),
		assignees: users(8, "old"),
	});
	assert.deepEqual(calls, [["user0", "user1"]]);
	assert.match(logs.warning[0], /Not added: user2, user3$/);
});

test("does not call GitHub when there is no free slot", async () => {
	const { calls, logs } = await run({
		authors: ["alice"],
		assignees: users(10, "old"),
	});
	assert.deepEqual(calls, []);
	assert.match(logs.warning[0], /Not added: alice$/);
});

test("warns only when there are more than 250 commits", async () => {
	const atLimit = await run({ authors: ["alice"], commitCount: 250 });
	assert.deepEqual(atLimit.logs.warning, []);

	const overLimit = await run({ authors: ["alice"], commitCount: 251 });
	assert.match(overLimit.logs.warning[0], /has 251 commits/);
	assert.deepEqual(overLimit.calls, [["alice"]]);
});
