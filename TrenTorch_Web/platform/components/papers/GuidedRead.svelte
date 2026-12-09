<script lang="ts">
	import { onMount } from 'svelte';
	import type { RenderedGuide } from '$processes/papers/render-guide';
	import type { PaperGuide } from '$processes/papers/types';
	import GuideBlocks from './GuideBlocks.svelte';

	interface Props {
		guide: PaperGuide;
		rendered: RenderedGuide;
		hints: boolean;
		/** Id of the section being read (scroll spy). */
		active?: string;
		/** How far through the article the reader has scrolled, 0 to 100. */
		pct?: number;
	}

	let { guide, rendered, hints, active = $bindable(''), pct = $bindable(0) }: Props = $props();
	let body = $state<HTMLElement>();

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const e of entries) if (e.isIntersecting) active = e.target.id.replace(/^s-/, '');
			},
			{ rootMargin: '-20% 0px -65% 0px' }
		);
		for (const el of document.querySelectorAll('[data-section]')) observer.observe(el);
		const onScroll = () => {
			if (!body) return;
			const r = body.getBoundingClientRect();
			const span = r.height - innerHeight;
			pct = span > 0 ? Math.round(Math.min(1, Math.max(0, -r.top / span)) * 100) : 0;
		};
		addEventListener('scroll', onScroll, { passive: true });
		onScroll();
		return () => {
			observer.disconnect();
			removeEventListener('scroll', onScroll);
		};
	});
</script>

<div class="guide prose" class:nohint={!hints} bind:this={body} id="paperBody">
	{#each rendered.sections as section (section.id)}
		<section id="s-{section.id}" data-section class="d{section.depth}">
			<svelte:element this={section.depth === 2 ? 'h3' : 'h2'}>
				{section.title}{#if section.ref}<span class="ref">{section.ref}</span>{/if}
			</svelte:element>
			{#if section.simple}
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- escaped at build time by render-guide.ts -->
				<div class="sec-simple"><b>In short</b>{@html section.simple}</div>
			{/if}
			<GuideBlocks
				blocks={section.blocks}
				{guide}
				equations={rendered.equations}
				symbols={rendered.symbols}
			/>
			{#if section.terms.length}
				<details class="disclosure">
					<summary>Terms in this section ({section.terms.length})</summary>
					<dl>
						{#each section.terms as id (id)}
							<div>
								<dt>{guide.glossary[id].term}</dt>
								<dd>{guide.glossary[id].definition}</dd>
							</div>
						{/each}
					</dl>
				</details>
			{/if}
		</section>
	{/each}
</div>

<style>
	/* Hard terms: dotted Torch underline, a quiet wash on hover (the prototype's .gl). */
	.guide :global(.g) {
		cursor: help;
		border-bottom: 1px dotted var(--ultra);
	}
	.guide :global(.g:hover),
	.guide :global(.g:focus-visible) {
		background: var(--peri);
		border-bottom-style: solid;
	}
	.guide.nohint :global(.g) {
		border-bottom-color: transparent;
	}
	.guide :global(.g:focus-visible),
	.guide :global([class*='s-']:focus-visible) {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
		border-radius: 3px;
	}
	.guide :global(.katex [class*='s-']) {
		cursor: help;
	}
	section {
		scroll-margin-top: 80px;
	}
	.disclosure {
		margin: -4px 0 8px;
	}
	.disclosure > summary {
		cursor: pointer;
		font: 400 12px/1.4 var(--mono);
		color: var(--ink-3);
	}
	.disclosure > summary:hover {
		color: var(--ink);
	}
	.disclosure dl {
		margin: 8px 0 0;
		font-size: 14.5px;
		line-height: 1.55;
	}
	.disclosure dt {
		display: inline;
		font-weight: 600;
	}
	.disclosure dt::after {
		content: ' ';
	}
	.disclosure dd {
		display: inline;
		margin: 0;
		color: var(--ink-2);
	}
	.disclosure dl > div {
		margin-bottom: 4px;
	}
</style>
