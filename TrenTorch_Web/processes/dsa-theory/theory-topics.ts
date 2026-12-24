import { readFileSync } from 'node:fs';

// Section headings that every chapter repeats, so they say nothing about what this chapter teaches.
const BOILERPLATE =
	/^(common mistakes|pitfalls|check yourself|sources|further reading|practice|in real systems|interactive\b|try it|summary|recap|key takeaways|where this shows up)/i;

/** Strips Markdown and a leading "1." or "A3:" so a heading reads as plain words. */
function plain(heading: string): string {
	return heading
		.replace(/[`*_$\\]/g, '')
		.replace(/^\s*(\d+[.)]|[A-Z]\d+[:.])\s*/, '')
		.replace(/\s+/g, ' ')
		.trim();
}

/** The `##` headings of a chapter's Markdown that teach something, in order, at most `max` of them. */
export function topicsFromMarkdown(md: string, max = 3): string[] {
	const topics: string[] = [];
	let fence = false;
	for (const line of md.split('\n')) {
		if (/^```/.test(line)) fence = !fence;
		if (fence || !line.startsWith('## ')) continue;
		const title = plain(line.slice(3));
		if (!title || BOILERPLATE.test(title)) continue;
		topics.push(title);
		if (topics.length === max) break;
	}
	return topics;
}

/** The topics a chapter's theory.md covers (read at build time by the track pages). */
export function theoryTopics(file: string, max = 3): string[] {
	return topicsFromMarkdown(readFileSync(file, 'utf8'), max);
}
