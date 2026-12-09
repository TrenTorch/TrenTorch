<script lang="ts">
	import type { PaperGuide } from '$processes/papers/types';

	let { guide, skipSymbols = false }: { guide: PaperGuide; skipSymbols?: boolean } = $props();

	type Target = { kind: 'term' | 'symbol'; id: string; anchor: HTMLElement };
	let target = $state<Target | null>(null);
	let anchorRect = $state<DOMRect | null>(null);
	let tipEl = $state<HTMLElement | null>(null);
	let pos = $state<{ left: number; top: number } | null>(null);

	const SYMBOL_CLASS = /^s-([a-z0-9]+)$/i;

	// One delegated lookup for every term span and every symbol inside a typeset equation.
	function find(node: EventTarget | null): Target | null {
		if (!(node instanceof Element)) return null;
		const term = node.closest<HTMLElement>('[data-g]');
		if (term && guide.glossary[term.dataset.g ?? '']) {
			return { kind: 'term', id: term.dataset.g!, anchor: term };
		}
		for (
			let el: Element | null = node;
			el && !el.classList.contains('guide');
			el = el.parentElement
		) {
			for (const c of el.classList) {
				const id = SYMBOL_CLASS.exec(c)?.[1];
				if (!skipSymbols && id && guide.symbols[id] && el.closest('.katex')) {
					return { kind: 'symbol', id, anchor: el as HTMLElement };
				}
			}
		}
		return null;
	}

	function show(next: Target | null) {
		if (next && target && next.anchor === target.anchor) return;
		target = next;
		pos = null;
		anchorRect = next ? next.anchor.getBoundingClientRect() : null;
	}

	// Measure after render, then place above the anchor (below if no room, clamped to viewport).
	$effect(() => {
		if (!tipEl || !anchorRect) return;
		const r = anchorRect;
		const w = tipEl.offsetWidth;
		const h = tipEl.offsetHeight;
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - w - 8));
		let top = r.top - h - 8;
		if (top < 120) top = r.bottom + 8;
		if (top + h > vh - 8) top = vh - h - 8;
		pos = { left, top: Math.max(8, top) };
	});

	// Moving between children of the same term or symbol keeps the tooltip as it is.
	function onOver(e: PointerEvent) {
		if (e.pointerType === 'touch') return;
		const next = find(e.target);
		if (next) show(next);
	}
	function onOut(e: PointerEvent) {
		if (!target || e.pointerType === 'touch') return;
		const to = e.relatedTarget;
		if (to instanceof Node && target.anchor.contains(to)) return;
		if (to instanceof Node && find(to)?.anchor === target.anchor) return;
		if (document.activeElement !== target.anchor) show(null);
	}
	function onFocusIn(e: FocusEvent) {
		const next = find(e.target);
		if (next) show(next);
	}
	function onFocusOut(e: FocusEvent) {
		if (target && !(e.relatedTarget instanceof Node && target.anchor.contains(e.relatedTarget))) {
			show(null);
		}
	}
	// Tap: touch has no hover, so a tap toggles; a tap anywhere else closes.
	function onClick(e: MouseEvent) {
		const next = find(e.target);
		if (!next) return show(null);
		// A mouse already opened it on hover, so only a second tap closes it.
		const touch = (e as PointerEvent).pointerType === 'touch';
		if (touch && target && target.anchor === next.anchor && target.kind === next.kind) show(null);
		else show(next);
	}

	/** Closes the tooltip if one is open; reports whether it did. */
	export function dismiss(): boolean {
		if (!target) return false;
		target = null;
		anchorRect = null;
		pos = null;
		return true;
	}

	const term = $derived(target?.kind === 'term' ? guide.glossary[target.id] : null);
	const symbol = $derived(target?.kind === 'symbol' ? guide.symbols[target.id] : null);
</script>

<svelte:document
	onpointerover={onOver}
	onpointerout={onOut}
	onfocusin={onFocusIn}
	onfocusout={onFocusOut}
	onclick={onClick}
/>

<!-- The tooltip is fixed-position, so it would drift away from its anchor on scroll. -->
<svelte:window onscroll={() => show(null)} />

{#if term || symbol}
	<div
		role="tooltip"
		class="pointer-events-none fixed z-[70] w-72 max-w-[calc(100vw-1rem)] rounded-[10px] bg-[var(--ink)] p-3 text-sm leading-snug text-[var(--ivory)] shadow-xl"
		bind:this={tipEl}
		style="left: {pos?.left ?? 0}px; top: {pos?.top ?? 0}px; visibility: {pos
			? 'visible'
			: 'hidden'}"
	>
		{#if term}
			<p class="font-mono font-semibold">{term.term}</p>
			{#if term.abbr}<p class="text-xs opacity-70">stands for {term.abbr}</p>{/if}
			<p class="mt-1">{term.definition}</p>
			{#if term.why}<p class="mt-1 opacity-70">Here: {term.why}</p>{/if}
		{:else if symbol}
			<p class="font-mono font-semibold">{symbol.name}</p>
			<p class="mt-1">{symbol.meaning}</p>
			<p class="mt-1 font-mono text-xs opacity-70">{symbol.shape}</p>
			<p class="mt-1 opacity-70">{symbol.analogy}</p>
		{/if}
	</div>
{/if}
