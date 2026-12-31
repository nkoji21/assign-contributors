const TIMEOUT_MS = 10_000;

// https://docs.github.com/en/rest/pulls/pulls#list-commits-on-a-pull-request
const PAGE_SIZE = 100;
export const MAX_COMMITS = 250;

export function createPullRequestClient({
	token,
	apiUrl,
	repository,
	pullNumber,
}) {
	const repoUrl = `${apiUrl}/repos/${repository}`;

	async function request(method, path, body) {
		const response = await fetch(`${repoUrl}${path}`, {
			method,
			headers: {
				Accept: "application/vnd.github+json",
				Authorization: `Bearer ${token}`,
				"User-Agent": "assign-contributors",
				"X-GitHub-Api-Version": "2022-11-28",
				...(body && { "Content-Type": "application/json" }),
			},
			body: body && JSON.stringify(body),
			signal: AbortSignal.timeout(TIMEOUT_MS),
		}).catch((error) => {
			const reason = error.cause?.code ?? error.cause?.message ?? error.message;
			throw new Error(
				`GitHub API error: ${method} ${path} failed (${reason}).`,
				{
					cause: error,
				},
			);
		});
		if (!response.ok) {
			throw new Error(await describeFailure(method, path, response));
		}
		return response.json();
	}

	return {
		async getPullRequest() {
			const pull = await request("GET", `/pulls/${pullNumber}`);
			return { assignees: toLogins(pull.assignees), commitCount: pull.commits };
		},

		async listCommits() {
			const commits = [];
			const lastPage = Math.ceil(MAX_COMMITS / PAGE_SIZE);
			for (let page = 1; page <= lastPage; page++) {
				const items = await request(
					"GET",
					`/pulls/${pullNumber}/commits?per_page=${PAGE_SIZE}&page=${page}`,
				);
				commits.push(...items);
				if (items.length < PAGE_SIZE) break;
			}
			return commits;
		},

		async addAssignees(logins) {
			const issue = await request("POST", `/issues/${pullNumber}/assignees`, {
				assignees: logins,
			});
			return toLogins(issue.assignees);
		},
	};
}

function toLogins(users) {
	return users.map((user) => user.login);
}

async function describeFailure(method, path, response) {
	const body = await response.json().catch(() => null);
	const reason = body?.message ?? response.statusText;
	const hint =
		response.status === 403
			? ' Check that the job has "pull-requests: write".'
			: "";
	return `GitHub API error: ${method} ${path} returned ${response.status} (${reason}).${hint}`;
}
