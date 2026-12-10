<script lang="ts">
	import CurriculumReader from '$components/CurriculumReader.svelte';
	import SEO from '$components/SEO.svelte';
	import { getAiSubjectContext } from '../../../../lib/curriculum-builders';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { buildCourseJsonLd } from '$processes/seo/build-course-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const ctx = $derived(getAiSubjectContext(data.slug)!);
	const chapterNames = $derived(
		ctx.chapters
			.slice(0, 6)
			.map((c) => c.title)
			.join(', ')
	);
	const totalProblems = $derived(
		ctx.chapters.reduce(
			(sum, c) => sum + c.subsections.reduce((s, sub) => s + sub.rows.length, 0),
			0
		)
	);
	const description = $derived(
		`${ctx.part.title}: ${ctx.chapters.length} chapters and ${totalProblems.toLocaleString('en-US')} problems. ${chapterNames}.`
	);
	const path = $derived(`/modules/aisys/${ctx.meta.slug}`);
</script>

<SEO
	title={withSiteName(`${ctx.part.title} · ML · Curriculum`)}
	{description}
	{path}
	cover={ctx.part.id === 'part-reinforcement-learning' ? 'rl' : 'ml'}
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Curriculum', path: '/modules' },
			{ name: 'ML', path: '/modules/aisys' },
			{ name: ctx.part.title, path }
		]),
		buildCourseJsonLd(ctx.part.title, description, path)
	]}
/>

<CurriculumReader
	trackLabel="ML · {ctx.meta.tier}"
	headLabel="ML · {ctx.meta.tier}"
	title={ctx.part.title}
	figureName={ctx.meta.figure}
	figureLive={Boolean(ctx.meta.live)}
	visualizationScope={ctx.meta.slug}
	switcher={ctx.switcher}
	prevLink={ctx.prevLink}
	nextLink={ctx.nextLink}
	nextCard={ctx.nextCard}
	chapters={ctx.chapters}
/>
