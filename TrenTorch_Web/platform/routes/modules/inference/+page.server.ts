import { listInferenceChapters } from '$processes/inference/read-theory';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = () => ({
	chapters: listInferenceChapters().map(({ step, id, title, part, estMinutes, problems }) => ({
		step,
		id,
		title,
		part,
		estMinutes,
		problems
	})),
	crumbs: [
		{ label: 'TrenTorch', href: '/' },
		{ label: 'Curriculum', href: '/modules' },
		{ label: 'Inference' }
	]
});
