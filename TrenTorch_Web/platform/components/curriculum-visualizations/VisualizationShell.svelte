<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		style,
		title,
		description,
		children,
		controls,
		readout
	}: {
		style: 'A' | 'B';
		title: string;
		description: string;
		children: Snippet;
		controls?: Snippet;
		readout?: Snippet;
	} = $props();
</script>

<section
	class="concept-viz"
	aria-label="Interactive {style === 'A' ? 'mathematical' : 'execution'} visualization: {title}"
>
	<svg class="concept-viz-defs" aria-hidden="true" focusable="false">
		<defs>
			<marker id="ref-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
				<path d="M0 0L8 4L0 8" fill="none" stroke="currentColor" />
			</marker>
		</defs>
	</svg>
	<header class="concept-viz-head">
		<p class="concept-viz-kind">
			{style === 'A' ? 'Explore the calculation' : 'Step through it'}
		</p>
		<h4>{title}</h4>
		<p>{description}</p>
	</header>
	<div class="concept-viz-stage">{@render children()}</div>
	{#if controls}
		<div class="concept-viz-controls">{@render controls()}</div>
	{/if}
	{#if readout}
		<div class="concept-viz-readout">{@render readout()}</div>
	{/if}
</section>

<style>
	.concept-viz {
		position: relative;
		margin: 1.25rem 0 1.5rem;
		border: 1px solid var(--rule-2);
		background: var(--paper);
		color: var(--ink);
	}
	.concept-viz-defs {
		position: absolute;
		width: 0;
		height: 0;
		overflow: hidden;
	}
	.concept-viz-head {
		padding: 1rem 1.1rem 0.85rem;
		border-bottom: 1px solid var(--rule);
	}
	.concept-viz-kind {
		margin: 0 0 0.35rem;
		color: var(--ultra-ink);
		font: 500 0.65rem/1.4 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	h4 {
		margin: 0;
		font: 500 1.1rem/1.35 var(--sans);
	}
	.concept-viz-head > p:last-child {
		max-width: 58rem;
		margin: 0.35rem 0 0;
		color: var(--ink-2);
		font-size: 0.875rem;
		line-height: 1.55;
	}
	.concept-viz-stage {
		min-width: 0;
		padding: 1rem 1.1rem;
		overflow-x: auto;
	}
	.concept-viz-stage :global(svg) {
		display: block;
		width: 100%;
		max-height: 19rem;
		color: var(--ink);
	}
	.concept-viz-controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.65rem 1rem;
		padding: 0.8rem 1.1rem;
		border-top: 1px solid var(--rule);
	}
	.concept-viz-controls :global(label) {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		color: var(--ink-2);
		font-size: 0.8rem;
	}
	.concept-viz-controls :global(input[type='range']) {
		width: clamp(7rem, 18vw, 11rem);
		accent-color: var(--ultra);
	}
	.concept-viz-controls :global(input[type='text']),
	.concept-viz-controls :global(select) {
		min-width: 8rem;
		max-width: 100%;
		padding: 0.38rem 0.5rem;
		border: 1px solid var(--rule-2);
		border-radius: 2px;
		background: var(--ivory);
		color: var(--ink);
		font: 0.8rem var(--mono);
	}
	.concept-viz-controls :global(button) {
		min-height: 2rem;
		padding: 0.35rem 0.65rem;
		border: 1px solid var(--rule-2);
		border-radius: 2px;
		background: var(--paper);
		color: var(--ink);
		font: 500 0.75rem var(--sans);
		cursor: pointer;
	}
	.concept-viz-controls :global(button:hover),
	.concept-viz-controls :global(button[aria-pressed='true']) {
		border-color: var(--ultra);
		color: var(--ultra-ink);
	}
	.concept-viz-controls :global(button:focus-visible),
	.concept-viz-controls :global(input:focus-visible),
	.concept-viz-controls :global(select:focus-visible) {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
	}
	.concept-viz-readout {
		padding: 0.7rem 1.1rem 0.9rem;
		border-top: 1px solid var(--rule);
		color: var(--ink-2);
		font: 0.75rem/1.6 var(--mono);
	}
	.concept-viz-readout :global(b) {
		color: var(--ink);
		font-weight: 600;
	}
	@media (max-width: 520px) {
		.concept-viz-head,
		.concept-viz-stage,
		.concept-viz-controls,
		.concept-viz-readout {
			padding-inline: 0.75rem;
		}
		.concept-viz-stage :global(svg) {
			min-width: 28rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.concept-viz :global(*) {
			animation-duration: 0.01ms !important;
			transition-duration: 0.01ms !important;
		}
	}
</style>
