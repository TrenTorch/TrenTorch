// Turns the author's plain strings in a guide.json into safe HTML. Prose is escaped first, so
// nothing an author writes is ever treated as markup; only the term spans and the KaTeX output
// produced here reach the page. Runs on the server while the page is prerendered.
import katex from 'katex';
import { termIdsIn } from './read-papers';
import type { PaperGuide } from './types';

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

export interface RenderedSection {
	id: string;
	title: string;
	paragraphs: string[];
	equation: string | null;
	callout: string | null;
	/** Glossary ids marked in this section's paragraphs. */
	terms: string[];
}

export interface RenderedGuide {
	sections: RenderedSection[];
	/** Display-mode KaTeX HTML per equation id. */
	equations: Record<string, string>;
	/** Inline KaTeX HTML per symbol id. */
	symbols: Record<string, string>;
}

export function renderGuide(guide: PaperGuide): RenderedGuide {
	return {
		sections: guide.sections.map((section) => ({
			id: section.id,
			title: section.title,
			paragraphs: section.paragraphs.map((p) => renderParagraph(p, guide.glossary)),
			equation: section.equation,
			callout: section.callout === null ? null : escapeHtml(section.callout),
			terms: termIdsIn(section.paragraphs)
		})),
		equations: Object.fromEntries(
			Object.entries(guide.equations).map(([id, eq]) => [id, renderTex(eq.tex, true)])
		),
		symbols: Object.fromEntries(
			Object.entries(guide.symbols).map(([id, s]) => [id, renderTex(s.tex, false)])
		)
	};
}
