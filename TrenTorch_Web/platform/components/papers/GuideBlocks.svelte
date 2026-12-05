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

	const callouts = {
		tip: { label: 'Tip', box: 'border-primary bg-primary/10', text: 'text-primary' },
		warning: {
			label: 'Watch out',
			box: 'border-amber-500 bg-amber-500/10',
			text: 'text-amber-600 dark:text-amber-400'
		},
		intuition: {
			label: 'Intuition',
			box: 'border-indigo-500 bg-indigo-500/10',
			text: 'text-indigo-600 dark:text-indigo-400'
		}
	} as const;
</script>

<!-- eslint-disable svelte/no-at-html-tags -- every string is escaped at build time by render-guide.ts; only term spans and KaTeX markup are added -->
{#each blocks as block, b (b)}
	{#if block.type === 'p'}
		<p class="mb-3">{@html block.html}</p>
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
			<ol class="mb-3 list-decimal space-y-1.5 pl-6 marker:font-mono marker:text-muted-foreground">
				{#each block.items as item, i (i)}
					<li class="min-w-0 overflow-x-auto">{@html item}</li>
				{/each}
			</ol>
		{:else}
			<ul class="mb-3 list-disc space-y-1.5 pl-6 marker:text-primary">
				{#each block.items as item, i (i)}
					<li class="min-w-0 overflow-x-auto">{@html item}</li>
				{/each}
			</ul>
		{/if}
	{:else if block.type === 'table'}
		<figure class="my-4">
			<div class="overflow-x-auto rounded-lg border border-border">
				<table class="w-full border-collapse text-left text-sm leading-normal">
					<thead class="bg-secondary/60 font-mono text-xs">
						<tr>
							{#each block.head as cell, c (c)}
								<th scope="col" class="px-3 py-2 font-semibold whitespace-nowrap">{@html cell}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each block.rows as row, r (r)}
							<tr class="border-t border-border">
								{#each row as cell, c (c)}
									<td class="px-3 py-2 align-top">{@html cell}</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if block.caption}
				<figcaption class="mt-1.5 font-mono text-xs text-muted-foreground">
					{@html block.caption}
				</figcaption>
			{/if}
		</figure>
	{:else if block.type === 'example'}
		<div class="my-4 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
			<p class="mb-2 font-mono text-xs font-semibold text-primary">
				Worked example: {@html block.title}
			</p>
			<ol class="list-decimal space-y-1.5 pl-5 text-[0.95rem] marker:font-mono marker:text-primary">
				{#each block.steps as step, i (i)}
					<li class="min-w-0 overflow-x-auto">{@html step}</li>
				{/each}
			</ol>
		</div>
	{:else if block.type === 'callout'}
		{@const style = callouts[block.kind]}
		<div class="my-4 rounded-lg border-l-2 px-4 py-2.5 text-sm {style.box}">
			<p class="mb-0.5 font-mono text-[11px] font-semibold uppercase {style.text}">
				{style.label}
			</p>
			<p>{@html block.html}</p>
		</div>
	{:else if block.type === 'figure'}
		<figure class="bg-card my-4 rounded-lg border border-border px-4 py-3">
			<figcaption class="mb-1.5 font-mono text-xs text-muted-foreground">
				{@html block.caption}
			</figcaption>
			<p class="text-sm">{@html block.html}</p>
		</figure>
	{/if}
{/each}
