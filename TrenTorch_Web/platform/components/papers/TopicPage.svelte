<script lang="ts">
	import { resolve } from '$app/paths';
	import Fuse from 'fuse.js';
	import { ArrowLeft, Check, RotateCcw } from '@lucide/svelte';
	import FilterBar from '$components/FilterBar.svelte';
	import SEO from '$components/SEO.svelte';
	import { solved } from '$processes/progress-tracking/solved.svelte';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { TopicSummary } from '$processes/papers/summaries';

	let { topic }: { topic: TopicSummary } = $props();

	const pad = (n: number) => String(n).padStart(2, '0');
	const kindLabel = { foundational: 'Foundational', breakthrough: 'Breakthrough' } as const;
	const isPaperSolved = (paper: TopicSummary['papers'][number]) =>
		paper.exerciseSlugs.length > 0 && paper.exerciseSlugs.every((slug) => solved.isSolved(slug));

	const VIEWS = [
		{ value: 'foundational', label: 'Foundational' },
		{ value: 'breakthrough', label: 'Breakthrough' }
	];
	const difficulties = ['Beginner', 'Intermediate', 'Advanced'];
	const statuses = [
		{ value: 'all', label: 'All papers' },
		{ value: 'solved', label: 'Solved' },
		{ value: 'unsolved', label: 'Unsolved' }
	];

	let searchQuery = $state('');
	let selectedKind = $state('');
	let selectedLevel = $state('');
	let selectedStatus = $state<'all' | 'solved' | 'unsolved'>('all');

	const searchIndex = $derived(
		new Fuse(
			topic.papers.map((p) => ({ ...p, yearText: String(p.year) })),
			{
				keys: [
					{ name: 'title', weight: 2 },
					{ name: 'authors', weight: 1.2 },
					{ name: 'yearText', weight: 0.8 }
				],
				threshold: 0.35,
				ignoreLocation: true
			}
		)
	);
	const matchingSlugs = $derived.by(() => {
		const q = searchQuery.trim();
		if (!q) return null;
		return new Set(searchIndex.search(q).map((r) => r.item.slug));
	});

	const filteredPapers = $derived(
		topic.papers.filter((paper) => {
			if (matchingSlugs && !matchingSlugs.has(paper.slug)) return false;
			if (selectedKind && paper.kind !== selectedKind) return false;
			if (selectedLevel && paper.level !== selectedLevel) return false;
			if (selectedStatus === 'solved' && !isPaperSolved(paper)) return false;
			if (selectedStatus === 'unsolved' && isPaperSolved(paper)) return false;
			return true;
		})
	);

	function resetFilters() {
		searchQuery = '';
		selectedKind = '';
		selectedLevel = '';
		selectedStatus = 'all';
	}
</script>

<SEO
	title={withSiteName(`${topic.title}: research papers`)}
	description={topic.description}
	path={`/papers/${topic.slug}`}
	jsonLd={buildBreadcrumbJsonLd([
		{ name: 'Home', path: '/' },
		{ name: 'Research papers', path: '/papers' },
		{ name: topic.title, path: `/papers/${topic.slug}` }
	])}
/>

<main class="mx-auto w-full max-w-[860px] space-y-6 px-4 pt-8 pb-20 sm:px-5 md:px-6 md:pt-10">
	<header class="dot-texture">
		<a
			href={resolve('/papers')}
			class="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-secondary/50 px-3.5 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
		>
			<ArrowLeft class="size-3.5" aria-hidden="true" />
			All tracks
		</a>
		<h1 class="mb-2 font-mono text-3xl font-bold tracking-tight sm:text-4xl">{topic.title}</h1>
		<p class="max-w-2xl text-lg text-muted-foreground">{topic.description}</p>
	</header>

	<FilterBar
		bind:view={selectedKind}
		views={VIEWS}
		bind:query={searchQuery}
		bind:difficulty={selectedLevel}
		bind:status={selectedStatus}
		{difficulties}
		{statuses}
		resultCount={filteredPapers.length}
		total={topic.papers.length}
		placeholder="Search papers or authors..."
		noun="paper"
	/>

	{#if filteredPapers.length === 0}
		<p class="py-12 text-center text-sm text-muted-foreground">
			No papers match {searchQuery.trim() ? `"${searchQuery.trim()}"` : 'these filters'}.
			<button
				type="button"
				class="ml-2 inline-flex items-center gap-1 underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
				onclick={resetFilters}
			>
				<RotateCcw class="size-3.5" aria-hidden="true" /> Clear filters
			</button>
		</p>
	{:else}
		<ol class="border-t border-border">
			{#each filteredPapers as paper, i (paper.slug)}
				{@const done = isPaperSolved(paper)}
				<li class="border-b border-border">
					<a
						href={resolve('/papers/[slug]', { slug: paper.slug })}
						class="row group flex items-center gap-4 px-2 py-4 transition-colors hover:bg-secondary/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset"
					>
						<span class="w-7 shrink-0 font-mono text-sm text-muted-foreground/70 tabular-nums"
							>{pad(i + 1)}</span
						>
						<span class="min-w-0 flex-1">
							<span
								class="flex items-center gap-2 leading-snug font-semibold tracking-tight text-balance group-hover:text-primary"
							>
								<span>{paper.title}</span>
								{#if done}
									<Check class="size-4 shrink-0 text-[#3fb950]" aria-label="Solved" />
								{/if}
							</span>
							<span class="mt-1 block text-sm text-muted-foreground">
								{paper.authors} · {paper.year}
							</span>
							<span class="mt-1 block font-mono text-[11px] text-muted-foreground">
								{kindLabel[paper.kind]} · {paper.level}{paper.readMinutes
									? ` · ${paper.readMinutes} min`
									: ''}
							</span>
						</span>
						<span class="shrink-0 font-mono text-sm text-muted-foreground group-hover:text-primary"
							>Open →</span
						>
					</a>
				</li>
			{/each}
		</ol>
	{/if}
</main>
