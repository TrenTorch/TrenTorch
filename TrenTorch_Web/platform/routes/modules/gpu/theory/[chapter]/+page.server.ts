import { error } from '@sveltejs/kit';
import { chapterMetaLine, listCudaChapters, renderCudaChapter } from '$processes/cuda/read-course';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = true;

const PARTS: Record<string, string> = {
	A: 'GPU Foundations',
	B: 'The Programming Model',
	C: 'Control Flow',
	D: 'Memory Performance',
	E: 'Parallel Patterns',
	F: 'Advanced and Systems',
	G: 'Calculation Workbook'
};

export const entries: EntryGenerator = () =>
	listCudaChapters().map(({ step }) => ({ chapter: step }));

export const load: PageServerLoad = ({ params }) => {
	const chapters = listCudaChapters();
	const index = chapters.findIndex((c) => c.step === params.chapter);
	if (index < 0) error(404, 'Chapter not found');
	const current = chapters[index];
	const pick = (c?: (typeof chapters)[number]) =>
		c ? { step: c.step, id: c.id, title: c.title, part: c.part } : null;

	const partGroups = Object.entries(PARTS)
		.map(([partId, name]) => ({
			id: partId,
			title: `${partId} · ${name}`,
			open: partId === current.part,
			items: chapters
				.filter((c) => c.part === partId)
				.map((c) => ({
					code: c.id,
					label: c.title,
					step: c.step,
					current: c.step === current.step
				}))
		}))
		.filter((g) => g.items.length > 0);

	const inPart = chapters.filter((c) => c.part === current.part);
	const partPos = inPart.findIndex((c) => c.step === current.step) + 1;
	const byId = new Map(chapters.map((c) => [c.id, c.title]));
	const prereqCards = current.prereqs.map((id) => ({
		id,
		title: byId.get(id) ?? id
	}));

	return {
		theory: renderCudaChapter(current),
		chapter: {
			...pick(current)!,
			partName: PARTS[current.part] ?? current.part,
			estMinutes: current.estMinutes,
			pmpp: current.pmpp,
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
			{ label: 'GPU Programming', href: '/modules/gpu' },
			{ label: `${current.id} · ${current.title}` }
		]
	};
};
