import assert from "node:assert/strict";
import { test } from "node:test";
import { createLogger } from "../src/logger.mjs";

function capture() {
	const lines = [];
	return { lines, logger: createLogger((line) => lines.push(line)) };
}

test("writes info as plain text", () => {
	const { lines, logger } = capture();
	logger.info("hello");
	assert.deepEqual(lines, ["hello"]);
});

test("writes warnings and errors as workflow commands", () => {
	const { lines, logger } = capture();
	logger.warning("careful");
	logger.error("broken");
	assert.deepEqual(lines, ["::warning::careful", "::error::broken"]);
});

test("does not let a message start another workflow command", () => {
	const { lines, logger } = capture();
	logger.error("100%\r\n::add-mask::x");
	assert.deepEqual(lines, ["::error::100%25%0D%0A::add-mask::x"]);
});
