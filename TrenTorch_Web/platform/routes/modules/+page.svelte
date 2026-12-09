<script lang="ts">
	import { resolve } from '$app/paths';
	import SEO from '$components/SEO.svelte';
	import { aiSystemsParts, domains, inferencePart, type DomainId } from '$data/domains';
	import { dsaQuestions, dsaSteps } from '$data/dsa-sheet';
	import {
		AI_SYSTEMS_META,
		FOLDER_COVERS,
		FOLDER_TINTS,
		FOLDER_TOPICS
	} from '../../lib/curriculum';
	import { gateBehindSignIn } from '$processes/auth/gate-behind-sign-in';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { buildCourseJsonLd } from '$processes/seo/build-course-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const aiChapters = aiSystemsParts.reduce((sum, part) => sum + (part.sections?.length ?? 0), 0);
	const aiProblems = aiSystemsParts.reduce(
		(sum, part) => sum + part.tracks.reduce((s, t) => s + t.questions.length, 0),
		0
	);
	const infChapters = inferencePart?.sections?.length ?? 0;
	const infProblems = inferencePart?.tracks.reduce((sum, t) => sum + t.questions.length, 0) ?? 0;

	const metaLine = $derived<Partial<Record<DomainId, string>>>({
		aisys: `${aiSystemsParts.length} subjects · ${aiChapters} chapters · ${aiProblems.toLocaleString('en-US')} problems`,
		inference: `${infChapters} chapters · ${infProblems.toLocaleString('en-US')} problems`,
		gpu: `${data.cudaChapters} chapters · ${data.cudaIds.length.toLocaleString('en-US')} problems`,
		software: `${dsaSteps.length} chapters · ${dsaQuestions.length.toLocaleString('en-US')} problems`,
		papers: `${data.paperTracks} chapters · ${data.paperCount.toLocaleString('en-US')} papers`
	});

	const totalProblems = $derived(
		aiProblems + infProblems + data.cudaIds.length + dsaQuestions.length + data.paperCount
	);

	const aiSubjects = AI_SYSTEMS_META.flatMap((meta) => {
		const part = aiSystemsParts.find((p) => p.id === meta.partId);
		return part ? [{ slug: meta.slug, title: part.title }] : [];
	});
</script>

<SEO
	title={withSiteName('Curriculum')}
	description="The TrenTorch curriculum: ML, inference, GPU programming, the DSA sheet and research papers. {totalProblems.toLocaleString(
		'en-US'
	)} problems, every one written as code and tested in your browser."
	path="/modules"
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Curriculum', path: '/modules' }
		]),
		buildCourseJsonLd(
			'The TrenTorch curriculum',
			'ML, inference, GPU programming, the DSA sheet and research papers, learned by writing the code.',
			'/modules'
		)
	]}
/>

<main id="main" class="hub">
	<header class="hub-h">
		<span class="label"><span class="sq" aria-hidden="true"></span>Curriculum</span>
		<h1>Pick where to start.</h1>
	</header>

	<div class="folders hub-f">
		{#each domains as domain, index (domain.id)}
			{@const tint = FOLDER_TINTS[domain.id]}
			{@const cover = FOLDER_COVERS[domain.id]}
			{#if domain.href}
				<a
					class="folder {tint}"
					href={resolve(domain.href as '/')}
					style="--fi:{index}"
					onclick={gateBehindSignIn}
				>
					<span class="f-tab"></span>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
					{@html cover}
					<div class="f-meta">
						<b>{domain.title}</b>
						<span>{domain.blurb}</span>
						{#if FOLDER_TOPICS[domain.id]}
							<ul class="f-topics" aria-label="Includes">
								{#each FOLDER_TOPICS[domain.id] ?? [] as topic (topic)}
									<li>{topic}</li>
								{/each}
							</ul>
						{/if}
						{#if metaLine[domain.id]}
							<em class="open">{metaLine[domain.id]}</em>
						{/if}
						<span class="f-more" aria-hidden="true">Show all topics<i>→</i></span>
					</div>
				</a>
			{:else}
				<div class="folder {tint} soon" style="--fi:{index}">
					<span class="f-tab"></span>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
					{@html cover}
					<div class="f-meta">
						<b>{domain.title}</b>
						<span>{domain.blurb}</span>
						<em class="soon">Being written</em>
					</div>
				</div>
			{/if}
		{/each}
	</div>

	<nav class="hub-jump" aria-label="Jump to an ML subject">
		<span class="label">ML</span>
		{#each aiSubjects as subj (subj.slug)}
			<a
				href={resolve('/modules/aisys/[subject]', { subject: subj.slug })}
				onclick={gateBehindSignIn}
			>
				{subj.title}
			</a>
		{/each}
	</nav>
</main>
