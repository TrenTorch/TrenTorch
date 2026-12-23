// Build-time checks for the ML theory chapters: where they sit, what they link to, and the minimum a
// chapter has to contain.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aiSystemsParts } from '$data/domains';
import { AI_SYSTEMS_META, SUBJECT_BY_SLUG } from '../../platform/lib/curriculum';
import { listAllAisysChapters, renderAisysChapter } from './read-theory';

const chapters = listAllAisysChapters();
const rendered = new Map(chapters.map((c) => [`${c.subject}/${c.id}`, renderAisysChapter(c)]));
const key = (c: (typeof chapters)[number]) => `${c.subject}/${c.id}`;

function partOf(subject: string) {
	const meta = SUBJECT_BY_SLUG.get(subject);
	return aiSystemsParts.find((p) => p.id === meta?.partId);
}

describe('ML theory chapters', () => {
	it('belong to a known subject and a real section of it', () => {
		expect(chapters.length).toBeGreaterThan(0);
		for (const c of chapters) {
			expect(SUBJECT_BY_SLUG.has(c.subject), `${c.subject} is not a subject slug`).toBe(true);
			const sections = partOf(c.subject)!.sections.map((s) => s.name);
			expect(sections, `${key(c)} names an unknown section "${c.section}"`).toContain(c.section);
		}
	});

	it('have unique ids and steps, and prerequisites that exist in the same subject', () => {
		for (const { slug } of AI_SYSTEMS_META) {
			const own = chapters.filter((c) => c.subject === slug);
			expect(new Set(own.map((c) => c.id)).size, `${slug} repeats an id`).toBe(own.length);
			expect(new Set(own.map((c) => c.step)).size, `${slug} repeats a step`).toBe(own.length);
			const ids = new Set(own.map((c) => c.id));
			for (const c of own) {
				expect(c.estMinutes, `${key(c)} needs estMinutes`).toBeGreaterThan(0);
				for (const p of c.prereqs) expect(ids.has(p), `${key(c)} needs unknown ${p}`).toBe(true);
			}
		}
	});

	it('link only to questions of their own subject, and list every question they link', () => {
		for (const c of chapters) {
			const slugs = new Set(
				partOf(c.subject)!.sections.flatMap((s) =>
					s.tracks.flatMap((t) => t.questions.map((q) => q.slug))
				)
			);
			const md = readFileSync(c.file, 'utf8');
			for (const id of c.problems) {
				expect(slugs.has(id), `${key(c)} meta.json lists unknown question ${id}`).toBe(true);
			}
			for (const m of md.matchAll(/\]\(problem:([A-Za-z0-9_-]+)\)/g)) {
				expect(slugs.has(m[1]), `${key(c)} links unknown question ${m[1]}`).toBe(true);
				expect(c.problems, `${key(c)} links ${m[1]} but meta.json does not list it`).toContain(
					m[1]
				);
			}
		}
	});

	it('link a few questions of their section, so reading leads into practice', () => {
		for (const c of chapters) {
			const section = partOf(c.subject)!.sections.find((s) => s.name === c.section)!;
			if (section.questions.length < 3) continue;
			expect(
				c.problems.length,
				`${key(c)} should link at least 2 questions`
			).toBeGreaterThanOrEqual(2);
		}
	});

	it('are real chapters: sources, common mistakes, a self-check, and enough text', () => {
		for (const c of chapters) {
			const page = rendered.get(key(c))!;
			expect(page.sources.length, `${key(c)} needs at least 3 sources`).toBeGreaterThanOrEqual(3);
			const headings = page.toc.flatMap((t) => t.sections.map((s) => s.title));
			expect(headings, `${key(c)} needs Common mistakes`).toContain('Common mistakes');
			expect(headings, `${key(c)} needs Check yourself`).toContain('Check yourself');
			const words = readFileSync(c.file, 'utf8').split(/\s+/).length;
			expect(words, `${key(c)} is too short`).toBeGreaterThan(700);
		}
	});

	it('render without math errors or unresolved links', () => {
		for (const c of chapters) {
			const page = rendered.get(key(c))!;
			expect(page.html, key(c)).not.toContain('problem:');
			expect(page.html, key(c)).not.toContain('katex-error');
			expect(page.html, key(c)).toContain('<details class="answers">');
		}
	});
});
