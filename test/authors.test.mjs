import assert from "node:assert/strict";
import { test } from "node:test";
import { findAuthors } from "../src/authors.mjs";

const commit = (sha, login, type = "User") => ({
	sha,
	author: { login, type },
});

test("returns each author once, in commit order", () => {
	const commits = [
		commit("1", "bob"),
		commit("2", "alice"),
		commit("3", "bob"),
	];
	assert.deepEqual(findAuthors(commits).authors, ["bob", "alice"]);
});

test("skips bots", () => {
	const commits = [commit("1", "dependabot[bot]", "Bot"), commit("2", "alice")];
	assert.deepEqual(findAuthors(commits), {
		authors: ["alice"],
		unlinkedCommits: [],
	});
});

test("reports commits without a GitHub account", () => {
	const commits = [
		{ sha: "1", author: null },
		{ sha: "2", author: {} },
		commit("3", "alice"),
	];
	assert.deepEqual(findAuthors(commits), {
		authors: ["alice"],
		unlinkedCommits: ["1", "2"],
	});
});

test("returns nothing for no commits", () => {
	assert.deepEqual(findAuthors([]), { authors: [], unlinkedCommits: [] });
});
