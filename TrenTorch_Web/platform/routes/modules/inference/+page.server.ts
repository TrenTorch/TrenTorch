import { listInferenceChapters } from '$processes/inference/read-theory';
import { theoryTopics } from '$processes/dsa-theory/theory-topics';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = () => ({
	chapters: listInferenceChapters().map(
		({ step, id, title, part, estMinutes, problems, file }) => ({
			step,
			id,
			title,
			part,
			estMinutes,
			problems,
			topics: theoryTopics(file)
		})
	),
	crumbs: [
		{ label: 'TrenTorch', href: '/' },
		{ label: 'Curriculum', href: '/modules' },
		{ label: 'Inference' }
	]
});
