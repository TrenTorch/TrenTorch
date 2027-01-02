import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { IDE_THEMES } from './ide-themes';

const EMPTY_DOM_RECT: DOMRect = {
	bottom: 0,
	height: 0,
	left: 0,
	right: 0,
	top: 0,
	width: 0,
	x: 0,
	y: 0,
	toJSON: () => ({})
};

const EMPTY_DOM_RECT_LIST = Object.assign([] as DOMRect[], {
	item: () => null
}) as unknown as DOMRectList;

function createDeferred<T = void>() {
	let resolve!: (value: T | PromiseLike<T>) => void;
	let reject!: (reason?: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

function hexToRgb(hex: string): string {
	const cleaned = hex.trim().replace(/^#/, '');
	const expanded =
		cleaned.length === 3
			? cleaned
					.split('')
					.map((ch) => ch + ch)
					.join('')
			: cleaned;
	if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
		throw new Error(`Invalid hex colour: ${hex}`);
	}
	const r = Number.parseInt(expanded.slice(0, 2), 16);
	const g = Number.parseInt(expanded.slice(2, 4), 16);
	const b = Number.parseInt(expanded.slice(4, 6), 16);
	return `rgb(${r}, ${g}, ${b})`;
}

async function flushMicrotasks() {
	await new Promise((resolve) => setTimeout(resolve, 0));
}

async function waitForCodeMirrorChunks() {
	await Promise.all([
		import('codemirror'),
		import('@codemirror/state'),
		import('@codemirror/lang-python'),
		import('@codemirror/lang-sql'),
		import('@codemirror/lang-javascript'),
		import('@codemirror/lang-cpp'),
		import('@codemirror/legacy-modes/mode/go'),
		import('@codemirror/legacy-modes/mode/rust'),
		import('@codemirror/legacy-modes/mode/clike'),
		import('@codemirror/view'),
		import('@codemirror/language'),
		import('@lezer/highlight'),
		import('@codemirror/commands')
	]);
	await flushMicrotasks();
}

async function loadTestHarness() {
	const [{ cleanup, render }, { default: CodeEditor }] = await Promise.all([
		import('@testing-library/svelte'),
		import('./CodeEditor.svelte')
	]);
	return { cleanup, render, CodeEditor };
}

async function getEditorView(container: HTMLElement) {
	const { EditorView } = await import('@codemirror/view');
	return vi.waitFor(() => {
		const element = container.querySelector<HTMLElement>('.cm-editor');
		const view = element && EditorView.findFromDOM(element);
		if (!view) throw new Error('CodeMirror has not mounted');
		return view;
	});
}

describe('CodeEditor lifecycle', () => {
	let teardown: (() => void) | null = null;
	let origGetClientRects: typeof Range.prototype.getClientRects | undefined;
	let origGetBoundingClientRect: typeof Range.prototype.getBoundingClientRect | undefined;

	beforeAll(() => {
		// jsdom omits Range layout measurement methods that CodeMirror calls during mount.
		origGetClientRects = Range.prototype.getClientRects;
		origGetBoundingClientRect = Range.prototype.getBoundingClientRect;
		if (!Range.prototype.getClientRects) {
			Range.prototype.getClientRects = () => EMPTY_DOM_RECT_LIST;
		}
		if (!Range.prototype.getBoundingClientRect) {
			Range.prototype.getBoundingClientRect = () => EMPTY_DOM_RECT;
		}
	});

	afterAll(() => {
		if (origGetClientRects) {
			Range.prototype.getClientRects = origGetClientRects;
		} else {
			delete (Range.prototype as Partial<Range>).getClientRects;
		}
		if (origGetBoundingClientRect) {
			Range.prototype.getBoundingClientRect = origGetBoundingClientRect;
		} else {
			delete (Range.prototype as Partial<Range>).getBoundingClientRect;
		}
	});

	afterEach(() => {
		teardown?.();
		teardown = null;
		vi.restoreAllMocks();
		vi.resetModules();
	});

	it.each(['complete', 'newline'] as const)(
		'handles a predefined Python attribute completion (%s)',
		async (action) => {
			const { acceptCompletion } = await import('@codemirror/autocomplete');
			const { cleanup, render, CodeEditor } = await loadTestHarness();
			teardown = cleanup;
			const starter = [
				'class LazyLinear:',
				'    def __init__(self):',
				'        self.weight = None',
				'        self.weight_init = None',
				'    def forward(self, x):',
				'        return '
			].join('\n');
			const onChange = vi.fn();
			const { container } = render(CodeEditor, {
				value: starter,
				onChange,
				practiceCompletions: true
			});
			const editor = await getEditorView(container);
			editor.focus();
			const input = 'self.wei';
			editor.dispatch({
				changes: { from: starter.length, insert: input },
				selection: { anchor: starter.length + input.length },
				userEvent: 'input.type'
			});

			await vi.waitFor(() =>
				expect(container.querySelector('[role="option"]')?.textContent).toBe('weight')
			);
			if (action === 'newline') {
				editor.contentDOM.dispatchEvent(
					new KeyboardEvent('keydown', {
						key: 'Enter',
						shiftKey: true,
						bubbles: true,
						cancelable: true
					})
				);
				expect(editor.state.doc.toString()).toBe(`${starter}${input}\n        `);
				expect(onChange).toHaveBeenLastCalledWith(`${starter}${input}\n        `);
				return;
			}
			await vi.waitFor(() => expect(acceptCompletion(editor)).toBe(true));
			expect(editor.state.doc.toString()).toBe(`${starter}self.weight`);
			expect(onChange).toHaveBeenLastCalledWith(`${starter}self.weight`);
		}
	);

	it.each(['python', 'sql', 'javascript', 'cpp', 'cuda', 'java', 'go', 'rust'] as const)(
		'uses Enter and Shift-Enter for editing in %s without execution shortcuts',
		async (language) => {
			const { cleanup, render, CodeEditor } = await loadTestHarness();
			teardown = cleanup;
			const onChange = vi.fn();
			const { container } = render(CodeEditor, { language, value: 'value', onChange });
			const editor = await getEditorView(container);
			editor.focus();
			editor.dispatch({ selection: { anchor: editor.state.doc.length } });

			for (const shiftKey of [false, true]) {
				const event = new KeyboardEvent('keydown', {
					key: 'Enter',
					shiftKey,
					bubbles: true,
					cancelable: true
				});
				editor.contentDOM.dispatchEvent(event);
				expect(event.defaultPrevented).toBe(true);
				expect(editor.state.doc.toString()).toBe(shiftKey ? 'value\n\n' : 'value\n');
			}
			expect(onChange).toHaveBeenLastCalledWith('value\n\n');
			expect(editor.state.selection.main.head).toBe(editor.state.doc.length);

			// CodeMirror's default Mod-Enter inserts a blank line below the cursor.
			const mac = /Mac/.test(navigator.platform);
			editor.contentDOM.dispatchEvent(
				new KeyboardEvent('keydown', {
					key: 'Enter',
					ctrlKey: !mac,
					metaKey: mac,
					bubbles: true,
					cancelable: true
				})
			);
			expect(editor.state.doc.toString()).toBe('value\n\n\n');
			expect(onChange).toHaveBeenLastCalledWith('value\n\n\n');
		}
	);

	it.each([
		['cpp', 'int solve(int targetValue) {\n    return ', 'targetV', 'targetValue'],
		['cuda', '__global__ void solve(int* result) {\n    int index = ', 'threadI', 'threadIdx'],
		['go', 'func solve(targetValue int) int {\n  return ', 'targetV', 'targetValue'],
		['rust', 'fn solve(target_value: i32) -> i32 {\n  ', 'target_v', 'target_value'],
		[
			'java',
			'class Solution {\n  int solve(int $targetValue) {\n    return ',
			'$targetV',
			'$targetValue'
		],
		['javascript', 'function solve(targetValue) {\n  return ', 'targetV', 'targetValue'],
		['sql', 'SELECT * FROM ', 'us', 'users']
	] as const)(
		'accepts a %s suggestion through the editor',
		async (language, starter, prefix, label) => {
			const { acceptCompletion, currentCompletions, setSelectedCompletion } =
				await import('@codemirror/autocomplete');
			const { cleanup, render, CodeEditor } = await loadTestHarness();
			teardown = cleanup;
			const onChange = vi.fn();
			const { container } = render(CodeEditor, {
				language,
				value: starter,
				onChange,
				practiceCompletions: true,
				sqlSchema: language === 'sql' ? 'CREATE TABLE users (user_id INTEGER);' : undefined
			});
			const editor = await getEditorView(container);
			editor.focus();
			editor.dispatch({
				changes: { from: starter.length, insert: prefix },
				selection: { anchor: starter.length + prefix.length },
				userEvent: 'input.type'
			});

			const index = await vi.waitFor(() => {
				const found = currentCompletions(editor.state).findIndex(
					(candidate) => candidate.label === label
				);
				expect(found).toBeGreaterThanOrEqual(0);
				return found;
			});
			editor.dispatch({ effects: setSelectedCompletion(index) });
			await vi.waitFor(() => expect(acceptCompletion(editor)).toBe(true));
			expect(editor.state.doc.toString()).toBe(`${starter}${label}`);
			expect(onChange).toHaveBeenLastCalledWith(`${starter}${label}`);
		}
	);

	it('does not mount .cm-editor if unmounted before CodeMirror loads', async () => {
		const gate = createDeferred<void>();
		vi.doMock('codemirror', async (importOriginal) => {
			await gate.promise;
			return await importOriginal<typeof import('codemirror')>();
		});

		const { cleanup, render, CodeEditor } = await loadTestHarness();
		teardown = cleanup;
		const { container, unmount } = render(CodeEditor, { value: 'x = 1' });
		const editorHost = container.firstElementChild as HTMLDivElement;

		unmount();
		gate.resolve();
		await waitForCodeMirrorChunks();

		expect(editorHost.querySelector('.cm-editor')).toBeNull();
	});

	it('mounts .cm-editor once CodeMirror loads and destroys it on unmount', async () => {
		const gate = createDeferred<void>();
		vi.doMock('codemirror', async (importOriginal) => {
			await gate.promise;
			return await importOriginal<typeof import('codemirror')>();
		});

		const { cleanup, render, CodeEditor } = await loadTestHarness();
		teardown = cleanup;
		const { container, unmount } = render(CodeEditor, { value: 'x = 1' });
		const editorHost = container.firstElementChild as HTMLDivElement;

		gate.resolve();
		await waitForCodeMirrorChunks();
		expect(editorHost.querySelector('.cm-editor')).not.toBeNull();

		unmount();
		expect(editorHost.querySelector('.cm-editor')).toBeNull();
	});

	it('handles chunk-load failure cleanly while mounted without unhandled rejection', async () => {
		const gate = createDeferred<void>();
		const loadError = new Error('chunk load failed');
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		vi.doMock('codemirror', async () => {
			await gate.promise;
			throw loadError;
		});

		const { cleanup, render, CodeEditor } = await loadTestHarness();
		teardown = cleanup;
		render(CodeEditor, { value: 'x = 1' });

		gate.reject(loadError);
		await import('codemirror').catch(() => {});
		await flushMicrotasks();

		expect(errorSpy).toHaveBeenCalledTimes(1);
		expect(errorSpy).toHaveBeenCalledWith('Failed to load CodeMirror:', expect.any(Error));
	});

	it('ignores chunk-load failure after unmount without logging an error', async () => {
		const gate = createDeferred<void>();
		const loadError = new Error('chunk load failed');
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

		vi.doMock('codemirror', async () => {
			await gate.promise;
			throw loadError;
		});

		const { cleanup, render, CodeEditor } = await loadTestHarness();
		teardown = cleanup;
		const { unmount } = render(CodeEditor, { value: 'x = 1' });

		unmount();
		gate.reject(loadError);
		await import('codemirror').catch(() => {});
		await flushMicrotasks();

		expect(errorSpy).not.toHaveBeenCalled();
	});

	it('preserves editor state when the colour theme changes', async () => {
		vi.doUnmock('codemirror');
		const { cleanup, render, CodeEditor } = await loadTestHarness();
		teardown = cleanup;
		const charcoal = IDE_THEMES.find((theme) => theme.id === 'charcoal')!.editor;
		const porcelain = IDE_THEMES.find((theme) => theme.id === 'porcelain')!.editor;
		const { container, rerender } = render(CodeEditor, {
			value: 'x = 1',
			palette: charcoal,
			dark: true
		});

		await waitForCodeMirrorChunks();
		const initialNodes = container.querySelectorAll('.cm-editor');
		expect(initialNodes).toHaveLength(1);
		const editorDom = initialNodes[0] as HTMLElement;
		const { EditorView } = await import('@codemirror/view');
		const editor = EditorView.findFromDOM(editorDom);
		expect(editor).not.toBeNull();
		if (!editor) return;

		expect(editor.state.facet(EditorView.darkTheme)).toBe(true);
		const bgBefore = getComputedStyle(editorDom).backgroundColor;
		expect(bgBefore).toBe(hexToRgb(charcoal.bg));

		const originalDoc = editor.state.doc.toString();
		const addition = '\ny = 2';
		editor.dispatch({
			changes: { from: originalDoc.length, insert: addition },
			selection: { anchor: originalDoc.length + addition.length }
		});
		await flushMicrotasks();

		// Select a non-collapsed range (anchor !== head) before switching theme.
		const selectionAnchor = 2;
		const selectionHead = editor.state.doc.length;
		expect(selectionAnchor).not.toBe(selectionHead);
		editor.dispatch({
			selection: { anchor: selectionAnchor, head: selectionHead }
		});
		await flushMicrotasks();
		editor.scrollDOM.scrollTop = 120;

		await rerender({
			value: editor.state.doc.toString(),
			palette: porcelain,
			dark: false
		});

		// Re-query the live DOM node so assertions check the currently mounted editor,
		// not a detached EditorView captured prior to rerender.
		const liveNodes = container.querySelectorAll('.cm-editor');
		expect(liveNodes).toHaveLength(1);
		const liveEditorDom = liveNodes[0] as HTMLElement;
		const liveEditor = EditorView.findFromDOM(liveEditorDom);
		expect(liveEditor).toBe(editor);
		expect(liveEditor!.state.facet(EditorView.darkTheme)).toBe(false);
		expect(getComputedStyle(liveEditorDom).backgroundColor).toBe(hexToRgb(porcelain.bg));
		expect(getComputedStyle(liveEditorDom).backgroundColor).not.toBe(bgBefore);

		expect(liveEditor!.state.selection.main.anchor).toBe(selectionAnchor);
		expect(liveEditor!.state.selection.main.head).toBe(selectionHead);
		expect(liveEditor!.scrollDOM.scrollTop).toBe(120);

		const { redo, undo } = await import('@codemirror/commands');
		expect(undo(liveEditor!)).toBe(true);
		expect(liveEditor!.state.doc.toString()).toBe(originalDoc);
		expect(redo(liveEditor!)).toBe(true);
		expect(liveEditor!.state.doc.toString()).toBe(originalDoc + addition);
	});
});
