// Use JSON.stringify for its usual handling of arrays, objects and toJSON.
// Reserve an escaped string prefix so BigInts can be written as decimal JSON
// numbers even in browsers without JSON.rawJSON.
const BIGINT_PREFIX = '\0bigint:';
const ESCAPED_PREFIX = JSON.stringify(BIGINT_PREFIX).slice(1, -1);
const JSON_STRING = /"(?:[^"\\]|\\.)*":?/g;

export function stringifyJsValue(value: unknown, space?: number) {
	let hasBigInt = false;
	let escapedString = false;
	const json = JSON.stringify(
		value,
		(_key, item: unknown) => {
			if (typeof item === 'bigint') {
				hasBigInt = true;
				return BIGINT_PREFIX + item.toString();
			}
			if (typeof item === 'string' && item.startsWith(BIGINT_PREFIX)) {
				escapedString = true;
				return BIGINT_PREFIX + item;
			}
			return item;
		},
		space
	);
	if (!hasBigInt && !escapedString) return { hasBigInt, json };
	return {
		hasBigInt,
		json: json?.replace(JSON_STRING, (token) => {
			// A string immediately followed by a colon is a property name.
			if (!token.endsWith('"') || !token.startsWith('"' + ESCAPED_PREFIX)) return token;
			const rest = token.slice(ESCAPED_PREFIX.length + 1);
			if (rest.startsWith(ESCAPED_PREFIX)) return '"' + rest;
			return rest.slice(0, -1);
		})
	};
}
