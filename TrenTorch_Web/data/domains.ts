import type { Path } from '$app/types';
import { curriculum } from './questions';

// The domains /modules is organised by. A domain without an href is planned
// and shows as "Being written" on the hub.
export type DomainId =
	'aisys' | 'inference' | 'gpu' | 'software' | 'papers' | 'system-design' | 'robotics';

export interface Domain {
	id: DomainId;
	title: string;
	blurb: string;
	href?: Path;
}

export const domains: Domain[] = [
	{
		id: 'aisys',
		title: 'AI Systems',
		blurb:
			'Python to production ML, one subsystem at a time. Every chapter ends in code you write and run.',
		href: 'modules/aisys'
	},
	{
		id: 'inference',
		title: 'Inference',
		blurb:
			'Serving models fast: attention variants, the KV cache, batching, sampling and what each costs.',
		href: 'modules/inference'
	},
	{
		id: 'gpu',
		title: 'GPU Programming',
		blurb: 'Understand the GPU from the ground up, and write the kernels that run on it.',
		href: 'modules/gpu'
	},
	{
		id: 'software',
		title: 'DSA Sheet',
		blurb: 'Data structures and algorithms, topic by topic, with the theory behind every pattern.',
		href: 'modules/software'
	},
	{
		id: 'papers',
		title: 'Research Papers',
		blurb:
			'The original paper in your browser, guided line by line, then its core idea coded by you.',
		href: 'papers'
	},
	{
		id: 'system-design',
		title: 'System Design & Architecture',
		blurb: 'Productionizing engineering systems across domains'
	},
	{
		id: 'robotics',
		title: 'Robotics',
		blurb: 'From dynamics and control to vision-language-action models'
	}
];

// Research papers live on /papers, and Inference is its own track (/modules/inference).
const NOT_AI_SYSTEMS = new Set(['part-research-papers', 'part-inference']);

export const aiSystemsParts = curriculum.filter((part) => !NOT_AI_SYSTEMS.has(part.id));
export const inferencePart = curriculum.find((part) => part.id === 'part-inference');
