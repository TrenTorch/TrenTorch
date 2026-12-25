import { readPaperTopics } from '$processes/papers/read-papers';
import { topicSummary } from '$processes/papers/summaries';
import { buildPapersIndexSeo } from '$processes/seo/build-paper-seo';
import type { PageServerLoad } from './$types';

// Runs at build time (the page is prerendered). The papers are read from the folders under
// data/app_data/13-research-papers, so adding one needs no code change.
export const load: PageServerLoad = () => {
	const topics = readPaperTopics();
	return { topics: topics.map(topicSummary), seo: buildPapersIndexSeo(topics) };
};
