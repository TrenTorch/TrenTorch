<script lang="ts">
	import CurriculumReader from '$components/CurriculumReader.svelte';
	import SEO from '$components/SEO.svelte';
	import { resolve } from '$app/paths';
	import { getAiSubjectContext } from '../../../../lib/curriculum-builders';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { buildCourseJsonLd } from '$processes/seo/build-course-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const ctx = $derived(getAiSubjectContext(data.slug)!);
	// A theory chapter belongs to the section it names, and shows as a Read card on that section.
	const chapters = $derived(
		ctx.chapters.map((chapter) => {
			const theory = data.theory
				.filter((t) => t.section === chapter.title)
				.map((t) => ({
					href: resolve('/modules/aisys/[subject]/theory/[chapter]', {
						subject: data.slug,
						chapter: t.step
					}),
					title: t.title,
					minutes: t.estMinutes,
					topics: t.topics
				}));
			return theory.length > 0 ? { ...chapter, theory } : chapter;
		})
	);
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
	switcher={ctx.switcher}
	prevLink={ctx.prevLink}
	nextLink={ctx.nextLink}
	nextCard={ctx.nextCard}
	{chapters}
/>
