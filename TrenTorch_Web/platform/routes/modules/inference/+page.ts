import type { PageLoad } from './$types';

export const prerender = true;

export const load: PageLoad = () => ({
	crumbs: [
		{ label: 'TrenTorch', href: '/' },
		{ label: 'Curriculum', href: '/modules' },
		{ label: 'Inference' }
	]
});
