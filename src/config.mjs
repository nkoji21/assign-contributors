import { readFile } from "node:fs/promises";

export async function readConfig(env) {
	const token = required(env, "INPUT_TOKEN");
	const apiUrl = required(env, "GITHUB_API_URL");
	const repository = required(env, "GITHUB_REPOSITORY");
	const event = JSON.parse(
		await readFile(required(env, "GITHUB_EVENT_PATH"), "utf8"),
	);

	const pullNumber = event.pull_request?.number;
	if (!Number.isInteger(pullNumber)) {
		throw new Error(
			"This event has no pull request. Use the pull_request event.",
		);
	}

	return { token, apiUrl, repository, pullNumber };
}

function required(env, name) {
	const value = env[name];
	if (!value) throw new Error(`${name} is not set.`);
	return value;
}
