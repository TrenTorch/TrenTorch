<script lang="ts">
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

	// Symbols inside the typeset equation carry an s-<id> class; make them reachable by keyboard.
	function focusableSymbols(node: HTMLElement) {
		for (const el of node.querySelectorAll<HTMLElement>('[class*="s-"]')) {
			if ([...el.classList].some((c) => /^s-[a-z0-9]+$/i.test(c))) el.tabIndex = 0;
		}
	}
	const short = (name: string) => (name.includes(':') ? name.split(':')[1].trim() : name);
</script>

<!-- eslint-disable svelte/no-at-html-tags -- KaTeX output generated at build time from the author's tex, with \htmlClass restricted to s-<id> -->
<figure class="eq" data-eq={id} style="margin-inline:0">
	<div class="eq-h">{equation.caption}<span>({equation.number})</span></div>
	<div class="eq-m" {@attach focusableSymbols}>{@html html}</div>
	<div class="eq-p"><em>In words:</em> {equation.plain}</div>
	{#if equation.symbols.length}
		<div class="eq-syms">
			{#each equation.symbols as sid (sid)}
				{#if symbols[sid]}
					<button type="button" data-sym={sid}>
						<span class="chip">
							{@html symbolHtml[sid]}<span style="font-family:var(--sans)">
								{short(symbols[sid].name)}
							</span>
						</span>
					</button>
				{/if}
			{/each}
		</div>
	{/if}
	{#if equation.inPaper}
		<div class="eq-in"><b>In the paper</b>{equation.inPaper}</div>
	{/if}
</figure>
