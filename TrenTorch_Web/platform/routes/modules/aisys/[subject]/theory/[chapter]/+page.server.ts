import { error } from '@sveltejs/kit';
import { aiSystemsParts } from '$data/domains';
import {
	chapterMetaLine,
	listAisysChapters,
	listAisysTheorySubjects,
	renderAisysChapter
} from '$processes/aisys-theory/read-theory';
import { SUBJECT_BY_SLUG } from '../../../../../../lib/curriculum';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = true;

export const entries: EntryGenerator = () =>
	listAisysTheorySubjects().flatMap((subject) =>
		listAisysChapters(subject).map(({ step }) => ({ subject, chapter: step }))
	);

export const load: PageServerLoad = ({ params }) => {
	const meta = SUBJECT_BY_SLUG.get(params.subject);
	const part = meta ? aiSystemsParts.find((p) => p.id === meta.partId) : undefined;
	if (!meta || !part) error(404, 'Subject not found');

	const chapters = listAisysChapters(params.subject);
	const index = chapters.findIndex((c) => c.step === params.chapter);
	if (index < 0) error(404, 'Chapter not found');
	const current = chapters[index];
	const pick = (c?: (typeof chapters)[number]) =>
		c ? { step: c.step, id: c.id, title: c.title, section: c.section } : null;

	// The nav lists the chapters under the section of the subject page that they belong to.
	const partGroups = part.sections
		.map((section) => ({
			id: section.name,
			title: section.name,
			open: section.name === current.section,
			items: chapters
				.filter((c) => c.section === section.name)
				.map((c) => ({
					code: c.id,
					label: c.title,
					step: c.step,
					current: c.step === current.step
				}))
		}))
		.filter((g) => g.items.length > 0);

	const inSection = chapters.filter((c) => c.section === current.section);
	const sectionPos = inSection.findIndex((c) => c.step === current.step) + 1;
	const byId = new Map(chapters.map((c) => [c.id, c.title]));

	return {
		theory: renderAisysChapter(current),
		subject: { slug: meta.slug, title: part.title },
		chapter: {
			...pick(current)!,
			estMinutes: current.estMinutes,
			prereqs: current.prereqs,
			problemCount: current.problems.length,
			sectionPos,
			sectionTotal: inSection.length
		},
		partGroups,
		prereqCards: current.prereqs.map((id) => ({ id, title: byId.get(id) ?? id })),
		meta: chapterMetaLine(current),
		prev: pick(chapters[index - 1]),
		next: pick(chapters[index + 1]),
		crumbs: [
			{ label: 'TrenTorch', href: '/' },
			{ label: 'Curriculum', href: '/modules' },
			{ label: 'ML', href: '/modules/aisys' },
			{ label: part.title, href: `/modules/aisys/${meta.slug}` },
			{ label: `${current.id} · ${current.title}` }
		]
	};
};
