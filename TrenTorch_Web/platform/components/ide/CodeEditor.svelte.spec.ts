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
		const { container, rerender } = render(CodeEditor, {
			value: 'x = 1',
			palette: IDE_THEMES.find((theme) => theme.id === 'charcoal')!.editor,
			dark: true
		});

		await waitForCodeMirrorChunks();
		const editorDom = container.querySelector('.cm-editor') as HTMLElement;
		const { EditorView } = await import('@codemirror/view');
		const editor = EditorView.findFromDOM(editorDom);
		expect(editor).not.toBeNull();
		if (!editor) return;

		const originalDoc = editor.state.doc.toString();
		const addition = '\ny = 2';
		editor.dispatch({
			changes: { from: originalDoc.length, insert: addition },
			selection: { anchor: originalDoc.length + addition.length }
		});
		await flushMicrotasks();
		const selectedHead = editor.state.selection.main.head;
		editor.scrollDOM.scrollTop = 120;

		await rerender({
			value: editor.state.doc.toString(),
			palette: IDE_THEMES.find((theme) => theme.id === 'porcelain')!.editor,
			dark: false
		});

		expect(EditorView.findFromDOM(editorDom)).toBe(editor);
		expect(editor.state.selection.main.head).toBe(selectedHead);
		expect(editor.scrollDOM.scrollTop).toBe(120);

		const { redo, undo } = await import('@codemirror/commands');
		expect(undo(editor)).toBe(true);
		expect(editor.state.doc.toString()).toBe(originalDoc);
		expect(redo(editor)).toBe(true);
		expect(editor.state.doc.toString()).toBe(originalDoc + addition);
	});
});
