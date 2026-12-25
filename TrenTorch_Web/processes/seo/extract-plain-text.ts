import { truncate } from './truncate';

const MATH_SYMBOLS: Record<string, string> = {
	cdot: '·',
	times: '×',
	le: '≤',
	leq: '≤',
	ge: '≥',
	geq: '≥',
	ne: '≠',
	neq: '≠',
	approx: '≈',
	to: '→',
	rightarrow: '→',
	infty: 'infinity',
	pm: '±'
};

// Inline LaTeX to something a person can read in a snippet: \text{x} -> x, \frac{a}{b} -> a/b,
// \max -> max, \alpha -> alpha; layout commands and braces are dropped.
function readableMath(tex: string): string {
	return tex
		.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname|mathcal|boldsymbol)\{([^}]*)\}/g, '$1')
		.replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2')
		.replace(/\\sqrt\{([^{}]*)\}/g, 'sqrt($1)')
		.replace(/\\(?:left|right|big|Big|bigg|Bigg|quad|qquad|displaystyle)\b/g, '')
		.replace(/\\[a-zA-Z]+/g, (cmd) => MATH_SYMBOLS[cmd.slice(1)] ?? cmd.slice(1))
		.replace(/\\[,;:! ]/g, ' ')
		.replace(/[{}\\^_]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}

/**
 * Markdown (with code fences, LaTeX, tables and headings) as one line of plain prose, for meta
 * descriptions and llms-full.txt. Headings, tables, code blocks and display math are dropped
 * because they are labels or data, not sentences; inline code and inline math keep their text.
 */
export function extractPlainText(markdown: string): string {
	return (
		markdown
			.replace(/\r\n?/g, '\n')
			.replace(/<!--[\s\S]*?-->/g, ' ')
			// "Here is the code:" + a fence reads as a sentence once the fence is gone.
			.replace(/:[ \t]*\n+[ \t]*(```|~~~)[\s\S]*?\n[ \t]*\1[^\n]*/g, '. ')
			.replace(/(```|~~~)[\s\S]*?\n[ \t]*\1[^\n]*/g, ' ')
			.replace(/(```|~~~)[\s\S]*$/g, ' ')
			.replace(/\$\$[\s\S]*?\$\$/g, ' ')
			.replace(/^[ \t]*#{1,6}[ \t].*$/gm, ' ')
			.replace(/^[ \t]*\|.*$/gm, ' ')
			.replace(/^[ \t]*([-*_])([ \t]*\1){2,}[ \t]*$/gm, ' ')
			.replace(/<[^>]+>/g, ' ')
			.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
			.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
			.replace(/(?<![\\$])\$([^$\n]+?)\$/g, (_all, tex: string) => readableMath(tex))
			.replace(/`([^`\n]*)`/g, '$1')
			.replace(/^[ \t]*>[ \t]?/gm, '')
			.replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+/gm, '')
			.replace(/(\*\*|__)(.+?)\1/g, '$2')
			.replace(/(?<![\w*])[*_]([^*_\n]+)[*_](?![\w*])/g, '$1')
			.replace(/\\([\\`*_{}[\]()#+\-.!$])/g, '$1')
			.replace(/\s+/g, ' ')
			.replace(/\s+([.,;:!?])/g, '$1')
			.trim()
	);
}

// A sentence ends at . ! or ? followed by a space and a capital, digit or quote, so "e.g. x" and
// "0.5" do not split it.
const SENTENCE_END = /(?<!\bet al|\be\.g|\bi\.e|\bvs|\bFig|\bEq|\bNo)[.!?](?=\s+[A-Z0-9"'(])/g;
// A one-word "sentence" is a label left behind by a dropped table or list ("Returns."), not prose.
const MIN_SENTENCE_WORDS = 2;

/** The leading whole sentences of some text that fit in `max` characters. Empty when even the first does not. */
export function leadingSentences(text: string, max: number): string {
	let start = 0;
	let best = '';
	const ends = [...text.matchAll(SENTENCE_END)].map((m) => (m.index ?? 0) + 1);
	if (!ends.length || ends[ends.length - 1] < text.length) ends.push(text.length);
	for (const end of ends) {
		const words = text.slice(start, end).trim().split(/\s+/).length;
		if (end > max || (best && words < MIN_SENTENCE_WORDS)) break;
		best = text.slice(0, end);
		start = end;
	}
	return best;
}

/** Plain-text summary of a Markdown statement: whole leading sentences, or a word-boundary cut as a last resort. */
export function summarizeMarkdown(markdown: string, max: number): string {
	const text = extractPlainText(markdown);
	return leadingSentences(text, max) || truncate(text, max);
}
