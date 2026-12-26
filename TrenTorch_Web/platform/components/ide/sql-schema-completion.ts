import { SQLite, type SQLNamespace } from '@codemirror/lang-sql';
import type { SyntaxNode } from '@lezer/common';

const tableConstraints = new Set(['CONSTRAINT', 'PRIMARY', 'UNIQUE', 'CHECK', 'FOREIGN']);

function identifier(source: string, node: SyntaxNode): string | null {
	const text = source.slice(node.from, node.to);
	if (/^[\p{ID_Start}_][\p{ID_Continue}$]*$/u.test(text)) return text;
	if (/^(?:"[^"]+"|`[^`]+`|\[[^\]]+\])$/.test(text)) return text.slice(1, -1);
	return null;
}

export function sqlSchemaCompletions(source: string): {
	schema: SQLNamespace;
	defaultTable?: string;
} {
	const tables = new Map<string, string[]>();
	const tree = SQLite.language.parser.parse(source);
	for (const statement of tree.topNode.getChildren('Statement')) {
		const columns = statement.getChild('Parens');
		const table = columns?.prevSibling;
		if (!columns || !table) continue;
		const header = source.slice(statement.from, table.from).trim();
		if (!/^CREATE\s+(?:(?:TEMP|TEMPORARY)\s+)?TABLE(?:\s+IF\s+NOT\s+EXISTS)?$/i.test(header)) {
			continue;
		}
		const name = identifier(source, table);
		if (!name) continue;

		const fields: string[] = [];
		let expectingName = true;
		for (
			let node = columns.firstChild?.nextSibling;
			node && node.name !== ')';
			node = node.nextSibling
		) {
			if (node.name === 'LineComment' || node.name === 'BlockComment') continue;
			const token = source.slice(node.from, node.to);
			if (token === ',') {
				expectingName = true;
			} else if (expectingName) {
				expectingName = false;
				if (tableConstraints.has(token.toUpperCase())) continue;
				const field = identifier(source, node);
				if (field) fields.push(field);
			}
		}
		tables.set(name, fields);
	}

	return {
		schema: Object.fromEntries(
			Array.from(tables, ([name, fields]) => [name.replaceAll('.', '\\.'), fields])
		),
		defaultTable: tables.size === 1 ? tables.keys().next().value : undefined
	};
}
