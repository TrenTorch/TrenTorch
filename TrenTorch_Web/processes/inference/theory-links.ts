// Bidirectional theory <-> problem links for Inference. Chapters link to problems via
// `[Title](problem:<id>)`; every problem in the IDE automatically receives "Theory for this problem"
// links pointing back to the exact chapter section that covers it.
import { readFileSync } from 'node:fs';
import { headingSlug } from '../dsa-theory/read-theory';
import { listInferenceChapters } from './read-theory';

export interface InferenceTheoryRef {
	chapterId: string;
	chapter: string;
	anchor: string;
	heading: string;
}

let cache: Map<string, InferenceTheoryRef[]> | null = null;

export function inferenceProblemTheoryRefs(): Map<string, InferenceTheoryRef[]> {
	if (cache) return cache;
	const out = new Map<string, InferenceTheoryRef[]>();
	for (const c of listInferenceChapters()) {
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
			for (const m of line.matchAll(/\]\(problem:([a-z0-9-]+)\)/g)) {
				const list = out.get(m[1]) ?? [];
				if (!list.some((r) => r.chapterId === c.id && r.anchor === anchor)) {
					list.push({ chapterId: c.id, chapter: c.step, anchor, heading });
				}
				out.set(m[1], list);
			}
		}
	}
	// Prefer specific concept sections over the trailing "## Practice" summary when both exist.
	for (const [id, list] of out) {
		const specific = list.filter((r) => !/^practice/i.test(r.heading));
		if (specific.length > 0) out.set(id, specific);
	}
	cache = out;
	return out;
}
