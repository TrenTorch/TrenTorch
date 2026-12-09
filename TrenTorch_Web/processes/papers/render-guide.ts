// Turns the author's plain strings in a guide.json into safe HTML. Prose is escaped first, so
// nothing an author writes is ever treated as markup; only the term spans and the KaTeX output
// produced here reach the page. Runs on the server while the page is prerendered.
import katex from 'katex';
import { sectionTexts, termIdsIn } from './read-papers';
import { sectionNumbers } from './numbering';
import type { CalloutKind, GuideBlock, PaperGuide } from './types';

export function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

// Only \htmlClass{s-<id>}{...} is allowed, which is what makes a symbol hoverable.
const trust = (context: { command?: string; class?: string }) =>
	context.command === '\\htmlClass' && /^s-[a-z0-9]+$/i.test(context.class ?? '');

export function renderTex(tex: string, displayMode: boolean): string {
	return katex.renderToString(tex, {
		displayMode,
		throwOnError: false,
		strict: false,
		trust
	});
}

const TERM_MARKER = /\{\{(\w+)(?:\|([^}]*))?\}\}/g;

/** Escapes text, then swaps {{termId|label}} for a term span. Unknown ids keep their label. */
export function renderTerms(text: string, glossary: PaperGuide['glossary']): string {
	return escapeHtml(text).replace(TERM_MARKER, (_m, id: string, label?: string) => {
		const term = glossary[id];
		const shown = label ? label : (term?.term ?? id);
		return term ? `<span class="g" tabindex="0" data-g="${id}">${shown}</span>` : shown;
	});
}

/** A paragraph: $...$ is inline maths, everything else is escaped text with term markers. */
export function renderParagraph(text: string, glossary: PaperGuide['glossary']): string {
	return text
		.split(/(\$[^$]+\$)/)
		.map((part) =>
			part.length > 2 && part.startsWith('$') && part.endsWith('$')
				? renderTex(part.slice(1, -1), false)
				: renderTerms(part, glossary)
		)
		.join('');
}

export type RenderedBlock =
	| { type: 'p'; html: string }
	| { type: 'eq'; id: string }
	| { type: 'list'; ordered: boolean; items: string[] }
	| { type: 'table'; caption: string | null; head: string[]; rows: string[][] }
	| { type: 'example'; title: string; steps: string[] }
	| { type: 'callout'; kind: CalloutKind; html: string }
	| { type: 'figure'; caption: string; html: string };

export interface RenderedSection {
	id: string;
	title: string;
	ref: string | null;
	depth: 1 | 2;
	/** Display number: "3" for a top-level section, "3.1" for a subsection. */
	number: string;
	simple: string | null;
	blocks: RenderedBlock[];
	/** Glossary ids marked anywhere in this section. */
	terms: string[];
}

export interface RenderedGuide {
	sections: RenderedSection[];
	/** Display-mode KaTeX HTML per equation id. */
	equations: Record<string, string>;
	/** Inline KaTeX HTML per symbol id. */
	symbols: Record<string, string>;
}

function renderBlock(block: GuideBlock, glossary: PaperGuide['glossary']): RenderedBlock {
	const r = (t: string) => renderParagraph(t, glossary);
	switch (block.type) {
		case 'p':
			return { type: 'p', html: r(block.text) };
		case 'eq':
			return block;
		case 'list':
			return { type: 'list', ordered: block.ordered, items: block.items.map(r) };
		case 'table':
			return {
				type: 'table',
				caption: block.caption === null ? null : r(block.caption),
				head: block.head.map(r),
				rows: block.rows.map((row) => row.map(r))
			};
		case 'example':
			return { type: 'example', title: r(block.title), steps: block.steps.map(r) };
		case 'callout':
			return { type: 'callout', kind: block.kind, html: r(block.text) };
		case 'figure':
			return { type: 'figure', caption: r(block.caption), html: r(block.text) };
	}
}

export function renderGuide(guide: PaperGuide): RenderedGuide {
	const numbers = sectionNumbers(guide.sections);
	return {
		sections: guide.sections.map((section, i) => ({
			id: section.id,
			title: section.title,
			ref: section.ref,
			depth: section.depth,
			number: numbers[i],
			simple: section.simple === null ? null : renderParagraph(section.simple, guide.glossary),
			blocks: section.blocks.map((b) => renderBlock(b, guide.glossary)),
			terms: termIdsIn(sectionTexts(section))
		})),
		equations: Object.fromEntries(
			Object.entries(guide.equations).map(([id, eq]) => [id, renderTex(eq.tex, true)])
		),
		symbols: Object.fromEntries(
			Object.entries(guide.symbols).map(([id, s]) => [id, renderTex(s.tex, false)])
		)
	};
}
