<script lang="ts">
	import { onMount } from 'svelte';
	import type { RenderedGuide } from '$processes/papers/render-guide';
	import type { Paper, PaperGuide } from '$processes/papers/types';
	import EquationBlock from './EquationBlock.svelte';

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
			{#each rendered.sections as section, i (section.id)}
				<a
					href="#s-{section.id}"
					aria-current={current === section.id ? 'location' : undefined}
					class="rounded px-2 py-1 transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {current ===
					section.id
						? 'bg-primary/10 text-primary'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					{i + 1}. {section.title}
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

		{#each rendered.sections as section, i (section.id)}
			<section
				id="s-{section.id}"
				data-section
				class="scroll-mt-32 border-t border-border py-6 first:border-t-0"
			>
				<h2 class="mb-3 flex items-baseline gap-3 font-mono text-xl font-semibold tracking-tight">
					<span class="text-primary tabular-nums">{i + 1}</span>
					{section.title}
				</h2>
				{#each section.paragraphs as html, p (p)}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- escaped at build time by render-guide.ts; only term spans and KaTeX markup are added -->
					<p class="mb-3">{@html html}</p>
				{/each}
				{#if section.equation}
					<EquationBlock
						id={section.equation}
						equation={guide.equations[section.equation]}
						html={rendered.equations[section.equation]}
						symbols={guide.symbols}
						symbolHtml={rendered.symbols}
					/>
				{/if}
				{#if section.callout}
					<p class="my-4 rounded-lg border-l-2 border-primary bg-primary/10 px-4 py-2.5 text-sm">
						{section.callout}
					</p>
				{/if}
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
