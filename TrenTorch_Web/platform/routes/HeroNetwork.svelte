<script lang="ts">
	import { onMount } from 'svelte';

	// A small network drawn as four columns of dots. Every dot feeds three dots in the next column.
	// The lit neuron walks through the net on its own (a forward pass); point at any dot to see what
	// it feeds (red) and what feeds it (ink). Arrow keys do the same from the keyboard.
	const LAYERS = [{ name: 'Embed' }, { name: 'L1' }, { name: 'L2' }, { name: 'Out' }];
	const N = 14;
	const FANOUT = 3;
	const COL_X = [84, 214, 344, 474];
	const TOP = 44;
	const STEP = 15.4;
	const DOT_R = 3;
	const SLANT = -1.3;

	// Same wiring on the server and in the browser: a fixed hash, not Math.random.
	const hash = (a: number, b: number, k: number) => {
		const x = Math.sin(a * 12.9898 + b * 78.233 + k * 37.719) * 43758.5453;
		return x - Math.floor(x);
	};
	const targets: number[][][] = LAYERS.slice(0, -1).map((_, c) =>
		Array.from({ length: N }, (_, r) => {
			const picks: number[] = [];
			for (let k = 0; picks.length < FANOUT && k < 12; k++) {
				const t = Math.floor(hash(c, r, k) * N);
				if (!picks.includes(t)) picks.push(t);
			}
			return picks.sort((a, b) => a - b);
		})
	);

	const ROWS = Array.from({ length: N }, (_, i) => i);
	const px = (c: number, r: number) => +(COL_X[c] + (r - (N - 1) / 2) * SLANT).toFixed(2);
	const py = (r: number) => +(TOP + r * STEP).toFixed(2);

	let lead = $state({ c: 1, r: 6 });
	let still = $state(true);
	let interacting = $state(false);
	let host: HTMLElement | undefined = $state();
	let onScreen = $state(true);

	onMount(() => {
		still =
			Boolean(navigator.webdriver) ||
			(typeof window.matchMedia === 'function' &&
				!window.matchMedia('(prefers-reduced-motion: no-preference)').matches);
		if (!host || typeof IntersectionObserver === 'undefined') return;
		const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting), { threshold: 0.2 });
		io.observe(host);
		return () => io.disconnect();
	});

	// The forward pass: step through the layers along the first wire, then start from a new input neuron.
	let tick = 0;
	$effect(() => {
		if (still || interacting || !onScreen) return;
		const id = window.setInterval(() => {
			tick += 1;
			if (lead.c < LAYERS.length - 1) {
				const next = targets[lead.c][lead.r];
				lead = { c: lead.c + 1, r: next[tick % next.length] };
			} else {
				lead = { c: 0, r: Math.floor(hash(tick, 3, 9) * N) };
			}
		}, 950);
		return () => window.clearInterval(id);
	});

	// What the lit neuron feeds (forward cone) and what feeds it (backward cone), per layer.
	const forward = $derived.by(() => {
		const sets: Set<number>[] = LAYERS.map(() => new Set<number>());
		sets[lead.c].add(lead.r);
		for (let c = lead.c; c < LAYERS.length - 1; c++)
			for (const r of sets[c]) for (const t of targets[c][r]) sets[c + 1].add(t);
		return sets;
	});
	const backward = $derived.by(() => {
		const sets: Set<number>[] = LAYERS.map(() => new Set<number>());
		sets[lead.c].add(lead.r);
		for (let c = lead.c; c > 0; c--)
			for (let s = 0; s < N; s++)
				if (targets[c - 1][s].some((t) => sets[c].has(t))) sets[c - 1].add(s);
		return sets;
	});

	const edges = targets.flatMap((layer, c) =>
		layer.flatMap((ts, s) =>
			ts.map((t) => ({
				c,
				s,
				t,
				d: `M${px(c, s)} ${py(s)}L${px(c + 1, t)} ${py(t)}`
			}))
		)
	);
	const edgeClass = (e: { c: number; s: number; t: number }) => {
		if (e.c >= lead.c && forward[e.c].has(e.s)) return e.c === lead.c ? 'fwd lead-edge' : 'fwd';
		if (e.c + 1 <= lead.c && backward[e.c + 1].has(e.t) && backward[e.c].has(e.s)) return 'back';
		return '';
	};
	const nodeClass = (c: number, r: number) => {
		if (c === lead.c && r === lead.r) return 'lead';
		if (c >= lead.c && forward[c].has(r)) return 'fwd';
		if (c <= lead.c && backward[c].has(r)) return 'back';
		return '';
	};

	function set(c: number, r: number) {
		lead = { c, r };
	}
	function onKey(e: KeyboardEvent) {
		const dc = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		const dr = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (!dc && !dr) return;
		e.preventDefault();
		interacting = true;
		set(
			Math.max(0, Math.min(LAYERS.length - 1, lead.c + dc)),
			Math.max(0, Math.min(N - 1, lead.r + dr))
		);
	}
	function leave() {
		interacting = false;
	}
	const fedCount = $derived(forward[LAYERS.length - 1].size);
</script>

<figure
	class="hn"
	bind:this={host}
	aria-label="Interactive neural network. Point at any neuron to see which neurons it feeds and which feed it."
>
	<div class="hn-top">
		<span class="hn-pass" aria-live="polite">
			forward pass · neuron {lead.r + 1} → {LAYERS[lead.c].name}
			<em>reaches {fedCount} of {N} outputs</em>
		</span>
		<span class="hn-eq" aria-hidden="true">
			softmax(<i>QK</i><sup>⊤</sup> / √<i>d</i>) <i>V</i>
		</span>
	</div>

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<svg
		class="hn-svg"
		viewBox="0 0 560 296"
		role="application"
		tabindex="0"
		aria-label="Network with four layers: Embed, L1, L2 and Out. Use the arrow keys to move the lit neuron."
		onkeydown={onKey}
		onpointerenter={() => (interacting = true)}
		onpointerleave={leave}
		onfocusout={leave}
	>
		<rect class="hn-sq" x="22" y="20" width="9" height="9" aria-hidden="true" />
		<rect class="hn-sq s" x="38" y="34" width="5" height="5" aria-hidden="true" />

		<g class="hn-edges" aria-hidden="true">
			{#each edges as e (`${e.c}-${e.s}-${e.t}`)}
				<path d={e.d} class={edgeClass(e)} />
			{/each}
		</g>

		{#each LAYERS as layer, c (layer.name)}
			<g class="hn-col" style="--ci:{c}">
				{#each ROWS as r (r)}
					<g
						class="hn-n {nodeClass(c, r)}"
						onpointerenter={() => set(c, r)}
						onclick={() => set(c, r)}
						role="presentation"
					>
						<circle class="hit" cx={px(c, r)} cy={py(r)} r="7.5" />
						{#if c === lead.c && r === lead.r}
							<circle class="halo" cx={px(c, r)} cy={py(r)} r="9" />
						{/if}
						<circle class="dot" cx={px(c, r)} cy={py(r)} r={DOT_R} />
					</g>
				{/each}
			</g>
		{/each}

		<g class="hn-labels">
			{#each LAYERS as layer, c (layer.name)}
				<g
					class="hn-lab"
					class:on={c === lead.c}
					onpointerenter={() => set(c, lead.r)}
					onclick={() => set(c, lead.r)}
					role="presentation"
				>
					<rect x={COL_X[c] - 40} y="264" width="80" height="26" fill="transparent" />
					<text class="nm" x={COL_X[c]} y="280" text-anchor="middle">{layer.name}</text>
				</g>
			{/each}
		</g>
	</svg>
</figure>

<style>
	.hn {
		margin: 0;
		padding: 4px 0 0;
		color: var(--ink);
		min-width: 0;
	}
	.hn-top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		padding: 0 12px 0 14px;
		margin-bottom: 4px;
		flex-wrap: wrap;
	}
	.hn-pass {
		font: 500 11px/1.3 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.hn-pass em {
		font-style: normal;
		color: var(--ultra-ink);
		margin-left: 6px;
	}
	.hn-eq {
		font: 400 clamp(17px, 1.55vw, 22px) / 1.1 var(--serif);
		letter-spacing: -0.01em;
	}
	.hn-eq i {
		font-style: italic;
	}
	.hn-svg {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
		outline: none;
		touch-action: manipulation;
	}
	.hn-svg:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 6px;
		border-radius: 6px;
	}
	.hn-sq {
		fill: var(--ultra);
	}
	.hn-sq.s {
		opacity: 0.7;
	}

	/* wires */
	.hn-edges path {
		fill: none;
		stroke: var(--ink-3);
		stroke-width: 0.7;
		opacity: 0.2;
		transition:
			stroke 0.3s var(--ease),
			opacity 0.3s var(--ease),
			stroke-width 0.3s var(--ease);
	}
	.hn-edges path.fwd {
		stroke: var(--ultra);
		stroke-width: 1;
		opacity: 0.55;
	}
	.hn-edges path.fwd.lead-edge {
		stroke-width: 1.6;
		opacity: 0.95;
	}
	.hn-edges path.back {
		stroke: var(--ink-2);
		stroke-width: 0.8;
		opacity: 0.38;
	}

	/* neurons */
	.hn-n {
		cursor: pointer;
	}
	.hn-n .hit {
		fill: transparent;
	}
	.hn-n .dot {
		fill: var(--ink-3);
		opacity: 0.75;
		transition:
			fill 0.3s var(--ease),
			opacity 0.3s var(--ease),
			r 0.3s var(--ease);
	}
	.hn-n.fwd .dot {
		fill: var(--ultra);
		opacity: 1;
	}
	.hn-n.back .dot {
		fill: var(--ink);
		opacity: 1;
	}
	.hn-n.lead .dot {
		fill: var(--ultra);
		opacity: 1;
		r: 4.4;
	}
	.hn-n .halo {
		fill: color-mix(in srgb, var(--ultra) 20%, transparent);
		pointer-events: none;
		animation: hn-pulse 1.6s var(--ease) infinite;
		transform-box: fill-box;
		transform-origin: center;
	}
	@keyframes hn-pulse {
		0%,
		100% {
			scale: 1;
			opacity: 1;
		}
		50% {
			scale: 1.35;
			opacity: 0.45;
		}
	}

	/* the dots settle in column by column on first paint */
	.hn-col .dot {
		animation: hn-in 0.7s var(--ease) both;
		animation-delay: calc(0.15s + var(--ci) * 0.12s);
	}
	@keyframes hn-in {
		from {
			opacity: 0;
		}
	}

	.hn-lab {
		cursor: pointer;
	}
	.hn-lab .nm {
		font: 600 13px/1 var(--sans);
		fill: var(--ink-2);
		transition: fill 0.2s var(--ease);
	}
	.hn-lab.on .nm {
		fill: var(--ultra-ink);
	}

	@media (prefers-reduced-motion: reduce) {
		.hn-n .halo,
		.hn-col .dot {
			animation: none;
		}
	}
	@media (max-width: 560px) {
		.hn-top {
			padding-left: 0;
			padding-right: 0;
		}
	}
</style>
