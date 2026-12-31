export function createLogger(write = console.log) {
	return {
		info: (message) => write(message),
		warning: (message) => write(`::warning::${toSingleLine(message)}`),
		error: (message) => write(`::error::${toSingleLine(message)}`),
	};
}

function toSingleLine(message) {
	return message
		.replaceAll("%", "%25")
		.replaceAll("\r", "%0D")
		.replaceAll("\n", "%0A");
}
