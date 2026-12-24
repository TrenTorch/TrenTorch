// Theory chapters for the ML subjects (/modules/aisys/<subject>). Each chapter is a folder
// data/aisys/theory/<subject>/<NN-slug>/ holding a meta.json and a theory.md. A chapter belongs to one
// section of its subject: meta.json names it in `section`, and the subject page shows the chapter as a
// Read card on that section. Rendering is shared with the other theory pages
// (processes/dsa-theory/read-theory.ts): same Markdown, KaTeX and code-highlighting conventions.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
	headingSlug,
	listTheoryStepsIn,
	renderTheory,
	type TheoryStep
} from '../dsa-theory/read-theory';

export const AISYS_THEORY_DIR = join('data', 'aisys', 'theory');

export interface AisysChapter extends TheoryStep {
	/** The subject's URL slug, for example `deep-learning`. */
	subject: string;
	/** A short code such as DL3. */
	id: string;
	/** The title of the section of the subject page this chapter sits on. */
	section: string;
	estMinutes: number;
	prereqs: string[];
	/** Questions (ids) this chapter practises. */
	problems: string[];
}

/** The subjects that have at least one theory chapter. */
export function listAisysTheorySubjects(): string[] {
	if (!existsSync(AISYS_THEORY_DIR)) return [];
	return readdirSync(AISYS_THEORY_DIR)
		.filter((name) => statSync(join(AISYS_THEORY_DIR, name)).isDirectory())
		.sort();
}

export function listAisysChapters(subject: string): AisysChapter[] {
	return listTheoryStepsIn(join(AISYS_THEORY_DIR, subject)).map((step) => {
		const m = step.meta as Partial<AisysChapter> & { title: string };
		return {
			...step,
			subject,
			id: m.id ?? step.step,
			section: m.section ?? '',
			estMinutes: m.estMinutes ?? 0,
			prereqs: m.prereqs ?? [],
			problems: m.problems ?? []
		};
	});
}

export function listAllAisysChapters(): AisysChapter[] {
	return listAisysTheorySubjects().flatMap((subject) => listAisysChapters(subject));
}

/** `[text](problem:<question-id>)` becomes a link to the question in the IDE. */
export function renderAisysChapter(step: TheoryStep) {
	return renderTheory(step, {
		transform: (md) =>
			md.replace(
				/\[([^\]]+)\]\(problem:([A-Za-z0-9_-]+)\)/g,
				(_all, text: string, id: string) => `[${text}](/ide/${id})`
			)
	});
}

/** One line for the chapter header. */
export function chapterMetaLine(c: AisysChapter): string {
	const parts = [`${c.estMinutes} min`];
	if (c.prereqs.length) parts.push(`after ${c.prereqs.join(', ')}`);
	return parts.join(' · ');
}

export interface AisysTheoryRef {
	subject: string;
	chapterId: string;
	chapter: string;
	anchor: string;
	heading: string;
}

let refsCache: Map<string, AisysTheoryRef[]> | null = null;

/** For each question, the chapter sections that practise it (so the IDE can link back to them). */
export function aisysProblemTheoryRefs(): Map<string, AisysTheoryRef[]> {
	if (refsCache) return refsCache;
	const out = new Map<string, AisysTheoryRef[]>();
	for (const c of listAllAisysChapters()) {
		let heading = '';
		let anchor = '';
		let fence = false;
		for (const line of readFileSync(c.file, 'utf8').split('\n')) {
			if (/^```/.test(line)) fence = !fence;
			if (fence) continue;
			const h = /^## (.+)$/.exec(line);
			if (h) {
				heading = h[1];
				anchor = headingSlug(h[1]);
			}
			for (const m of line.matchAll(/\]\(problem:([A-Za-z0-9_-]+)\)/g)) {
				const list = out.get(m[1]) ?? [];
				if (!list.some((r) => r.chapterId === c.id && r.anchor === anchor)) {
					list.push({ subject: c.subject, chapterId: c.id, chapter: c.step, anchor, heading });
				}
				out.set(m[1], list);
			}
		}
	}
	refsCache = out;
	return out;
}
