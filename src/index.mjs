import { assignContributors } from "./assign-contributors.mjs";
import { readConfig } from "./config.mjs";
import { createPullRequestClient } from "./github.mjs";
import { createLogger } from "./logger.mjs";

const logger = createLogger();

try {
	const config = await readConfig(process.env);
	await assignContributors(createPullRequestClient(config), logger);
} catch (error) {
	logger.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
}
