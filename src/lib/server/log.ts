type Level = 'info' | 'warn' | 'error';

// Log terstruktur satu baris JSON ke stderr; console dilarang oleh lint.
export function log(level: Level, message: string, context: Record<string, unknown> = {}) {
	const entry = { time: new Date().toISOString(), level, message, ...context };
	process.stderr.write(`${JSON.stringify(entry, serializeError)}\n`);
}

function serializeError(_key: string, value: unknown) {
	if (!(value instanceof Error)) return value;
	return { name: value.name, message: value.message, stack: value.stack, cause: value.cause };
}
