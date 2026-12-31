export function findAuthors(commits) {
	const authors = new Set();
	const unlinkedCommits = [];

	for (const { sha, author } of commits) {
		if (!author?.login) {
			unlinkedCommits.push(sha);
		} else if (author.type !== "Bot") {
			authors.add(author.login);
		}
	}

	return { authors: [...authors], unlinkedCommits };
}
