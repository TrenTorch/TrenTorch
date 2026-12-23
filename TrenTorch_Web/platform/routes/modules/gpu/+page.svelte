<script lang="ts">
	import { resolve } from '$app/paths';
	import CurriculumReader, { type ReaderChapter } from '$components/CurriculumReader.svelte';
	import SEO from '$components/SEO.svelte';
	import { buildTrackSwitcher } from '../../../lib/curriculum-builders';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { buildCourseJsonLd } from '$processes/seo/build-course-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const PARTS: { id: string; name: string }[] = [
		{ id: 'A', name: 'GPU Foundations' },
		{ id: 'B', name: 'The Programming Model' },
		{ id: 'C', name: 'Control Flow' },
		{ id: 'D', name: 'Memory Performance' },
		{ id: 'E', name: 'Parallel Patterns' },
		{ id: 'F', name: 'Advanced and Systems' },
		{ id: 'G', name: 'Calculation Workbook' }
	];

	const problemByNumber = $derived(new Map(data.problems.map((p) => [p.number, p])));
	const ideHref = (id: string, returnTo: string) =>
		`${resolve('/ide/[id]', { id })}?returnTo=${encodeURIComponent(returnTo)}`;

	const chapters = $derived.by((): ReaderChapter[] => {
		const out: ReaderChapter[] = [];
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const assigned = new Set<string>();
		PARTS.forEach((part, idx) => {
			const num = String(idx + 1).padStart(2, '0');
			if (part.id === 'G' && data.workbookSections?.length) {
				const wbHref = resolve('/modules/gpu/theory/[chapter]', {
					chapter: 'the-calculation-workbook'
				});
				out.push({
					id: `ch-${idx + 1}`,
					num,
					title: part.name,
					subsections: data.workbookSections.map((sec, si) => ({
						id: `ch-${idx + 1}-${si + 1}`,
						title: sec.title,
						theoryHref: wbHref,
						rows: sec.rows.map((r) => ({
							id: r.id,
							title: r.title,
							href: wbHref
						}))
					}))
				});
				return;
			}
			const partChapters = data.chapters.filter((c) => c.part === part.id);
			const subsections = partChapters.map((c, si) => {
				const returnTo = `/modules/gpu#ch-${idx + 1}-${si + 1}`;
				const rows = (c.problems ?? [])
					.map((numCode) => problemByNumber.get(numCode))
					.filter((p): p is NonNullable<typeof p> => Boolean(p))
					.map((p) => {
						assigned.add(p.id);
						return {
							id: p.id,
							title: p.title,
							href: ideHref(p.id, returnTo),
							difficulty: p.difficulty
						};
					});
				return {
					id: `ch-${idx + 1}-${si + 1}`,
					title: `${c.id} · ${c.title}`,
					theoryHref: resolve('/modules/gpu/theory/[chapter]', { chapter: c.step }),
					theoryMinutes: c.estMinutes,
					theoryTopics: c.topics,
					rows
				};
			});
			// Fallback: if any problem belongs to a stage not linked to a theory chapter yet
			out.push({
				id: `ch-${idx + 1}`,
				num,
				title: part.name,
				subsections
			});
		});

		// Ensure every problem in data.problems is reachable even if a theory chapter didn't list it
		const unlinked = data.problems.filter((p) => !assigned.has(p.id));
		if (unlinked.length > 0 && out.length > 0) {
			const idx = out.length;
			out.push({
				id: `ch-${idx + 1}`,
				num: String(idx + 1).padStart(2, '0'),
				title: 'Additional Kernel Problems',
				subsections: [
					{
						id: `ch-${idx + 1}-1`,
						title: 'Kernel practice',
						rows: unlinked.map((p) => ({
							id: p.id,
							title: p.title,
							href: ideHref(p.id, `/modules/gpu#ch-${idx + 1}-1`),
							difficulty: p.difficulty
						}))
					}
				]
			});
		}
		return out;
	});

	const switcher = buildTrackSwitcher('gpu');
	const totalProblems = $derived(
		chapters.reduce((s, c) => s + c.subsections.reduce((ss, sub) => ss + sub.rows.length, 0), 0)
	);
	const description = $derived(
		`GPU Programming: ${chapters.length} chapters and ${totalProblems} problems. ${PARTS.slice(0, 6)
			.map((p) => p.name)
			.join(', ')}.`
	);
</script>

<SEO
	title={withSiteName('GPU Programming · Curriculum')}
	{description}
	path="/modules/gpu"
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Curriculum', path: '/modules' },
			{ name: 'GPU Programming', path: '/modules/gpu' }
		]),
		buildCourseJsonLd('GPU Programming', description, '/modules/gpu')
	]}
/>

<CurriculumReader
	trackLabel="GPU Programming"
	headLabel="Track · Parts A–G"
	title="GPU Programming"
	figureName="kernel-3d"
	figureLive={true}
	{switcher}
	{chapters}
	closer={{
		ill: 'climb',
		quote:
			'Neural networks were out of fashion for decades. Geoffrey Hinton kept training them anyway, and later shared a Nobel Prize for it.',
		sub: 'You don’t need to follow the trend. Believing in your intuition is what it takes.'
	}}
/>
