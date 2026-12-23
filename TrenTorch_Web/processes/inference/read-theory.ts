// Inference track theory chapters. Each folder under data/inference/theory holds a meta.json and
// theory.md and renders at /modules/inference/theory/<chapter>. Rendering reuses the shared Markdown
// + KaTeX + code-highlighting pipeline in processes/dsa-theory/read-theory.ts.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { listTheoryStepsIn, renderTheory, type TheoryStep } from '../dsa-theory/read-theory';

export const INFERENCE_THEORY_DIR = join('data', 'inference', 'theory');

export const INFERENCE_PARTS: { id: string; name: string }[] = [
	{ id: 'A', name: 'Inference Foundations' },
	{ id: 'B', name: 'Core Inference Mechanics' },
	{ id: 'C', name: 'Advanced Serving & Optimization' }
];

export interface InferenceChapter extends TheoryStep {
	/** A1, B1, C1 ... */
	id: string;
	part: string;
	estMinutes: number;
	prereqs: string[];
	/** Real question IDs (slugs) this chapter practises; empty for standalone foundation chapters. */
	problems: string[];
}

export function listInferenceChapters(): InferenceChapter[] {
	return listTheoryStepsIn(INFERENCE_THEORY_DIR).map((step) => {
		const m = step.meta as Partial<InferenceChapter> & { title: string };
		return {
			...step,
			id: m.id ?? step.step,
			part: m.part ?? '',
			estMinutes: m.estMinutes ?? 0,
			prereqs: m.prereqs ?? [],
			problems: m.problems ?? []
		};
	});
}

const attr = (text: string) =>
	text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * Renders a chapter. Three additions on top of plain Markdown:
 * - `[text](problem:<question-id>)` links to `/ide/<question-id>`.
 * - A line `::figure <name> | <caption>` inlines `figures/<name>.svg` (see build-figures.mjs).
 *   Inlining lets the theme stylesheet repaint the plate.
 * - A line `::viz <id> | <title>` marks where the page mounts an interactive figure.
 */
export function renderInferenceChapter(step: TheoryStep) {
	const figures = join(dirname(step.file), 'figures');
	return renderTheory(step, {
		transform: (md) =>
			md
				.replace(/^::figure ([a-z0-9-]+) \| (.+)$/gm, (_all, name: string, caption: string) => {
					const svg = readFileSync(join(figures, `${name}.svg`), 'utf8').trim();
					return `<figure class="inf-fig">${svg}<figcaption>${attr(caption)}</figcaption></figure>`;
				})
				.replace(
					/^::viz ([a-z0-9-]+) \| (.+)$/gm,
					(_all, id: string, title: string) =>
						`<div class="inf-viz" data-viz="${id}" data-title="${attr(title)}"></div>`
				)
				.replace(
					/\[([^\]]+)\]\(problem:([a-z0-9-]+)\)/g,
					(_all, text: string, id: string) => `[${text}](/ide/${id})`
				)
	});
}

/** One line for the chapter header. */
export function chapterMetaLine(c: InferenceChapter): string {
	const parts = [`${c.estMinutes} min`];
	if (c.prereqs.length) parts.push(`after ${c.prereqs.join(', ')}`);
	return parts.join(' · ');
}
