<script lang="ts">
	import { resolve } from '$app/paths';
	import CurriculumReader, { type ReaderChapter } from '$components/CurriculumReader.svelte';
	import SEO from '$components/SEO.svelte';
	import { inferencePart } from '$data/domains';
	import { buildTrackSwitcher } from '../../../lib/curriculum-builders';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { buildCourseJsonLd } from '$processes/seo/build-course-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const PARTS: { id: string; name: string; description: string }[] = [
		{
			id: 'A',
			name: 'Inference Foundations',
			description:
				'Standalone theory from the ground up: how encode/decode maps text to tokens, how encoder-decoder and decoder-only models generate autoregressively, and why prefill and decode hit opposite hardware ceilings.'
		},
		{
			id: 'B',
			name: 'Core Inference Mechanics',
			description:
				'Hands-on mechanics from very basic encode/decode and temperature sampling through attention variants, KV caching, decoding control, serving SLIs, and INT8 quantization.'
		},
		{
			id: 'C',
			name: 'Advanced Serving & Optimization',
			description:
				'Production inference engineering: MLA, PagedAttention, speculative decoding, low-bit INT4/NF4/FP8 quantization, continuous batching, roofline capacity planning, and interpretability.'
		},
		{
			id: 'D',
			name: 'Serving at Scale',
			description:
				'Systems-level theory for production: splitting a model across GPUs, mixture-of-experts, long context, disaggregated prefill and decode, choosing and validating quantization, and benchmarking, capacity planning and debugging.'
		}
	];

	const questionById = $derived(
		new Map(
			(inferencePart?.tracks ?? []).flatMap((t) => t.questions.map((q) => [q.slug, q] as const))
		)
	);

	const ideHref = (id: string, returnTo: string) =>
		`${resolve('/ide/[id]', { id })}?returnTo=${encodeURIComponent(returnTo)}`;

	const chapters = $derived.by((): ReaderChapter[] => {
		const out: ReaderChapter[] = [];
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const assigned = new Set<string>();

		PARTS.forEach((part, idx) => {
			const num = String(idx + 1).padStart(2, '0');
			const partChapters = data.chapters.filter((c) => c.part === part.id);
			const subsections = partChapters.map((c, si) => {
				const returnTo = `/modules/inference#ch-${idx + 1}-${si + 1}`;
				const rows = (c.problems ?? [])
					.map((slug) => questionById.get(slug))
					.filter((q): q is NonNullable<typeof q> => Boolean(q))
					.map((q) => {
						assigned.add(q.slug);
						return {
							id: q.slug,
							title: q.title,
							href: ideHref(q.slug, returnTo),
							difficulty: q.difficulty
						};
					});
				return {
					id: `ch-${idx + 1}-${si + 1}`,
					title: c.title,
					theoryHref: resolve('/modules/inference/theory/[chapter]', { chapter: c.step }),
					theoryMinutes: c.estMinutes,
					theoryTopics: c.topics,
					rows
				};
			});

			out.push({
				id: `ch-${idx + 1}`,
				num,
				title: part.name,
				description: part.description,
				subsections
			});
		});

		const unlinked = [...questionById.values()].filter((q) => !assigned.has(q.slug));
		if (unlinked.length > 0 && out.length > 0) {
			const idx = out.length;
			out.push({
				id: `ch-${idx + 1}`,
				num: String(idx + 1).padStart(2, '0'),
				title: 'Additional Inference Practice',
				subsections: [
					{
						id: `ch-${idx + 1}-1`,
						title: 'Inference practice',
						rows: unlinked.map((q) => ({
							id: q.slug,
							title: q.title,
							href: ideHref(q.slug, `/modules/inference#ch-${idx + 1}-1`),
							difficulty: q.difficulty
						}))
					}
				]
			});
		}

		return out;
	});

	const switcher = buildTrackSwitcher('inference');
	const totalProblems = $derived(
		chapters.reduce((sum, c) => sum + c.subsections.reduce((s, sub) => s + sub.rows.length, 0), 0)
	);
	const description = $derived(
		`Inference: ${chapters.length} chapters and ${totalProblems.toLocaleString('en-US')} problems. ${PARTS.map((p) => p.name).join(', ')}.`
	);
</script>

<SEO
	title={withSiteName('Inference · Curriculum')}
	{description}
	path="/modules/inference"
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Curriculum', path: '/modules' },
			{ name: 'Inference', path: '/modules/inference' }
		]),
		buildCourseJsonLd('Inference', description, '/modules/inference')
	]}
/>

<CurriculumReader
	trackLabel="Inference"
	headLabel="Track · Foundations to Serving"
	title="Inference"
	figureName="inference"
	{switcher}
	{chapters}
/>
