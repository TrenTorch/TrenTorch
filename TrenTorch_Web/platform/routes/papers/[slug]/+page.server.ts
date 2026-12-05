import { error } from '@sveltejs/kit';
import { readPaperTopics } from '$processes/papers/read-papers';
import { renderGuide } from '$processes/papers/render-guide';
import { topicSummary } from '$processes/papers/summaries';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = true;

// Topic slugs and paper slugs share this namespace (the loader refuses a clash), so one
// prerendered page per topic and per paper; a new folder gets its page automatically.
export const entries: EntryGenerator = () => {
	const topics = readPaperTopics();
	return [
		...topics.map((topic) => ({ slug: topic.slug })),
		...topics.flatMap((topic) => topic.papers.map((paper) => ({ slug: paper.slug })))
	];
};

export const load: PageServerLoad = ({ params }) => {
	const topics = readPaperTopics();
	const topic = topics.find((t) => t.slug === params.slug);
	if (topic) return { kind: 'topic' as const, topic: topicSummary(topic) };

	for (const t of topics) {
		const paper = t.papers.find((p) => p.slug === params.slug);
		if (paper) {
			return {
				kind: 'paper' as const,
				paper,
				topic: { slug: t.slug, title: t.title },
				rendered: paper.guide ? renderGuide(paper.guide) : null
			};
		}
	}
	error(404, 'Not found');
};
