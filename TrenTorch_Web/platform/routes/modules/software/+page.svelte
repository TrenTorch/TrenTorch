<script lang="ts">
	import { resolve } from '$app/paths';
	import CurriculumReader, { type ReaderChapter } from '$components/CurriculumReader.svelte';
	import SEO from '$components/SEO.svelte';
	import { dsaSteps } from '$data/dsa-sheet';
	import { buildTrackSwitcher } from '../../../lib/curriculum-builders';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { buildCourseJsonLd } from '$processes/seo/build-course-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';

	const chapters: ReaderChapter[] = dsaSteps.map((step, idx) => ({
		id: `ch-${idx + 1}`,
		num: String(idx + 1).padStart(2, '0'),
		title: step.title,
		// The DSA theory is written per step, so the Read card sits on the chapter and not on each topic.
		theory: step.hasTheory
			? [{ href: resolve('/modules/software/theory/[step]', { step: step.id }) }]
			: undefined,
		subsections: step.topics.map((topic, ti) => ({
			id: `ch-${idx + 1}-${ti + 1}`,
			title: topic.title,
			rows: topic.questions.map((q) => ({
				id: q.id,
				title: q.title,
				href: resolve('/ide/[id]', { id: q.id }),
				difficulty: q.difficulty
			}))
		}))
	}));

	const switcher = buildTrackSwitcher('software');
	const totalProblems = chapters.reduce(
		(sum, c) => sum + c.subsections.reduce((s, sub) => s + sub.rows.length, 0),
		0
	);
	const description = `DSA Sheet: ${chapters.length} chapters and ${totalProblems.toLocaleString('en-US')} problems. ${chapters
		.slice(0, 6)
		.map((c) => c.title)
		.join(', ')}.`;
</script>

<SEO
	title={withSiteName('DSA Sheet · Curriculum')}
	{description}
	path="/modules/software"
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Curriculum', path: '/modules' },
			{ name: 'DSA Sheet', path: '/modules/software' }
		]),
		buildCourseJsonLd('DSA Sheet', description, '/modules/software')
	]}
/>

<CurriculumReader
	trackLabel="DSA Sheet"
	headLabel="Track · DSA"
	title="DSA Sheet"
	figureName="dsa-search"
	figureLive={true}
	{switcher}
	{chapters}
	closer={{
		ill: 'summit',
		quote: 'Grandmasters aren’t made by courses, they’re made by consistency.',
		sub: 'Every hard problem, every contest, every wrong answer is a step toward the summit.'
	}}
/>
