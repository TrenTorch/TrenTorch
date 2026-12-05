<script lang="ts">
	import { onMount } from 'svelte';
	import type { RenderedGuide } from '$processes/papers/render-guide';
	import type { Paper, PaperGuide } from '$processes/papers/types';
	import GuideBlocks from './GuideBlocks.svelte';

	interface Props {
		paper: Paper;
		guide: PaperGuide;
		rendered: RenderedGuide;
		hints: boolean;
		onhints: (value: boolean) => void;
	}

	let { paper, guide, rendered, hints, onhints }: Props = $props();

	let active = $state('');
	const current = $derived(active || rendered.sections[0]?.id);

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const e of entries) if (e.isIntersecting) active = e.target.id.replace(/^s-/, '');
			},
			{ rootMargin: '-20% 0px -65% 0px' }
		);
		for (const el of document.querySelectorAll('[data-section]')) observer.observe(el);
		return () => observer.disconnect();
	});
</script>

<div class="mx-auto flex max-w-[960px] gap-10">
	<aside
		class="sticky top-32 hidden h-fit w-48 shrink-0 min-[900px]:block"
		aria-label="On this page"
	>
		<p class="mb-2 font-mono text-[11px] text-muted-foreground">On this page</p>
		<nav class="flex flex-col gap-0.5 text-sm">
			{#each rendered.sections as section (section.id)}
				<a
					href="#s-{section.id}"
					aria-current={current === section.id ? 'location' : undefined}
					class="rounded py-1 transition-colors {section.depth === 2
						? 'pr-2 pl-5 text-xs'
						: 'px-2'} focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {current ===
					section.id
						? 'bg-primary/10 text-primary'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					{section.number}. {section.title}
				</a>
			{/each}
		</nav>
		<label class="mt-5 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
			<button
				type="button"
				role="switch"
				aria-checked={hints}
				aria-label="Underline hard terms"
				onclick={() => onhints(!hints)}
				class="relative h-4 w-7 shrink-0 rounded-full border border-border transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {hints
					? 'bg-primary'
					: 'bg-secondary'}"
			>
				<span
					class="absolute top-0.5 left-0.5 size-2.5 rounded-full bg-white transition-transform {hints
						? 'translate-x-3'
						: ''}"
				></span>
			</button>
			Term hints
		</label>
	</aside>

	<article class="guide max-w-[680px] min-w-0 flex-1 text-base leading-[1.8]" class:nohint={!hints}>
		<header class="mb-8">
			<h1 class="mb-2 font-mono text-2xl leading-tight font-bold tracking-tight sm:text-3xl">
				{paper.title}
			</h1>
			<p class="mb-3 font-mono text-xs text-muted-foreground">
				{paper.authors} · {paper.year}{guide.readMinutes ? ` · ~${guide.readMinutes} min` : ''}
			</p>
			<p class="text-muted-foreground">{guide.summary}</p>
			<details class="disclosure mt-3">
				<summary>Problem · Idea · Result</summary>
				<dl class="mt-2 space-y-1 text-sm">
					<div>
						<dt class="inline font-semibold">Problem</dt>
						<dd class="inline text-muted-foreground">{guide.problem}</dd>
					</div>
					<div>
						<dt class="inline font-semibold">Idea</dt>
						<dd class="inline text-muted-foreground">{guide.idea}</dd>
					</div>
					<div>
						<dt class="inline font-semibold">Result</dt>
						<dd class="inline text-muted-foreground">{guide.result}</dd>
					</div>
				</dl>
			</details>
		</header>

		{#each rendered.sections as section (section.id)}
			<section
				id="s-{section.id}"
				data-section
				class="scroll-mt-32 {section.depth === 2
					? 'pt-2 pb-5'
					: 'border-t border-border py-6 first:border-t-0'}"
			>
				<svelte:element
					this={section.depth === 2 ? 'h3' : 'h2'}
					class="mb-3 flex flex-wrap items-baseline gap-x-3 font-mono font-semibold tracking-tight {section.depth ===
					2
						? 'text-lg'
						: 'text-xl'}"
				>
					<span class="text-primary tabular-nums">{section.number}</span>
					<span>{section.title}</span>
					{#if section.ref}
						<span class="text-xs font-normal text-muted-foreground">{section.ref}</span>
					{/if}
				</svelte:element>
				{#if section.simple}
					<p class="mb-4 border-l-2 border-primary pl-4 text-[1.0625rem] leading-[1.7]">
						<span class="mr-2 font-mono text-[11px] font-semibold text-primary uppercase"
							>In short</span
						>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- escaped at build time by render-guide.ts -->
						{@html section.simple}
					</p>
				{/if}
				<GuideBlocks
					blocks={section.blocks}
					{guide}
					equations={rendered.equations}
					symbols={rendered.symbols}
				/>
				{#if section.terms.length}
					<details class="disclosure mt-3">
						<summary>Terms in this section ({section.terms.length})</summary>
						<dl class="mt-2 space-y-1.5 text-sm">
							{#each section.terms as id (id)}
								<div>
									<dt class="inline font-semibold">{guide.glossary[id].term}</dt>
									<dd class="inline text-muted-foreground">
										{guide.glossary[id].definition}
									</dd>
								</div>
							{/each}
						</dl>
					</details>
				{/if}
			</section>
		{/each}
	</article>
</div>

<style>
	.guide :global(.g) {
		cursor: help;
		text-decoration: underline dotted;
		text-decoration-color: var(--muted-foreground);
		text-underline-offset: 4px;
	}
	.guide.nohint :global(.g) {
		text-decoration: none;
	}
	.guide :global(.g:focus-visible),
	.guide :global([class*='s-']:focus-visible) {
		outline: 2px solid var(--primary);
		outline-offset: 2px;
		border-radius: 3px;
	}
	.guide :global(.katex [class*='s-']) {
		cursor: help;
	}
	.disclosure > summary {
		cursor: pointer;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--muted-foreground);
	}
	.disclosure > summary:hover {
		color: var(--foreground);
	}
	.disclosure > summary:focus-visible {
		outline: 2px solid var(--primary);
		outline-offset: 2px;
	}
</style>
