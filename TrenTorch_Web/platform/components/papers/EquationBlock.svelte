<script lang="ts">
	import { Info } from '@lucide/svelte';
	import type { GuideEquation, GuideSymbol } from '$processes/papers/types';

	interface Props {
		id: string;
		equation: GuideEquation;
		/** KaTeX HTML for the equation, rendered on the server. */
		html: string;
		symbols: Record<string, GuideSymbol>;
		/** KaTeX HTML per symbol id. */
		symbolHtml: Record<string, string>;
	}

	let { id, equation, html, symbols, symbolHtml }: Props = $props();
	let open = $state(false);

	// Symbols inside the typeset equation carry an s-<id> class; make them reachable by keyboard.
	function focusableSymbols(node: HTMLElement) {
		for (const el of node.querySelectorAll<HTMLElement>('[class*="s-"]')) {
			if ([...el.classList].some((c) => /^s-[a-z0-9]+$/i.test(c))) el.tabIndex = 0;
		}
	}
</script>

<div class="my-5 rounded-md border border-border bg-muted">
	<div class="flex items-center justify-between gap-3 px-4 pt-3">
		<span class="font-mono text-[11px] tracking-wide text-muted-foreground uppercase"
			>{equation.caption}</span
		>
		<span class="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
			({equation.number})
			<button
				type="button"
				onclick={() => (open = !open)}
				aria-expanded={open}
				aria-controls="eq-panel-{id}"
				aria-label="Explain this equation"
				title="Explain"
				class="grid size-7 place-items-center rounded-full border border-border transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {open
					? 'border-primary text-primary'
					: ''}"
			>
				<Info class="size-4" aria-hidden="true" />
			</button>
		</span>
	</div>
	<div class="overflow-x-auto px-4 py-3 text-center" {@attach focusableSymbols}>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- KaTeX output generated at build time from the author's tex, with \htmlClass restricted to s-<id> -->
		{@html html}
	</div>
	<p class="px-4 pb-4 text-center text-sm text-muted-foreground">{equation.plain}</p>

	<div id="eq-panel-{id}" hidden={!open} class="border-t border-border px-4 py-3">
		<ul class="space-y-1.5">
			{#each equation.symbols as sid (sid)}
				<li class="flex items-baseline gap-3 text-sm">
					<span class="w-16 shrink-0 text-center">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- build-time KaTeX output -->
						{@html symbolHtml[sid]}
					</span>
					<span class="text-muted-foreground">{symbols[sid].meaning}</span>
				</li>
			{/each}
		</ul>
		<div class="mt-3 border-t border-border pt-3 text-sm leading-relaxed">
			<p class="mb-1 font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
				In this paper
			</p>
			{equation.inPaper}
		</div>
	</div>
</div>
