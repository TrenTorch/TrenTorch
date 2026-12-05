<script lang="ts">
	import { resolve } from '$app/paths';
	import Fuse from 'fuse.js';
	import { Check, RotateCcw } from '@lucide/svelte';
	import FilterBar from '$components/FilterBar.svelte';
	import PagePill from '$components/PagePill.svelte';
	import SEO from '$components/SEO.svelte';
	import StatTile from '$components/StatTile.svelte';
	import { recent } from '$processes/progress-tracking/recent.svelte';
	import { solved } from '$processes/progress-tracking/solved.svelte';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const topics = $derived(data.topics);
	const allPapers = $derived(
		topics.flatMap((topic) =>
			topic.papers.map((paper, index) => ({
				...paper,
				topicSlug: topic.slug,
				topicTitle: topic.title,
				trackOrder: index + 1
			}))
		)
	);
	// Green on the pill: the paper they last read, else the first one.
	const paperGreen = $derived.by(() => {
		const last = allPapers.find((paper) => paper.slug === recent.get('paper'));
		const paper = last ?? allPapers[0];
		return paper
			? {
					label: last ? 'last paper' : 'first paper',
					href: resolve('/papers/[slug]', { slug: paper.slug })
				}
			: null;
	});
	const exerciseCount = $derived(allPapers.reduce((n, p) => n + p.exerciseSlugs.length, 0));

	const HUES = ['#e0393c', '#3fa56b', '#6b72e8', '#c9a23a', '#4a90c2', '#b05fc9'];
	const CAPTIONS = ['dropout(x, p=0.5)', 'adam.step(grads)', 'attention(q, k, v)'];
	const kindLabel = { foundational: 'Foundational', breakthrough: 'Breakthrough' } as const;
	const pad = (n: number) => String(n).padStart(2, '0');

	// A paper is done when every one of its exercises is solved (client side, from local progress).
	const isPaperSolved = (paper: (typeof allPapers)[number]) =>
		paper.exerciseSlugs.length > 0 && paper.exerciseSlugs.every((slug) => solved.isSolved(slug));
	const doneIn = (topic: (typeof topics)[number]) =>
		topic.papers.filter((p) => p.exerciseSlugs.every((slug) => solved.isSolved(slug))).length;

	// The last word of the title is set in italics.
	const split = (title: string) => {
		const at = title.lastIndexOf(' ');
		return at < 0 ? [title, ''] : [title.slice(0, at), title.slice(at + 1)];
	};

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
	const trackChoices = $derived(
		topics.map((topic) => ({
			value: topic.slug,
			label: topic.title,
			count: topic.papers.length
		}))
	);

	let searchQuery = $state('');
	let selectedKind = $state('');
	let selectedTrack = $state('');
	let selectedLevel = $state('');
	let selectedStatus = $state<'all' | 'solved' | 'unsolved'>('all');

	const isFiltering = $derived(
		searchQuery.trim() !== '' ||
			selectedKind !== '' ||
			selectedTrack !== '' ||
			selectedLevel !== '' ||
			selectedStatus !== 'all'
	);

	const searchIndex = $derived(
		new Fuse(
			allPapers.map((p) => ({ ...p, yearText: String(p.year) })),
			{
				keys: [
					{ name: 'title', weight: 2 },
					{ name: 'authors', weight: 1.2 },
					{ name: 'topicTitle', weight: 1 },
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
		allPapers.filter((paper) => {
			if (matchingSlugs && !matchingSlugs.has(paper.slug)) return false;
			if (selectedKind && paper.kind !== selectedKind) return false;
			if (selectedTrack && paper.topicSlug !== selectedTrack) return false;
			if (selectedLevel && paper.level !== selectedLevel) return false;
			if (selectedStatus === 'solved' && !isPaperSolved(paper)) return false;
			if (selectedStatus === 'unsolved' && isPaperSolved(paper)) return false;
			return true;
		})
	);

	function resetFilters() {
		searchQuery = '';
		selectedKind = '';
		selectedTrack = '';
		selectedLevel = '';
		selectedStatus = 'all';
	}
</script>

<SEO
	title={withSiteName('Research papers, read and coded')}
	description="Foundational and breakthrough machine learning papers, with the core ideas implemented in the browser."
	path="/papers"
/>

<main class="mx-auto w-full max-w-[1180px] space-y-8 px-4 pt-8 pb-20 sm:px-5 md:px-6 md:pt-10">
	<header class="dot-texture">
		<PagePill slug="papers/" area="paper" resume={paperGreen} />
		<h1 class="mb-3 font-mono text-3xl font-bold tracking-tight sm:text-4xl">Research papers</h1>
		<p class="max-w-xl text-lg text-muted-foreground">
			Read the paper, then write the idea yourself.
		</p>
		<div class="mt-6 grid max-w-xl grid-cols-3 gap-3 sm:gap-4">
			<StatTile label="Tracks" value={topics.length} tone="positive" />
			<StatTile label="Papers" value={allPapers.length} tone="positive" />
			<StatTile label="Implementations" value={exerciseCount} tone="positive" />
		</div>
	</header>

	<FilterBar
		bind:view={selectedKind}
		views={VIEWS}
		bind:query={searchQuery}
		bind:topic={selectedTrack}
		bind:difficulty={selectedLevel}
		bind:status={selectedStatus}
		topics={trackChoices}
		{difficulties}
		{statuses}
		resultCount={filteredPapers.length}
		total={allPapers.length}
		placeholder="Search papers, authors, or tracks..."
		noun="paper"
	/>

	{#if isFiltering}
		{#if filteredPapers.length === 0}
			<p class="py-12 text-center text-sm text-muted-foreground">
				Nothing matches {searchQuery.trim() ? `"${searchQuery.trim()}"` : 'these filters'}.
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
							class="group flex items-center gap-4 px-2 py-4 transition-colors hover:bg-secondary/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset"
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
									{paper.topicTitle} · {kindLabel[paper.kind]} · {paper.level}{paper.readMinutes
										? ` · ${paper.readMinutes} min`
										: ''}
								</span>
							</span>
							<span
								class="shrink-0 font-mono text-sm text-muted-foreground group-hover:text-primary"
								>Open →</span
							>
						</a>
					</li>
				{/each}
			</ol>
		{/if}
	{:else}
		<ul class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
			{#each topics as topic, i (topic.slug)}
				{@const [lead, last] = split(topic.title)}
				{@const done = doneIn(topic)}
				{@const variant = i % 3}
				<li
					class="track-card group relative isolate flex flex-col overflow-hidden rounded-3xl border border-border shadow-sm transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-xl"
					style="--hue: {HUES[
						i % HUES.length
					]}; background-color: color-mix(in oklab, var(--hue) 13%, var(--background));"
				>
					<div
						class="m-4 mb-0 overflow-hidden rounded-xl border border-border bg-background/70"
						aria-hidden="true"
					>
						<div
							class="flex items-center gap-2 border-b border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground"
						>
							<span class="size-2 rounded-full" style="background: var(--hue)"></span>
							<span class="truncate">{topic.caption ?? CAPTIONS[i % CAPTIONS.length]}</span>
						</div>
						<svg viewBox="0 0 280 96" class="block h-24 w-full" fill="none">
							{#if variant === 0}
								{#each [0, 1, 2, 3] as r (r)}
									{#each [0, 1, 2, 3, 4, 5, 6, 7, 8] as c (c)}
										{@const off = (r * 9 + c) % 3 === 1}
										<rect
											x={6 + c * 30}
											y={6 + r * 22}
											width="20"
											height="14"
											rx="3"
											fill={off ? 'none' : 'var(--hue)'}
											fill-opacity=".8"
											stroke="currentColor"
											stroke-opacity=".35"
											stroke-dasharray={off ? '3 2' : '0'}
										/>
									{/each}
								{/each}
							{:else if variant === 1}
								<path
									d="M6 80 C60 78 70 20 130 40 S210 70 274 16"
									stroke="var(--hue)"
									stroke-width="2.5"
								/>
								<path d="M6 88H274" stroke="currentColor" stroke-opacity=".35" />
							{:else}
								{#each [0, 1, 2] as a (a)}
									{#each [0, 1, 2, 3] as b (b)}
										<line
											x1={50 + a * 90}
											y1={12 + b * 24}
											x2={140 + a * 90}
											y2={20 + ((b + 1) % 4) * 22}
											stroke="currentColor"
											stroke-opacity=".3"
										/>
									{/each}
								{/each}
								{#each [0, 1, 2] as a (a)}
									{#each [0, 1, 2, 3] as b (b)}
										<circle
											cx={50 + a * 90}
											cy={12 + b * 24}
											r="7"
											fill={(a + b) % 3 === 0 ? 'var(--hue)' : 'var(--background)'}
											stroke="currentColor"
											stroke-opacity=".4"
										/>
									{/each}
								{/each}
							{/if}
						</svg>
					</div>
					<div class="flex flex-1 flex-col gap-4 px-6 pt-4 pb-6">
						<div>
							<h2 class="font-mono text-2xl leading-tight font-bold tracking-tight">
								{lead}{#if last}&nbsp;<i class="font-medium">{last}</i>{/if}
							</h2>
							<p class="mt-2 text-sm text-foreground/70">{topic.description}</p>
						</div>
						<div class="mt-auto flex items-center justify-between gap-3">
							<div class="min-w-0">
								<div class="h-1 w-28 overflow-hidden rounded-full bg-foreground/10">
									<div
										class="h-full rounded-full"
										style="background: var(--hue); width: {(done / topic.papers.length) * 100}%"
									></div>
								</div>
								<p class="mt-1.5 font-mono text-xs text-foreground/70 tabular-nums">
									{done}/{topic.papers.length}
								</p>
							</div>
							<a
								href={resolve('/papers/[slug]', { slug: topic.slug })}
								aria-label="Open {topic.title}"
								class="inline-flex h-10 items-center gap-1.5 rounded-full bg-foreground px-5 text-sm font-medium whitespace-nowrap text-background after:absolute after:inset-0 after:content-[''] focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
							>
								Open →
							</a>
						</div>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</main>

<style>
	@media (prefers-reduced-motion: reduce) {
		.track-card {
			transition: none;
		}
	}
</style>
