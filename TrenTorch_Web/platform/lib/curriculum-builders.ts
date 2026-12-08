import { resolve } from '$app/paths';
import { aiSystemsParts, inferencePart } from '$data/domains';
import type { Part } from '$data/questions';
import type {
	ReaderChapter,
	SwitcherConfig,
	SwitcherGroup
} from '$components/CurriculumReader.svelte';
import { AI_SYSTEMS_META, SUBJECT_BY_PART_ID, type CurriculumTier } from './curriculum';

export function buildSwitcherGroups(currentKey: string): SwitcherGroup[] {
	const groups: SwitcherGroup[] = [];
	const byTier = new Map<CurriculumTier, SwitcherGroup['items']>();

	AI_SYSTEMS_META.forEach((meta, idx) => {
		const part = aiSystemsParts.find((p) => p.id === meta.partId);
		if (!part) return;
		const list = byTier.get(meta.tier) ?? [];
		list.push({
			code: String(idx + 1).padStart(2, '0'),
			label: part.title,
			href: resolve('/modules/aisys/[subject]', { subject: meta.slug }),
			current: currentKey === meta.slug
		});
		byTier.set(meta.tier, list);
	});

	for (const tier of ['Foundations', 'Core', 'Frontier', 'Systems'] as CurriculumTier[]) {
		const items = byTier.get(tier);
		if (items?.length) groups.push({ title: tier, items });
	}

	groups.push({
		title: 'Other tracks',
		items: [
			{
				code: '→',
				label: 'Inference',
				href: resolve('/modules/inference'),
				current: currentKey === 'inference'
			},
			{
				code: '→',
				label: 'GPU Programming',
				href: resolve('/modules/gpu'),
				current: currentKey === 'gpu'
			},
			{
				code: '→',
				label: 'DSA Sheet',
				href: resolve('/modules/software'),
				current: currentKey === 'software'
			},
			{
				code: '→',
				label: 'Research Papers',
				href: resolve('/papers'),
				current: currentKey === 'papers'
			}
		]
	});

	return groups;
}

export function buildTrackSwitcher(
	currentTrack: 'aisys' | 'inference' | 'gpu' | 'software' | 'papers'
): SwitcherConfig {
	const labels: Record<typeof currentTrack, string> = {
		aisys: 'AI Systems',
		inference: 'Inference',
		gpu: 'GPU Programming',
		software: 'DSA Sheet',
		papers: 'Research Papers'
	};
	return {
		code: 'Track',
		label: labels[currentTrack],
		headTitle: 'Tracks',
		allHref: resolve('/modules'),
		groups: [
			{
				items: [
					{
						code: '→',
						label: 'AI Systems',
						href: resolve('/modules/aisys'),
						current: currentTrack === 'aisys'
					},
					{
						code: '→',
						label: 'Inference',
						href: resolve('/modules/inference'),
						current: currentTrack === 'inference'
					},
					{
						code: '→',
						label: 'GPU Programming',
						href: resolve('/modules/gpu'),
						current: currentTrack === 'gpu'
					},
					{
						code: '→',
						label: 'DSA Sheet',
						href: resolve('/modules/software'),
						current: currentTrack === 'software'
					},
					{
						code: '→',
						label: 'Research Papers',
						href: resolve('/papers'),
						current: currentTrack === 'papers'
					}
				]
			}
		]
	};
}

export function partToChapters(part: Part): ReaderChapter[] {
	const sections = part.sections ?? [{ name: part.title, tracks: part.tracks, questions: [] }];
	return sections.map((sec, ci) => ({
		id: `ch-${ci + 1}`,
		num: String(ci + 1).padStart(2, '0'),
		title: sec.name,
		description: sec.description,
		subsections: sec.tracks.map((tr, si) => ({
			id: `ch-${ci + 1}-${si + 1}`,
			title: tr.name,
			rows: tr.questions.map((q) => ({
				id: q.slug,
				title: q.title,
				href: resolve('/ide/[id]', { id: q.slug }),
				difficulty: q.difficulty
			}))
		}))
	}));
}

export function countPart(part: Part): { chapters: number; problems: number } {
	const sections = part.sections ?? [];
	const problems = part.tracks.reduce((sum, t) => sum + t.questions.length, 0);
	return { chapters: sections.length || 1, problems };
}

export function getAiSubjectContext(slug: string) {
	const metaIndex = AI_SYSTEMS_META.findIndex((m) => m.slug === slug);
	if (metaIndex < 0) return null;
	const meta = AI_SYSTEMS_META[metaIndex];
	const part = aiSystemsParts.find((p) => p.id === meta.partId);
	if (!part) return null;

	const prevMeta = metaIndex > 0 ? AI_SYSTEMS_META[metaIndex - 1] : null;
	const nextMeta = metaIndex + 1 < AI_SYSTEMS_META.length ? AI_SYSTEMS_META[metaIndex + 1] : null;
	const prevPart = prevMeta ? aiSystemsParts.find((p) => p.id === prevMeta.partId) : null;
	const nextPart = nextMeta ? aiSystemsParts.find((p) => p.id === nextMeta.partId) : null;

	return {
		meta,
		index: metaIndex,
		part,
		chapters: partToChapters(part),
		switcher: {
			code: String(metaIndex + 1).padStart(2, '0'),
			label: part.title,
			headTitle: 'AI Systems',
			allHref: resolve('/modules'),
			groups: buildSwitcherGroups(meta.slug)
		} satisfies SwitcherConfig,
		prevLink:
			prevMeta && prevPart
				? {
						code: `← ${String(metaIndex).padStart(2, '0')}`,
						label: prevPart.title,
						href: resolve('/modules/aisys/[subject]', { subject: prevMeta.slug })
					}
				: {
						code: '← Track',
						label: 'AI Systems',
						href: resolve('/modules/aisys')
					},
		nextLink:
			nextMeta && nextPart
				? {
						code: `${String(metaIndex + 2).padStart(2, '0')} →`,
						label: nextPart.title,
						href: resolve('/modules/aisys/[subject]', { subject: nextMeta.slug })
					}
				: {
						code: 'All →',
						label: 'Tracks',
						href: resolve('/modules')
					},
		nextCard:
			nextMeta && nextPart
				? {
						label: `Next subject · ${String(metaIndex + 2).padStart(2, '0')}`,
						title: nextPart.title,
						href: resolve('/modules/aisys/[subject]', { subject: nextMeta.slug })
					}
				: null
	};
}

export function getInferenceContext() {
	if (!inferencePart) return null;
	return {
		part: inferencePart,
		chapters: partToChapters(inferencePart),
		switcher: buildTrackSwitcher('inference')
	};
}

export { SUBJECT_BY_PART_ID };
