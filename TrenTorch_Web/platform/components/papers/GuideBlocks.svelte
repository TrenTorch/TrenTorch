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
		tip: { label: 'Tip', text: 'text-muted-foreground' },
		warning: { label: 'Warning', text: 'text-primary' },
		intuition: { label: 'Intuition', text: 'text-muted-foreground' }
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
			<ul class="mb-3 list-disc space-y-1.5 pl-6 marker:text-muted-foreground">
				{#each block.items as item, i (i)}
					<li class="min-w-0 overflow-x-auto">{@html item}</li>
				{/each}
			</ul>
		{/if}
	{:else if block.type === 'table'}
		<figure class="my-4">
			<div class="overflow-x-auto rounded-md border border-border">
				<table class="w-full border-collapse text-left text-sm leading-normal">
					<thead class="font-mono text-xs text-muted-foreground">
						<tr class="border-b border-border">
							{#each block.head as cell, c (c)}
								<th scope="col" class="px-3 py-2 font-normal whitespace-nowrap">{@html cell}</th>
							{/each}
						</tr>
					</thead>
					<tbody class="[&>tr:first-child]:border-t-0">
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
		<div class="my-4 rounded-md border border-border bg-muted px-4 py-3">
			<p class="mb-2 font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
				Worked example: {@html block.title}
			</p>
			<ol
				class="list-decimal space-y-1.5 pl-5 text-[0.95rem] marker:font-mono marker:text-muted-foreground"
			>
				{#each block.steps as step, i (i)}
					<li class="min-w-0 overflow-x-auto">{@html step}</li>
				{/each}
			</ol>
		</div>
	{:else if block.type === 'callout'}
		{@const style = callouts[block.kind]}
		<div class="my-4 border-l border-border pl-4">
			<p class="mb-0.5 font-mono text-[11px] tracking-wide uppercase {style.text}">
				{style.label}
			</p>
			<p>{@html block.html}</p>
		</div>
	{:else if block.type === 'figure'}
		<figure class="my-4 rounded-md border border-border bg-muted px-4 py-3">
			<figcaption
				class="mb-1.5 font-mono text-[11px] tracking-wide text-muted-foreground uppercase"
			>
				Figure:
				{@html block.caption}
			</figcaption>
			<p class="text-sm">{@html block.html}</p>
		</figure>
	{/if}
{/each}
