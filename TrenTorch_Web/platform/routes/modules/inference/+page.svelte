<script lang="ts">
	import CurriculumReader from '$components/CurriculumReader.svelte';
	import SEO from '$components/SEO.svelte';
	import { getInferenceContext } from '../../../lib/curriculum-builders';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { buildCourseJsonLd } from '$processes/seo/build-course-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';

	const ctx = getInferenceContext()!;
	const chapterNames = ctx.chapters
		.slice(0, 6)
		.map((c) => c.title)
		.join(', ');
	const totalProblems = ctx.chapters.reduce(
		(sum, c) => sum + c.subsections.reduce((s, sub) => s + sub.rows.length, 0),
		0
	);
	const description = `Inference: ${ctx.chapters.length} chapters and ${totalProblems.toLocaleString('en-US')} problems. ${chapterNames}.`;
</script>

<SEO
	title={withSiteName('Inference · Curriculum')}
	{description}
	path="/modules/inference"
	cover="inference"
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
	headLabel="Track · Serving"
	title="Inference"
	figureName="inference"
	visualizationScope="inference"
	switcher={ctx.switcher}
	chapters={ctx.chapters}
/>
