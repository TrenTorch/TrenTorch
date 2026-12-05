<script lang="ts">
	import { resolve } from '$app/paths';
	import { ArrowLeft } from '@lucide/svelte';
	import SEO from '$components/SEO.svelte';
	import { withSiteName } from '$processes/seo/with-site-name';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import type { TopicSummary } from '$processes/papers/summaries';

	let { topic }: { topic: TopicSummary } = $props();

	const pad = (n: number) => String(n).padStart(2, '0');
	const kindLabel = { foundational: 'Foundational', breakthrough: 'Breakthrough' } as const;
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

<main class="mx-auto w-full max-w-[860px] px-4 pt-8 pb-20 sm:px-5 md:px-6 md:pt-10">
	<header class="dot-texture mb-8">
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

	<ol class="border-t border-border">
		{#each topic.papers as paper, i (paper.slug)}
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
							class="block leading-snug font-semibold tracking-tight text-balance group-hover:text-primary"
						>
							{paper.title}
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
</main>
