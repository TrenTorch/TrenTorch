import { error } from '@sveltejs/kit';
import { listTheorySteps, renderTheory } from '$processes/dsa-theory/read-theory';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = true;

// One prerendered page per step folder that has a theory.md.
export const entries: EntryGenerator = () => listTheorySteps().map(({ step }) => ({ step }));

export const load: PageServerLoad = ({ params }) => {
	const steps = listTheorySteps();
	const index = steps.findIndex((s) => s.step === params.step);
	if (index < 0) error(404, 'Theory not found');
	const current = steps[index];
	const pick = (i: number) => {
		const s = steps[i];
		return s ? { step: s.step, code: String(i + 1).padStart(2, '0'), title: s.title } : null;
	};
	return {
		theory: renderTheory(current),
		index,
		steps: steps.map((s, i) => ({
			step: s.step,
			code: String(i + 1).padStart(2, '0'),
			title: s.title,
			current: i === index
		})),
		prev: pick(index - 1),
		next: pick(index + 1),
		crumbs: [
			{ label: 'TrenTorch', href: '/' },
			{ label: 'Curriculum', href: '/modules' },
			{ label: 'DSA Sheet', href: '/modules/software' },
			{ label: current.title }
		]
	};
};
