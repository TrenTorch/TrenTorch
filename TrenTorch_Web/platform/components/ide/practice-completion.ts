import { ifNotIn, type Completion, type CompletionSource } from '@codemirror/autocomplete';
import { pythonLanguage } from '@codemirror/lang-python';
import { schemaCompletionSource, SQLite } from '@codemirror/lang-sql';
import { syntaxTree } from '@codemirror/language';
import { EditorState, type Extension } from '@codemirror/state';
import { highlightTree, tagHighlighter, tags } from '@lezer/highlight';
import type { Language } from '$processes/code-execution/detect-language';
import { pythonAttributeCompletion } from './python-attribute-completion';
import { sqlSchemaCompletions } from './sql-schema-completion';

const identifier = /^[\p{ID_Start}_$][\p{ID_Continue}$]*$/u;
const qualifiedName = /(?:\.|->|::)$/;
const cudaVector = /(?:^|[^\p{ID_Continue}$.>:])(?:threadIdx|blockIdx|blockDim|gridDim)\s*\.$/u;
const axes: Completion[] = ['x', 'y', 'z'].map((label) => ({ label, type: 'property' }));
const cudaBuiltins: Completion[] = [
	...['threadIdx', 'blockIdx', 'blockDim', 'gridDim', 'warpSize'].map((label) => ({
		label,
		type: 'variable'
	})),
	...['__global__', '__device__', '__host__', '__shared__', '__constant__'].map((label) => ({
		label,
		type: 'keyword'
	})),
	{ label: '__syncthreads', type: 'function' }
];

const codeTokens = tagHighlighter([
	{ tag: [tags.variableName, tags.propertyName, tags.namespace], class: 'variable' },
	{ tag: [tags.typeName, tags.className], class: 'type' },
	{ tag: [tags.comment, tags.string, tags.regexp], class: 'ignored' }
]);

function documentCompletion(cuda: boolean): CompletionSource {
	return ({ state, pos, explicit }) => {
		const line = state.doc.lineAt(pos);
		const offset = pos - line.from;
		const prefix =
			line.text.slice(0, offset).match(/(?:^|[^\p{ID_Continue}$])([\p{ID_Continue}$]*)$/u)?.[1] ??
			'';
		const suffix = line.text.slice(offset).match(/^[\p{ID_Continue}$]*/u)?.[0] ?? '';
		const from = pos - prefix.length;
		const to = pos + suffix.length;
		const before = line.text.slice(0, from - line.from).trimEnd();
		const completeAxis = cuda && cudaVector.test(before);
		if (qualifiedName.test(before) && !completeAxis) return null;
		if (prefix ? !identifier.test(prefix) : !explicit && !completeAxis) return null;

		const builtins = completeAxis ? axes : cuda ? cudaBuiltins : [];
		const options = new Map(builtins.map((option) => [option.label, option]));
		let inIgnoredToken = false;
		highlightTree(syntaxTree(state), codeTokens, (start, end, type) => {
			if (type === 'ignored') {
				if (start < pos && pos <= end) inIgnoredToken = true;
				return;
			}
			if (completeAxis || (start === from && end === to)) return;
			const label = state.sliceDoc(start, end);
			if (identifier.test(label) && !options.has(label)) options.set(label, { label, type });
		});
		if (!suffix) options.delete(prefix);
		return !inIgnoredToken && options.size ? { from, to, options: [...options.values()] } : null;
	};
}

export function practiceCompletion(language: Language, sqlSchema?: string): Extension {
	switch (language) {
		case 'python':
			return pythonLanguage.data.of({ autocomplete: pythonAttributeCompletion });
		case 'javascript':
			// The JavaScript extension already supplies local names.
			return [];
		case 'sql':
			if (!sqlSchema) return [];
			return SQLite.language.data.of({
				autocomplete: ifNotIn(
					['LineComment', 'BlockComment', 'String', 'Bytes'],
					schemaCompletionSource({ dialect: SQLite, ...sqlSchemaCompletions(sqlSchema) })
				)
			});
		default: {
			const autocomplete = documentCompletion(language === 'cuda');
			return EditorState.languageData.of(() => [{ autocomplete }]);
		}
	}
}
