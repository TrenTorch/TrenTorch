import { error } from '@sveltejs/kit';
import { aiSystemsParts } from '$data/domains';
import { AI_SYSTEMS_META, SUBJECT_BY_SLUG } from '../../../../lib/curriculum';
import type { EntryGenerator, PageLoad } from './$types';

export const prerender = true;

export const entries: EntryGenerator = () => AI_SYSTEMS_META.map(({ slug }) => ({ subject: slug }));

export const load: PageLoad = ({ params, data }) => {
	const meta = SUBJECT_BY_SLUG.get(params.subject);
	const part = meta ? aiSystemsParts.find((p) => p.id === meta.partId) : undefined;
	if (!meta || !part) error(404, 'Subject not found');

	return {
		...data,
		slug: meta.slug,
		crumbs: [
			{ label: 'TrenTorch', href: '/' },
			{ label: 'Curriculum', href: '/modules' },
			{ label: 'ML', href: '/modules/aisys' },
			{ label: part.title }
		]
	};
};
