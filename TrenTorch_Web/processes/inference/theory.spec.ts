// Build-time validator for the Inference theory chapters and bidirectional theory <-> problem links.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { globSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { listInferenceChapters, renderInferenceChapter } from './read-theory';
import { inferenceProblemTheoryRefs } from './theory-links';
import { inferencePart } from '$data/domains';

const chapters = listInferenceChapters();
const rendered = new Map(chapters.map((c) => [c.id, renderInferenceChapter(c)]));
const inferenceQuestionIds = new Set(
	(inferencePart?.tracks ?? []).flatMap((t) => t.questions.map((q) => q.slug))
);

describe('inference theory chapters', () => {
	it('has Foundations (A), Core Inference Mechanics (B), Advanced Serving (C) and Serving at Scale (D) in order', () => {
		expect(chapters.map((c) => c.id)).toEqual([
			'A1',
			'A2',
			'A3',
			'B1',
			'B2',
			'B3',
			'B4',
			'B5',
			'B6',
			'C1',
			'C2',
			'C3',
			'C4',
			'C5',
			'D1',
			'D2',
			'D3',
			'D4',
			'D5',
			'D6'
		]);
		expect(new Set(chapters.map((c) => c.step)).size).toBe(chapters.length);
		for (const c of chapters) {
			expect(c.title.length).toBeGreaterThan(3);
			expect(c.estMinutes).toBeGreaterThan(0);
			expect('ABCD').toContain(c.part);
		}
	});

	it('gives every chapter sources, a common-mistakes section and a self-check', () => {
		for (const c of chapters) {
			const page = rendered.get(c.id)!;
			expect(page.sources.length, `${c.id} needs at least 3 sources`).toBeGreaterThanOrEqual(3);
			const headings = page.toc.flatMap((t) => t.sections.map((s) => s.title));
			expect(headings, `${c.id} needs a Common mistakes section`).toContain('Common mistakes');
			expect(headings, `${c.id} needs a Check yourself section`).toContain('Check yourself');
		}
	});

	it('keeps Part A as standalone foundation theory with zero problems', () => {
		const partA = chapters.filter((c) => c.part === 'A');
		expect(partA).toHaveLength(3);
		for (const c of partA) expect(c.problems).toEqual([]);
	});

	it('prerequisites name existing chapters', () => {
		const ids = new Set(chapters.map((c) => c.id));
		for (const c of chapters) {
			for (const p of c.prereqs) expect(ids.has(p), `${c.id} needs ${p}`).toBe(true);
		}
	});

	it('every section anchor is unique within its chapter and slugifies cleanly', () => {
		for (const c of chapters) {
			const ids = rendered.get(c.id)!.toc.flatMap((t) => [t.id, ...t.sections.map((s) => s.id)]);
			expect(new Set(ids).size, `${c.id} has duplicate anchors`).toBe(ids.length);
			for (const id of ids) expect(id, c.id).toMatch(/^[a-z0-9][a-z0-9-]*$/);
		}
	});

	it('every problem link in theory.md and meta.json resolves to a real Inference question', () => {
		const refs = inferenceProblemTheoryRefs();
		for (const c of chapters) {
			for (const id of c.problems) {
				expect(inferenceQuestionIds.has(id), `${c.id} meta.json unknown problem: ${id}`).toBe(true);
			}
			const md = readFileSync(c.file, 'utf8');
			for (const match of md.matchAll(/\]\(problem:([a-z0-9-]+)\)/g)) {
				const id = match[1];
				expect(inferenceQuestionIds.has(id), `${c.id} theory.md unknown problem: ${id}`).toBe(true);
				expect(c.problems).toContain(id);
			}
		}
		for (const id of inferenceQuestionIds) {
			const list = refs.get(id) ?? [];
			expect(
				list.length,
				`Inference question ${id} is not linked from any theory chapter`
			).toBeGreaterThan(0);
			expect(
				list.every((r) => Boolean(r.anchor) && !/^practice/i.test(r.heading)),
				`Inference question ${id} should link to a specific concept section anchor`
			).toBe(true);
		}
	});

	it('has a README for every Inference question the curriculum lists', () => {
		// The notes here refer to each other with `[NN-slug]` tokens that the curriculum build resolves, so
		// unlike the production site this repository does not forbid that syntax.
		const readmes = globSync('data/app_data/07-inference/**/README.md');
		expect(readmes.length).toBe(inferenceQuestionIds.size);
	});

	it('has no interactive ::viz embeds and every ::figure names an existing svg', () => {
		let figureCount = 0;
		for (const c of chapters) {
			const md = readFileSync(c.file, 'utf8');
			expect(md, `${c.id} still has a ::viz line`).not.toMatch(/^::viz\b/m);
			expect(rendered.get(c.id)!.html, `${c.id} still renders an interactive mount`).not.toContain(
				'inf-viz'
			);
			const figures = [...md.matchAll(/^::figure ([a-z0-9-]+) \| (.+)$/gm)];
			for (const [, name] of figures) {
				const file = join(dirname(c.file), 'figures', `${name}.svg`);
				expect(existsSync(file), `${c.id} ::figure ${name} has no ${file}`).toBe(true);
			}
			expect(
				(rendered.get(c.id)!.html.match(/<figure class="inf-fig">/g) ?? []).length,
				`${c.id} should inline one plate per ::figure line`
			).toBe(figures.length);
			figureCount += figures.length;
		}
		expect(figureCount).toBeGreaterThan(0);
	});

	it('renders every chapter without KaTeX errors or unresolved problem: links', () => {
		for (const c of chapters) {
			const page = rendered.get(c.id)!;
			expect(page.html).not.toContain('problem:');
			expect(page.html).not.toContain('katex-error');
			expect(page.html).toContain('<details class="answers">');
		}
	});
});
