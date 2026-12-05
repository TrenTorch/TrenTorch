<script lang="ts">
	import { resolve } from '$app/paths';
	import SEO from '$components/SEO.svelte';
	import StatTile from '$components/StatTile.svelte';
	import PagePill from '$components/PagePill.svelte';
	import { recent } from '$processes/progress-tracking/recent.svelte';
	import { solved } from '$processes/progress-tracking/solved.svelte';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const topics = $derived(data.topics);
	const allPapers = $derived(topics.flatMap((topic) => topic.papers));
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

	// A paper is done when every one of its exercises is solved (client side, from local progress).
	const doneIn = (topic: (typeof topics)[number]) =>
		topic.papers.filter((p) => p.exerciseSlugs.every((slug) => solved.isSolved(slug))).length;

	// The last word of the title is set in italics.
	const split = (title: string) => {
		const at = title.lastIndexOf(' ');
		return at < 0 ? [title, ''] : [title.slice(0, at), title.slice(at + 1)];
	};
</script>

<SEO
	title={withSiteName('Research papers, read and coded')}
	description="Foundational and breakthrough machine learning papers, with the core ideas implemented in the browser."
	path="/papers"
/>

<main class="mx-auto w-full max-w-[1180px] px-4 pt-8 pb-20 sm:px-5 md:px-6 md:pt-10">
	<header class="dot-texture mb-9">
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
</main>

<style>
	@media (prefers-reduced-motion: reduce) {
		.track-card {
			transition: none;
		}
	}
</style>
