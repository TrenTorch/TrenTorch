import { error } from '@sveltejs/kit';
import {
	INFERENCE_PARTS,
	chapterMetaLine,
	listInferenceChapters,
	renderInferenceChapter
} from '$processes/inference/read-theory';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = true;

export const entries: EntryGenerator = () =>
	listInferenceChapters().map(({ step }) => ({ chapter: step }));

export const load: PageServerLoad = ({ params }) => {
	const chapters = listInferenceChapters();
	const index = chapters.findIndex((c) => c.step === params.chapter);
	if (index < 0) error(404, 'Chapter not found');
	const current = chapters[index];
	const pick = (c?: (typeof chapters)[number]) =>
		c ? { step: c.step, id: c.id, title: c.title, part: c.part } : null;

	const partNameById = new Map(INFERENCE_PARTS.map((p) => [p.id, p.name]));

	const partGroups = INFERENCE_PARTS.map((part) => ({
		id: part.id,
		title: `${part.id} · ${part.name}`,
		open: part.id === current.part,
		items: chapters
			.filter((c) => c.part === part.id)
			.map((c) => ({
				code: c.id,
				label: c.title,
				step: c.step,
				current: c.step === current.step
			}))
	})).filter((g) => g.items.length > 0);

	const inPart = chapters.filter((c) => c.part === current.part);
	const partPos = inPart.findIndex((c) => c.step === current.step) + 1;
	const byId = new Map(chapters.map((c) => [c.id, c.title]));
	const prereqCards = current.prereqs.map((id) => ({
		id,
		title: byId.get(id) ?? id
	}));

	return {
		theory: renderInferenceChapter(current),
		chapter: {
			...pick(current)!,
			partName: partNameById.get(current.part) ?? current.part,
			estMinutes: current.estMinutes,
			prereqs: current.prereqs,
			problemCount: current.problems.length,
			partPos,
			partTotal: inPart.length
		},
		partGroups,
		prereqCards,
		meta: chapterMetaLine(current),
		prev: pick(chapters[index - 1]),
		next: pick(chapters[index + 1]),
		crumbs: [
			{ label: 'TrenTorch', href: '/' },
			{ label: 'Curriculum', href: '/modules' },
			{ label: 'Inference', href: '/modules/inference' },
			{ label: `${current.id} · ${current.title}` }
		]
	};
};
