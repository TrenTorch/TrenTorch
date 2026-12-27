import { CompletionContext, type CompletionSource } from '@codemirror/autocomplete';
import { cpp } from '@codemirror/lang-cpp';
import { SQLite } from '@codemirror/lang-sql';
import { EditorState, type Extension } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { practiceCompletion } from './practice-completion';

async function optionsAt(extensions: Extension, code: string) {
	const pos = code.indexOf('|');
	const doc = pos < 0 ? code : code.slice(0, pos) + code.slice(pos + 1);
	const state = EditorState.create({ doc, extensions });
	const context = new CompletionContext(state, pos, true);
	const sources = state.languageDataAt<CompletionSource>('autocomplete', pos);
	const results = await Promise.all(sources.map((source) => source(context)));
	return results.flatMap((result) => result?.options ?? []);
}

describe('practice completions', () => {
	it('shares document names with C++ and keeps CUDA built-ins in CUDA mode', async () => {
		const code = 'void kernel(int output) { int index = threa|; }';
		const cudaOptions = await optionsAt([cpp(), practiceCompletion('cuda')], code);
		const cppOptions = await optionsAt([cpp(), practiceCompletion('cpp')], code);
		expect(cudaOptions.map(({ label }) => label)).toEqual(
			expect.arrayContaining(['threadIdx', 'output'])
		);
		expect(cppOptions.map(({ label }) => label)).toContain('output');
		expect(cppOptions.map(({ label }) => label)).not.toContain('threadIdx');
	});

	it('completes CUDA vector axes at the dot', async () => {
		const options = await optionsAt([cpp(), practiceCompletion('cuda')], 'int index = threadIdx.|');
		expect(options.map(({ label }) => label)).toEqual(['x', 'y', 'z']);
	});

	it('uses identifiers from code and excludes words from comments and strings', async () => {
		const extensions = [cpp(), practiceCompletion('cpp')];
		const options = await optionsAt(
			extensions,
			'void example(int targetValue) {\n  // commentWord\n  "stringWord";\n  targetV|;\n}'
		);
		expect(options.map(({ label }) => label)).toContain('targetValue');
		expect(options.map(({ label }) => label)).not.toContain('commentWord');
		expect(options.map(({ label }) => label)).not.toContain('stringWord');
		expect(await optionsAt(extensions, 'int targetValue = 0;\n// targetV|')).toEqual([]);
		expect(await optionsAt(extensions, 'int targetValue = 0;\n"targetV|"')).toEqual([]);
		expect(await optionsAt(extensions, 'int targetValue = 0;\nobject.targetV|')).toEqual([]);
	});

	it('uses only table and column definitions from the SQL question schema', async () => {
		const schema = `CREATE TABLE IF NOT EXISTS users (
			id INTEGER PRIMARY KEY,
			"display name" TEXT DEFAULT 'hello, world',
			score DECIMAL(10, 2),
			CONSTRAINT valid_score CHECK (score >= 0)
		);
		INSERT INTO users VALUES (1, 'private_seed', 2);
		CREATE INDEX ignored_index ON users(id);`;
		const options = await optionsAt(
			[SQLite.language, practiceCompletion('sql', schema)],
			'SELECT users.di| FROM users'
		);
		expect(options.map(({ label }) => label)).toEqual(['id', 'display name', 'score']);
		expect(options.find(({ label }) => label === 'display name')?.apply).toMatch(
			/^([`"])display name\1$/
		);
	});
});
