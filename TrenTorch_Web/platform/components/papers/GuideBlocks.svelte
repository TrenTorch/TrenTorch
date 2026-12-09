<script lang="ts">
	import type { RenderedBlock } from '$processes/papers/render-guide';
	import type { PaperGuide } from '$processes/papers/types';
	import EquationBlock from './EquationBlock.svelte';

	interface Props {
		blocks: RenderedBlock[];
		guide: PaperGuide;
		equations: Record<string, string>;
		symbols: Record<string, string>;
	}

	let { blocks, guide, equations, symbols }: Props = $props();

	const ICON = {
		tip: 'M10 2.5a5.5 5.5 0 0 0-3.2 10v2h6.4v-2A5.5 5.5 0 0 0 10 2.5zM7.6 17.5h4.8',
		intuition: 'M10 6v4l3 2',
		warning: 'M10 3l8 14H2zM10 8v4M10 14.5v.1'
	} as const;
	const label = { tip: 'Tip', warning: 'Warning', intuition: 'Intuition' } as const;
</script>

<!-- eslint-disable svelte/no-at-html-tags -- every string is escaped at build time by render-guide.ts; only term spans and KaTeX markup are added -->
{#each blocks as block, b (b)}
	{#if block.type === 'p'}
		<p>{@html block.html}</p>
	{:else if block.type === 'eq'}
		<EquationBlock
			id={block.id}
			equation={guide.equations[block.id]}
			html={equations[block.id]}
			symbols={guide.symbols}
			symbolHtml={symbols}
		/>
	{:else if block.type === 'list'}
		{#if block.ordered}
			<ol>
				{#each block.items as item, i (i)}<li>{@html item}</li>{/each}
			</ol>
		{:else}
			<ul>
				{#each block.items as item, i (i)}<li>{@html item}</li>{/each}
			</ul>
		{/if}
	{:else if block.type === 'table'}
		<div class="scroll">
			<table class="t">
				{#if block.caption}<caption>{@html block.caption}</caption>{/if}
				<thead>
					<tr>
						{#each block.head as cell, c (c)}<th scope="col">{@html cell}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each block.rows as row, r (r)}
						<tr>
							{#each row as cell, c (c)}<td>{@html cell}</td>{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else if block.type === 'example'}
		<div class="wex">
			<h4><span class="label">Worked example</span>{@html block.title}</h4>
			<ol>
				{#each block.steps as step, i (i)}<li><span>{@html step}</span></li>{/each}
			</ol>
		</div>
	{:else if block.type === 'callout'}
		<div class="callout" class:warn={block.kind === 'warning'}>
			<svg viewBox="0 0 20 20" aria-hidden="true">
				{#if block.kind === 'intuition'}<circle
						cx="10"
						cy="10"
						r="7.5"
						fill="none"
						stroke="currentColor"
						stroke-width="1.4"
					/>{/if}
				<path
					d={ICON[block.kind]}
					fill="none"
					stroke="currentColor"
					stroke-width="1.4"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
			<p><span class="sr-only">{label[block.kind]}: </span>{@html block.html}</p>
		</div>
	{:else if block.type === 'figure'}
		<figure class="fig-d" style="margin-inline:0">
			<svg
				viewBox="0 0 120 90"
				aria-hidden="true"
				fill="none"
				stroke="currentColor"
				stroke-width="1.2"
			>
				<rect x="10" y="10" width="40" height="70" rx="3" /><rect
					x="70"
					y="10"
					width="40"
					height="70"
					rx="3"
				/>
				<path d="M18 26h24M18 40h24M18 54h24M78 26h24M78 40h24M78 54h24" stroke-width="1" />
				<path d="M50 40h20" stroke="#D11F1F" stroke-width="1.6" />
				<circle cx="90" cy="68" r="4" fill="#D11F1F" stroke="#D11F1F" />
			</svg>
			<div>
				<b>{@html block.caption}</b>
				<p>{@html block.html}</p>
			</div>
		</figure>
	{/if}
{/each}
