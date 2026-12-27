<script lang="ts" module>
	export const EDITOR_FONT_MIN = 10;
	export const EDITOR_FONT_MAX = 32;
	export const EDITOR_FONT_DEFAULT = 14;
</script>

<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import type { EditorView as EditorViewType } from '@codemirror/view';
	import type { Language } from '$processes/code-execution/detect-language';
	import { IDE_THEMES, type IdeEditorPalette } from './ide-themes';

	// CodeMirror (~1 MB of source across @codemirror/*) loads via a dynamic
	// import inside onMount, never a static import: it is a client-only
	// editor, and a static import drags the whole thing into the SSR /
	// serverless bundle where it is dead weight that also slows cold starts.
	/* eslint-disable @typescript-eslint/no-explicit-any */

	let {
		value = $bindable(''),
		onRun = () => {},
		onChange = () => {},
		onCursorChange = () => {},
		// eslint-disable-next-line no-useless-assignment -- placeholder replaced by rebuildEditor() once CodeMirror loads
		reindent = $bindable<() => void>(() => {}),
		language = 'python',
		practiceCompletions = false,
		sqlSchema,
		fontSize = $bindable(EDITOR_FONT_DEFAULT),
		palette = IDE_THEMES[0].editor,
		dark = true
	}: {
		value: string;
		onRun?: (val?: void) => void;
		onChange?: (val: string) => void;
		onCursorChange?: (pos: { line: number; col: number }) => void;
		reindent?: () => void;
		language?: Language;
		practiceCompletions?: boolean;
		sqlSchema?: string;
		fontSize?: number;
		/** Editor and syntax colours of the chosen IDE theme (see ide-themes.ts). */
		palette?: IdeEditorPalette;
		dark?: boolean;
	} = $props();

	let editorContainer: HTMLDivElement;
	let editorView: EditorViewType | null = null;

	// Populated once CodeMirror has loaded. Everything that touches these
	// runs after loadCm() resolves, so nothing here executes at module eval.
	let cm: {
		EditorView: any;
		EditorState: any;
		Compartment: any;
		basicSetup: any;
		indentUnit: any;
		indentMore: any;
		indentLess: any;
		indentRange: any;
		python: any;
		practiceCompletion: typeof import('./practice-completion').practiceCompletion;
		sql: any;
		sqlite: any;
		javascript: any;
		cpp: any;
		go: any;
		rust: any;
		java: any;
		StreamLanguage: any;
		keymap: any;
		HighlightStyle: any;
		syntaxHighlighting: any;
		tags: any;
	} | null = null;
	let themeCompartment: any;
	// Plain style spec for the chosen palette; turned into a real EditorView.theme
	// extension once CodeMirror has loaded.
	function themeSpec(p: IdeEditorPalette) {
		return {
			'&': {
				height: '100%',
				fontFamily: "'IBM Plex Mono', 'Geist Mono', ui-monospace, Menlo, monospace",
				fontSize: 'var(--editor-font-size)',
				backgroundColor: p.bg,
				color: p.fg
			},
			'.cm-content': { padding: '12px 0', caretColor: p.caret },
			'.cm-cursor, .cm-dropCursor': { borderLeftColor: p.caret, borderLeftWidth: '2px' },
			'&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
				backgroundColor: p.selection + ' !important'
			},
			'.cm-gutters': {
				backgroundColor: p.bg,
				color: p.gutter,
				borderRight: '1px solid transparent',
				paddingRight: '6px'
			},
			'.cm-activeLineGutter': { backgroundColor: p.activeLine, color: p.fg },
			'.cm-activeLine': { backgroundColor: p.activeLine },
			'.cm-line': { padding: '0 12px' },
			'.cm-scroller': { overflow: 'auto', lineHeight: '1.65' },
			'.cm-matchingBracket, .cm-nonmatchingBracket': {
				backgroundColor: p.selection,
				outline: 'none'
			}
		};
	}

	// Syntax token colours of the chosen palette.
	function highlightSpec(t: any, p: IdeEditorPalette) {
		return [
			{ tag: t.comment, color: p.comment, fontStyle: 'italic' },
			{
				tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword],
				color: p.keyword
			},
			{ tag: [t.definitionKeyword, t.self], color: p.keyword },
			{
				tag: [t.function(t.variableName), t.function(t.definition(t.variableName))],
				color: p.fn
			},
			{ tag: [t.className, t.definition(t.className), t.typeName], color: p.cls },
			{ tag: [t.string, t.special(t.string), t.docString], color: p.string },
			{ tag: [t.number, t.bool, t.null], color: p.number },
			{ tag: t.operator, color: p.operator },
			{ tag: t.punctuation, color: p.fg },
			{ tag: t.propertyName, color: p.property },
			{ tag: [t.variableName, t.definition(t.variableName)], color: p.variable },
			{ tag: t.meta, color: p.meta },
			{ tag: t.invalid, color: p.invalid }
		];
	}

	async function loadCm() {
		const [
			cmMod,
			stateMod,
			pyMod,
			sqlMod,
			jsMod,
			cppMod,
			goMod,
			rustMod,
			javaMod,
			viewMod,
			langMod,
			highlightMod,
			commandsMod,
			completionMod
		] = await Promise.all([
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
			import('@codemirror/commands'),
			import('./practice-completion')
		]);
		cm = {
			EditorView: cmMod.EditorView,
			basicSetup: cmMod.basicSetup,
			indentUnit: langMod.indentUnit,
			indentMore: commandsMod.indentMore,
			indentLess: commandsMod.indentLess,
			indentRange: langMod.indentRange,
			EditorState: stateMod.EditorState,
			Compartment: stateMod.Compartment,
			python: pyMod.python,
			practiceCompletion: completionMod.practiceCompletion,
			sql: sqlMod.sql,
			sqlite: sqlMod.SQLite,
			javascript: jsMod.javascript,
			cpp: cppMod.cpp,
			go: goMod.go,
			rust: rustMod.rust,
			java: javaMod.java,
			StreamLanguage: langMod.StreamLanguage,
			keymap: viewMod.keymap,
			HighlightStyle: langMod.HighlightStyle,
			syntaxHighlighting: langMod.syntaxHighlighting,
			tags: highlightMod.tags
		};
		themeCompartment = new cm.Compartment();
	}

	function themeExtensions(p: IdeEditorPalette, isDark: boolean) {
		if (!cm) return [];
		return [
			cm.EditorView.theme(themeSpec(p), { dark: isDark }),
			cm.syntaxHighlighting(cm.HighlightStyle.define(highlightSpec(cm.tags, p)))
		];
	}

	function zoomEditor(delta: number) {
		fontSize = Math.min(EDITOR_FONT_MAX, Math.max(EDITOR_FONT_MIN, fontSize + delta));
	}

	function rebuildEditor(doc: string) {
		if (!cm) return;
		editorView?.destroy();

		const insertIndent = (view: any) => {
			const state = view.state;
			if (state.selection.ranges.some((range: any) => !range.empty))
				return cm?.indentMore(view) ?? false;
			const size =
				language === 'sql' ||
				language === 'javascript' ||
				language === 'go' ||
				language === 'rust' ||
				language === 'java'
					? 2
					: 4;
			const head = state.selection.main.head;
			const column = head - state.doc.lineAt(head).from;
			view.dispatch(state.replaceSelection(' '.repeat(size - (column % size))));
			return true;
		};

		const runKeyBinding = cm.keymap.of([
			{ key: 'Mod-Enter', run: () => (onRun(), true) },
			{ key: 'Shift-Enter', run: () => (onRun(), true) },
			{ key: 'Mod-=', run: () => (zoomEditor(1), true) },
			{ key: 'Mod-+', run: () => (zoomEditor(1), true) },
			{ key: 'Mod--', run: () => (zoomEditor(-1), true) },
			{ key: 'Mod-0', run: () => ((fontSize = EDITOR_FONT_DEFAULT), true) },
			// Tab types spaces up to the next indent stop at the cursor and only re-indents whole
			// lines when text is selected; Shift-Tab takes an indent back. (indentWithTab moved
			// the whole line, and insertTab types a tab character, which Python dislikes.)
			{ key: 'Tab', run: insertIndent, shift: cm.indentLess }
		]);

		const updateListener = cm.EditorView.updateListener.of((update: any) => {
			if (update.docChanged) {
				const newValue = update.state.doc.toString();
				value = newValue;
				onChange(newValue);
			}
			if (update.docChanged || update.selectionSet) {
				const pos = update.state.selection.main.head;
				const line = update.state.doc.lineAt(pos);
				onCursorChange({ line: line.number, col: pos - line.from + 1 });
			}
		});

		const startState = cm.EditorState.create({
			doc,
			extensions: [
				runKeyBinding,
				cm.basicSetup,
				language === 'sql'
					? cm.sql({ dialect: cm.sqlite, upperCaseKeywords: true })
					: language === 'javascript'
						? cm.javascript()
						: language === 'cpp' || language === 'cuda'
							? cm.cpp()
							: language === 'go'
								? cm.StreamLanguage.define(cm.go)
								: language === 'rust'
									? cm.StreamLanguage.define(cm.rust)
									: language === 'java'
										? cm.StreamLanguage.define(cm.java)
										: cm.python(),
				practiceCompletions ? cm.practiceCompletion(language, sqlSchema) : [],
				cm.indentUnit.of(
					language === 'sql' ||
						language === 'javascript' ||
						language === 'go' ||
						language === 'rust' ||
						language === 'java'
						? '  '
						: '    '
				),
				themeCompartment.of(themeExtensions(palette, dark)),
				updateListener,
				cm.EditorView.lineWrapping,
				cm.EditorView.domEventHandlers({
					wheel: (event: WheelEvent) => {
						if (!event.ctrlKey && !event.metaKey) return false;
						event.preventDefault();
						zoomEditor(event.deltaY < 0 ? 1 : -1);
						return true;
					}
				})
			]
		});

		editorView = new cm.EditorView({ state: startState, parent: editorContainer });
		reindent = () => {
			if (!editorView || !cm) return;
			const changes = cm.indentRange(editorView.state, 0, editorView.state.doc.length);
			if (!changes.empty) editorView.dispatch({ changes });
		};
	}

	onMount(() => {
		let cancelled = false;
		loadCm()
			.then(() => {
				if (cancelled) return;
				rebuildEditor(value);
			})
			.catch((err) => {
				if (!cancelled) console.error('Failed to load CodeMirror:', err);
			});
		return () => {
			cancelled = true;
		};
	});

	// Reconfigure only the appearance extensions. The EditorView and its state
	// stay alive, preserving selection, history, and scroll position.
	$effect(() => {
		const nextPalette = palette;
		const nextDark = dark;
		if (editorView && cm && themeCompartment) {
			editorView.dispatch({
				effects: themeCompartment.reconfigure(themeExtensions(nextPalette, nextDark))
			});
		}
	});

	$effect(() => {
		// `value` must be read unconditionally, before the `editorView` guard --
		// on the effect's first run (during mount, before loadCm() resolves)
		// editorView is still null, so a read gated behind `if (editorView)`
		// never happens on that pass. Svelte's $effect tracks only what's
		// actually read on a given run, and editorView itself is a plain
		// (non-reactive) variable, so a dependency on `value` that's never
		// established on the first run is never established at all -- the
		// effect goes permanently inert, and later external changes to
		// `value` (Reset, Re-attempt) stop reaching the editor's own display.
		const nextValue = value;
		if (editorView) {
			const currentDoc = editorView.state.doc.toString();
			if (nextValue !== currentDoc) {
				// Rebuild rather than dispatch: a dispatched replacement lands in the undo history, so
				// Ctrl+Z after opening another question brought back the previous question's code.
				rebuildEditor(nextValue);
			}
		}
	});

	// The theme reads the size from this CSS variable, so zooming never rebuilds the editor.
	$effect(() => {
		editorContainer?.style.setProperty('--editor-font-size', `${fontSize}px`);
		editorView?.requestMeasure();
	});

	onDestroy(() => {
		editorView?.destroy();
		editorView = null;
	});
</script>

<div
	class="relative h-full w-full overflow-hidden"
	style:background={palette.bg}
	bind:this={editorContainer}
></div>

<style>
	:global(.cm-editor) {
		height: 100%;
		outline: none !important;
	}
</style>
