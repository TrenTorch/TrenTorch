import { readPaperTopics } from '$processes/papers/read-papers';
import type { Paper, PaperTopic } from '$processes/papers/types';

// The papers are read from ~400 small files; reading them once per question page would repeat that
// for every one of the ~2000 pages of a build.
let cache: { topics: PaperTopic[]; byExercise: Map<string, { paper: Paper; topic: PaperTopic }> };

function load() {
	if (!cache) {
		const topics = readPaperTopics();
		const byExercise = new Map<string, { paper: Paper; topic: PaperTopic }>();
		for (const topic of topics) {
			for (const paper of topic.papers) {
				for (const impl of paper.implementations) byExercise.set(impl.slug, { paper, topic });
			}
		}
		cache = { topics, byExercise };
	}
	return cache;
}

export function cachedPaperTopics(): PaperTopic[] {
	return load().topics;
}

/** The paper (and its topic) whose exercise this question is. */
export function findPaperForExercise(
	slug: string
): { paper: Paper; topic: PaperTopic } | undefined {
	return load().byExercise.get(slug);
}
