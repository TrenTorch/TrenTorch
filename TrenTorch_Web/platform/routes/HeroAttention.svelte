<script lang="ts">
	import { onMount } from 'svelte';

	const TOKENS = ['The', 'model', 'reads', 'its', 'own', 'past', 'tokens'];
	const N = TOKENS.length;
	const HEADS = [
		{ tab: 'H1', note: 'looks one token back' },
		{ tab: 'H2', note: 'locks onto the subject' },
		{ tab: 'H3', note: 'mostly attends to itself' },
		{ tab: 'H4', note: 'spreads wide, like a bag of words' }
	];

	// Seeded PRNG so every visitor (and the server render) sees the same weights.
	function mulberry32(seed: number) {
		let a = seed;
		return () => {
			a = (a + 0x6d2b79f5) | 0;
			let t = Math.imul(a ^ (a >>> 15), 1 | a);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	}

	function buildWeights(): number[][][] {
		const rnd = mulberry32(20260);
		return HEADS.map((_, h) =>
			Array.from({ length: N }, (_, i) => {
				const logits = Array.from({ length: N }, (_, j) => {
					let base = 0;
					if (h === 0) base = j === Math.max(0, i - 1) ? 3 : j === i ? 0.6 : 0;
					if (h === 1) base = j === 1 ? 2.8 : j === 2 ? 1.1 : 0;
					if (h === 2) base = j === i ? 3.1 : 0;
					if (h === 3) base = 0.3;
					return base + rnd() * (h === 3 ? 1.1 : 0.6);
				});
				const m = Math.max(...logits);
				const ex = logits.map((l) => Math.exp(l - m));
				const s = ex.reduce((a, b) => a + b, 0);
				return ex.map((e) => e / s);
			})
		);
	}
	const W = buildWeights();

	let head = $state(0);
	let query = $state(3);
	let still = $state(true);
	let interacting = $state(false);
	let sweeps = 0;

	const row = $derived(W[head][query]);
	const best = $derived(row.indexOf(Math.max(...row)));
	const bestPct = $derived(Math.round(row[best] * 100));

	onMount(() => {
		still =
			Boolean(navigator.webdriver) ||
			(typeof window.matchMedia === 'function' &&
				!window.matchMedia('(prefers-reduced-motion: no-preference)').matches);
	});

	// Gentle idle sweep: walk the query token across the sentence, rotate heads after each pass.
	$effect(() => {
		if (still || interacting) return;
		const id = window.setInterval(() => {
			query = (query + 1) % N;
			if (query === 0) {
				sweeps += 1;
				if (sweeps % 2 === 0) head = (head + 1) % HEADS.length;
			}
		}, 1500);
		return () => window.clearInterval(id);
	});

	function onTabKey(e: KeyboardEvent) {
		const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		head = (head + d + HEADS.length) % HEADS.length;
		(document.getElementById(`ha-tab-${head}`) as HTMLElement | null)?.focus();
	}
	function onTokKey(e: KeyboardEvent, i: number) {
		const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const n = Math.min(N - 1, Math.max(0, i + d));
		(document.getElementById(`ha-q-${n}`) as HTMLElement | null)?.focus();
	}
	function leave(e: FocusEvent | PointerEvent) {
		const root = e.currentTarget as HTMLElement;
		const to = (e as FocusEvent).relatedTarget as Node | null;
		if (to && root.contains(to)) return;
		interacting = false;
	}
</script>

<figure
	class="ha"
	aria-label="Interactive multi-head attention. Hover or focus a token to see where it attends."
	onpointerenter={() => (interacting = true)}
	onpointerleave={leave}
	onfocusin={() => (interacting = true)}
	onfocusout={leave}
>
	<div class="ha-top">
		<span class="ha-lab">multi-head attention · head {head + 1} of {HEADS.length}</span>
		<span class="ha-eq">softmax(QKᵀ/√d) V</span>
	</div>

	<div class="ha-row ha-q" role="group" aria-label="Query token">
		{#each TOKENS as t, i (i)}
			<button
				type="button"
				id={`ha-q-${i}`}
				class:on={i === query}
				aria-pressed={i === query}
				onpointerenter={() => (query = i)}
				onfocus={() => (query = i)}
				onclick={() => (query = i)}
				onkeydown={(e) => onTokKey(e, i)}
			>
				{t}
			</button>
		{/each}
	</div>

	<svg class="ha-lines" viewBox="0 0 {N} 100" preserveAspectRatio="none" aria-hidden="true">
		{#each [...TOKENS.keys()] as j (j)}
			<line class="ha-faint" x1={query + 0.5} y1="0" x2={j + 0.5} y2="100" />
		{/each}
		{#each row as w, j (j)}
			<line
				class="ha-w"
				class:top={j === best}
				x1={query + 0.5}
				y1="0"
				x2={j + 0.5}
				y2="100"
				style:stroke-width={`${0.6 + w * 8}px`}
				style:opacity={Math.min(1, 0.18 + w * 1.5)}
			/>
		{/each}
	</svg>

	<div class="ha-row ha-k" aria-hidden="true">
		{#each TOKENS as t, j (j)}
			<span class:top={j === best}>
				{t}
				<b>{row[j].toFixed(2)}</b>
			</span>
		{/each}
	</div>

	<p class="ha-note">
		<svg viewBox="0 0 40 18" aria-hidden="true">
			<path
				d="M2 14C12 4 24 2 38 6M32 2l6 4-5 5"
				fill="none"
				stroke="var(--ultra)"
				stroke-width="1.4"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
		<span>“{TOKENS[query]}” leans on “{TOKENS[best]}” ({bestPct}%), {HEADS[head].note}</span>
	</p>

	<div class="ha-tabs" role="tablist" aria-label="Attention head">
		{#each HEADS as h, i (i)}
			<button
				type="button"
				role="tab"
				id={`ha-tab-${i}`}
				aria-selected={i === head}
				tabindex={i === head ? 0 : -1}
				onclick={() => (head = i)}
				onkeydown={onTabKey}
			>
				{h.tab}
			</button>
		{/each}
	</div>
</figure>

<style>
	.ha {
		margin: 0;
		padding: 18px 14px 14px;
		position: relative;
		background-image:
			linear-gradient(var(--grid) 1px, transparent 1px),
			linear-gradient(90deg, var(--grid) 1px, transparent 1px);
		background-size: 24px 24px;
		color: var(--ink);
		min-width: 0;
	}
	.ha-top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 22px;
	}
	.ha-lab {
		font: 500 11px/1.3 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.ha-eq {
		font: italic 400 clamp(20px, 2vw, 26px) / 1 var(--serif);
		color: var(--ink);
		border-bottom: 1.5px solid var(--ultra);
		padding-bottom: 4px;
	}
	.ha-row {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
	}
	.ha-q button {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
		text-align: center;
		padding: 10px 0 12px;
		font: 500 clamp(10px, 1.1vw, 13px) / 1 var(--mono);
		color: var(--ink-2);
		position: relative;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: clip;
		border: 1px solid var(--rule-2);
		margin: 0 2px;
		background: var(--paper);
		transition:
			color 0.2s,
			border-color 0.2s;
	}
	.ha-q button::after,
	.ha-k span::before {
		content: '';
		position: absolute;
		left: 50%;
		width: 5px;
		height: 5px;
		margin-left: -2.5px;
		border-radius: 50%;
		background: var(--ink-3);
	}
	.ha-q button::after {
		bottom: -3px;
	}
	.ha-q button:hover {
		color: var(--ink);
	}
	.ha-q button.on {
		color: var(--ultra-ink);
		border-color: var(--ultra);
	}
	.ha-q button.on::after {
		background: var(--ultra);
	}
	.ha-q button:focus-visible,
	.ha-tabs button:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
	}
	.ha-lines {
		display: block;
		width: 100%;
		height: clamp(150px, 17vw, 240px);
		overflow: visible;
	}
	.ha-lines line {
		vector-effect: non-scaling-stroke;
		stroke-linecap: round;
		fill: none;
	}
	.ha-faint {
		stroke: var(--ink-3);
		stroke-width: 0.6px;
		opacity: 0.25;
	}
	.ha-w {
		stroke: var(--ultra);
	}
	.ha-k span {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 5px;
		padding: 12px 0 0;
		margin: 0 2px;
		font: 500 clamp(10px, 1.1vw, 13px) / 1 var(--mono);
		color: var(--ink-3);
		white-space: nowrap;
	}
	.ha-k span::before {
		top: -3px;
	}
	.ha-k span b {
		font-weight: 400;
		font-size: 0.85em;
	}
	.ha-k span.top {
		color: var(--ultra-ink);
	}
	.ha-k span.top::before {
		background: var(--ultra);
	}
	.ha-note {
		margin: 18px 0 0;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 2.6em;
		font: italic 400 clamp(16px, 1.4vw, 19px) / 1.25 var(--serif);
		color: var(--ultra-ink);
	}
	.ha-note svg {
		width: 40px;
		height: 18px;
		flex: none;
	}
	.ha-tabs {
		display: flex;
		gap: 8px;
		margin-top: 12px;
	}
	.ha-tabs button {
		all: unset;
		cursor: pointer;
		padding: 7px 14px;
		border: 1px solid var(--rule-2);
		border-radius: 999px;
		font: 500 11.5px/1 var(--mono);
		color: var(--ink-2);
	}
	.ha-tabs button[aria-selected='true'] {
		background: var(--ink);
		color: var(--ivory);
		border-color: var(--ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		.ha-w {
			transition:
				stroke-width 0.5s var(--ease),
				opacity 0.5s var(--ease);
		}
		.ha-lines line {
			transition: x1 0.5s var(--ease);
		}
	}
	@media (max-width: 560px) {
		.ha {
			padding: 14px 4px 10px;
		}
		.ha-q button,
		.ha-k span {
			margin: 0 1px;
		}
		.ha-q button {
			font-size: 9.5px;
		}
		.ha-k span {
			font-size: 9.5px;
		}
	}
</style>
