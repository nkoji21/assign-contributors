import { findAuthors } from "./authors.mjs";
import { MAX_COMMITS } from "./github.mjs";

// https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/assigning-issues-and-pull-requests-to-other-github-users
const MAX_ASSIGNEES = 10;

export async function assignContributors(client, logger) {
	const [{ assignees, commitCount }, commits] = await Promise.all([
		client.getPullRequest(),
		client.listCommits(),
	]);

	if (commitCount > MAX_COMMITS) {
		logger.warning(
			`This pull request has ${commitCount} commits. Only ${MAX_COMMITS} commits were checked.`,
		);
	}

	const { authors, unlinkedCommits } = findAuthors(commits);
	for (const sha of unlinkedCommits) {
		logger.info(`Skipped commit ${sha.slice(0, 7)}: no GitHub account.`);
	}

	const missing = authors.filter((author) => !assignees.includes(author));
	if (missing.length === 0) {
		logger.info("No new assignees to add.");
		return;
	}

	const freeSlots = Math.max(0, MAX_ASSIGNEES - assignees.length);
	const targets = missing.slice(0, freeSlots);
	const overLimit = missing.slice(freeSlots);
	if (overLimit.length > 0) {
		logger.warning(
			`A pull request can have ${MAX_ASSIGNEES} assignees. Not added: ${overLimit.join(", ")}`,
		);
	}
	if (targets.length === 0) return;

	const updated = await client.addAssignees(targets);
	const added = targets.filter((login) => updated.includes(login));
	const ignored = targets.filter((login) => !updated.includes(login));
	if (added.length > 0) logger.info(`Added: ${added.join(", ")}`);
	if (ignored.length > 0) {
		logger.warning(`GitHub cannot assign these users: ${ignored.join(", ")}`);
	}
}
