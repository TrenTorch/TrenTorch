import { CompletionContext } from '@codemirror/autocomplete';
import { python } from '@codemirror/lang-python';
import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { pythonAttributeCompletion } from './python-attribute-completion';

const model = `class Other:
    def __init__(self):
        self.other = 1

class Layer:
    def __init__(self):
        self.weight = None
        self.bias: int = 0
        self.weight = 1
        value = self.reference
        def nested(self):
            self.nested = 1

    @staticmethod
    def helper(self):
        self.static_only = 1

    @property
    def output(self):
        `;

function completionAt(markedCode: string, explicit = false) {
	const pos = markedCode.indexOf('|');
	const doc = pos < 0 ? markedCode : markedCode.slice(0, pos) + markedCode.slice(pos + 1);
	const state = EditorState.create({ doc, extensions: python() });
	return pythonAttributeCompletion(new CompletionContext(state, pos, explicit));
}

describe('Python instance attribute completion', () => {
	it('offers unique assignment targets from the current class after a bare dot', () => {
		expect(completionAt(`${model}self.|`)).toEqual({
			from: model.length + 'self.'.length,
			to: model.length + 'self.'.length,
			options: [
				{ label: 'weight', type: 'property' },
				{ label: 'bias', type: 'property' }
			]
		});
	});

	it('replaces the whole attribute name while preserving the receiver and surrounding expression', () => {
		const prefix = `${model}return (self.`;
		expect(completionAt(`${prefix}we|ig`)).toMatchObject({
			from: prefix.length,
			to: prefix.length + 'weig'.length,
			options: expect.arrayContaining([{ label: 'weight', type: 'property' }])
		});
	});

	it.each(['other.we|', '# self.we|', '"self.we|"', 'self.weight.we|', 'lambda self: self.we|'])(
		'leaves %s to the existing editor behavior',
		(line) => {
			expect(completionAt(`${model}${line}`, true)).toBeNull();
		}
	);

	it('keeps an assignment target being edited out of its own suggestions', () => {
		expect(completionAt(`${model}self.we| = 1`)).toMatchObject({
			options: [
				{ label: 'weight', type: 'property' },
				{ label: 'bias', type: 'property' }
			]
		});
	});

	it('leaves parameter defaults outside the method body to existing completions', () => {
		const code = model.replace(
			'@property\n    def output(self):',
			'def output(self, value=self.we|):'
		);
		expect(completionAt(`${code}pass`)).toBeNull();
	});
});
