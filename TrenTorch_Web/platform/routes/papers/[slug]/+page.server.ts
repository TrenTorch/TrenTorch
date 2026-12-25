import { error } from '@sveltejs/kit';
import { readPaperTopics } from '$processes/papers/read-papers';
import { renderGuide } from '$processes/papers/render-guide';
import { topicSummary } from '$processes/papers/summaries';
import { buildPaperSeo, buildPaperTopicSeo } from '$processes/seo/build-paper-seo';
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
	if (topic)
		return {
			kind: 'topic' as const,
			topic: topicSummary(topic),
			seo: buildPaperTopicSeo(topic)
		};

	for (const t of topics) {
		const paper = t.papers.find((p) => p.slug === params.slug);
		if (paper) {
			return {
				kind: 'paper' as const,
				paper,
				topic: { slug: t.slug, title: t.title },
				rendered: paper.guide ? renderGuide(paper.guide) : null,
				// Built here, at build time, so the guide's glossary and the exercise list are not
				// re-derived (or shipped) in the browser just to write the page's metadata.
				seo: buildPaperSeo(paper, t)
			};
		}
	}
	error(404, 'Not found');
};
