<script lang="ts">
	import { onMount } from 'svelte';

	const TOKENS = ['The', 'model', 'learns', '.'];
	const LAYERS = [
		{ name: 'Embed', shape: '(4 × 768)' },
		{ name: 'L1', shape: '(4 × 768)' },
		{ name: 'L2', shape: '(4 × 768)' },
		{ name: 'L4', shape: '(4 × 768)' }
	];

	const ROW_Y = [64, 124, 184, 244];
	const COL_X = [174, 286, 398, 510];
	const PILL_X = 14;
	const PILL_W = 88;
	const PILL_H = 30;
	const NODE_R = 11.5;

	let activeToken = $state(0);
	let activeLayer = $state(2);
	let still = $state(true);
	let interacting = $state(false);

	onMount(() => {
		still =
			Boolean(navigator.webdriver) ||
			(typeof window.matchMedia === 'function' &&
				!window.matchMedia('(prefers-reduced-motion: no-preference)').matches);
	});

	// Calm forward pass sweep across layers, then step to the next token.
	$effect(() => {
		if (still || interacting) return;
		const id = window.setInterval(() => {
			if (activeLayer < LAYERS.length - 1) {
				activeLayer += 1;
			} else {
				activeLayer = 0;
				activeToken = (activeToken + 1) % TOKENS.length;
			}
		}, 1100);
		return () => window.clearInterval(id);
	});

	function selectToken(idx: number) {
		activeToken = idx;
	}

	function selectNode(tokenIdx: number, layerIdx: number) {
		activeToken = tokenIdx;
		activeLayer = layerIdx;
	}

	function selectLayer(layerIdx: number) {
		activeLayer = layerIdx;
	}

	function onTokenKey(e: KeyboardEvent, idx: number) {
		if (e.key === 'ArrowRight') {
			e.preventDefault();
			selectLayer(0);
			(document.getElementById(`ha-node-${idx}-0`) as HTMLElement | null)?.focus();
			return;
		}
		const delta = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (!delta) return;
		e.preventDefault();
		const next = (idx + delta + TOKENS.length) % TOKENS.length;
		selectToken(next);
		(document.getElementById(`ha-tok-${next}`) as HTMLElement | null)?.focus();
	}

	function onNodeKey(e: KeyboardEvent, r: number, c: number) {
		const dr = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		const dc = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		if (!dr && !dc) return;
		e.preventDefault();
		if (c === 0 && dc === -1) {
			(document.getElementById(`ha-tok-${r}`) as HTMLElement | null)?.focus();
			return;
		}
		const nr = (r + dr + TOKENS.length) % TOKENS.length;
		const nc = Math.max(0, Math.min(LAYERS.length - 1, c + dc));
		selectNode(nr, nc);
		(document.getElementById(`ha-node-${nr}-${nc}`) as HTMLElement | null)?.focus();
	}

	function onLayerKey(e: KeyboardEvent, c: number) {
		const dc =
			e.key === 'ArrowRight' || e.key === 'ArrowDown'
				? 1
				: e.key === 'ArrowLeft' || e.key === 'ArrowUp'
					? -1
					: 0;
		if (!dc) return;
		e.preventDefault();
		const nc = (c + dc + LAYERS.length) % LAYERS.length;
		selectLayer(nc);
		(document.getElementById(`ha-col-${nc}`) as HTMLElement | null)?.focus();
	}

	function leave(e: FocusEvent | PointerEvent) {
		const root = e.currentTarget as HTMLElement;
		const to = (e as FocusEvent).relatedTarget as Node | null;
		if (to && root.contains(to)) return;
		interacting = false;
	}
</script>

<figure
	class="ha-flow"
	aria-label="Interactive transformer forward pass. Hover or select any token, layer, or node to trace activation up to that layer."
	onpointerenter={() => (interacting = true)}
	onpointerleave={leave}
	onfocusin={() => (interacting = true)}
	onfocusout={leave}
>
	<div class="ha-eq-row">
		<span class="ha-pass" aria-live="polite">
			forward pass · “{TOKENS[activeToken]}” → {LAYERS[activeLayer].name}
		</span>
		<span class="ha-eq" aria-hidden="true">
			softmax(<i>QK</i><sup>⊤</sup> / √<i>d</i>) <i>V</i>
		</span>
	</div>

	<svg
		class="ha-svg"
		viewBox="0 0 560 318"
		role="group"
		aria-label="Forward pass nodes across Embed, L1, L2, and L4"
	>
		<defs>
			<marker
				id="ha-arrow-red"
				viewBox="0 0 10 10"
				refX="8"
				refY="5"
				markerWidth="5.5"
				markerHeight="5.5"
				orient="auto-start-reverse"
			>
				<path d="M1 1.5 L9 5 L1 8.5 z" fill="var(--ultra)" />
			</marker>
			<marker
				id="ha-arrow-ink"
				viewBox="0 0 10 10"
				refX="8"
				refY="5"
				markerWidth="4.5"
				markerHeight="4.5"
				orient="auto-start-reverse"
			>
				<path d="M1 2 L8.5 5 L1 8 z" fill="var(--ink-3)" />
			</marker>
		</defs>

		<!-- Faint cross-layer attention / residual web between adjacent layer columns -->
		<g class="ha-web" aria-hidden="true">
			{#each [0, 1, 2] as c (c)}
				{#each ROW_Y as y1, r1 (r1)}
					{#each ROW_Y as y2, r2 (r2)}
						{@const inPrefix = c < activeLayer && r1 <= activeToken && r2 === activeToken}
						{@const isDirect = c < activeLayer && r1 === activeToken && r2 === activeToken}
						{@const isPast = c >= activeLayer}
						<line
							x1={COL_X[c] + NODE_R}
							{y1}
							x2={COL_X[c + 1] - NODE_R}
							{y2}
							class:causal={r2 >= r1 && !isPast}
							class:causal-flow={inPrefix && !isDirect}
							class:active-edge={isDirect}
							class:future={isPast}
						/>
					{/each}
				{/each}
			{/each}
		</g>

		<!-- Vertical sequence flow arrows within each layer column -->
		<g class="ha-down" aria-hidden="true">
			{#each COL_X as x, c (c)}
				{#each [0, 1, 2] as r (r)}
					<line
						x1={x}
						y1={ROW_Y[r] + NODE_R + 5}
						x2={x}
						y2={ROW_Y[r + 1] - NODE_R - 6}
						class:future={c > activeLayer}
						class:active-down={c <= activeLayer && r < activeToken}
						marker-end="url(#ha-arrow-ink)"
					/>
				{/each}
			{/each}
		</g>

		<!-- Token input connector lines + active Torch-red forward arrow -->
		<g class="ha-entry" aria-hidden="true">
			{#each ROW_Y as y, r (r)}
				{#if r === activeToken}
					<line
						class="ha-arrow-active"
						x1={PILL_X + PILL_W + 6}
						y1={y}
						x2={COL_X[0] - NODE_R - 7}
						y2={y}
						marker-end="url(#ha-arrow-red)"
					/>
				{:else}
					<line
						class="ha-arrow-dim"
						class:context-tok={r < activeToken}
						x1={PILL_X + PILL_W + 6}
						y1={y}
						x2={COL_X[0] - NODE_R - 6}
						y2={y}
					/>
				{/if}
			{/each}

			<!-- Active horizontal progression signal up through activeLayer -->
			{#if activeLayer > 0}
				<line
					class="ha-arrow-active"
					x1={COL_X[0] + NODE_R + 2}
					y1={ROW_Y[activeToken]}
					x2={COL_X[activeLayer] - NODE_R - 7}
					y2={ROW_Y[activeToken]}
					marker-end="url(#ha-arrow-red)"
				/>
			{/if}
		</g>

		<!-- Interactive layer circle nodes (forward pass stops cleanly at activeLayer) -->
		<g class="ha-nodes">
			{#each COL_X as x, c (c)}
				{#each ROW_Y as y, r (r)}
					{@const isLead = r === activeToken && c === activeLayer}
					{@const isPath = r === activeToken && c < activeLayer}
					{@const isContext = r < activeToken && c < activeLayer}
					{@const isFuture = c > activeLayer}
					<g
						id={`ha-node-${r}-${c}`}
						role="button"
						tabindex="0"
						aria-pressed={isLead}
						aria-label={`Trace ${TOKENS[r]} through ${LAYERS[c].name}`}
						class="ha-node-btn"
						onclick={() => selectNode(r, c)}
						onpointerenter={() => selectNode(r, c)}
						onfocus={() => selectNode(r, c)}
						onkeydown={(e) => onNodeKey(e, r, c)}
					>
						<circle class="ha-hit" cx={x} cy={y} r={NODE_R + 9} />
						{#if isLead}
							<circle class="ha-halo" cx={x} cy={y} r={NODE_R + 6} />
						{/if}
						<circle
							class="ha-node"
							class:lead={isLead}
							class:path={isPath}
							class:context={isContext}
							class:future={isFuture}
							cx={x}
							cy={y}
							r={NODE_R}
						/>
					</g>
				{/each}
			{/each}
		</g>

		<!-- Token pills (interactive) -->
		<g class="ha-pills">
			{#each TOKENS as tok, r (tok)}
				{@const y = ROW_Y[r] - PILL_H / 2}
				{@const on = r === activeToken}
				<g
					id={`ha-tok-${r}`}
					role="button"
					tabindex="0"
					aria-pressed={on}
					aria-label={`Trace token ${tok}`}
					class="ha-pill"
					class:on
					class:context={r < activeToken}
					onclick={() => selectToken(r)}
					onpointerenter={() => selectToken(r)}
					onfocus={() => selectToken(r)}
					onkeydown={(e) => onTokenKey(e, r)}
				>
					<rect x={PILL_X} {y} width={PILL_W} height={PILL_H} rx={PILL_H / 2} />
					<text x={PILL_X + PILL_W / 2} y={ROW_Y[r] + 4.5} text-anchor="middle">{tok}</text>
				</g>
			{/each}
		</g>

		<!-- Interactive layer column labels below the diagram -->
		<g class="ha-cols">
			{#each LAYERS as col, c (col.name)}
				{@const on = c === activeLayer}
				{@const passed = c <= activeLayer}
				<g
					id={`ha-col-${c}`}
					role="button"
					tabindex="0"
					aria-pressed={on}
					aria-label={`Advance forward pass to ${col.name}`}
					class="ha-col-btn"
					class:on
					class:passed
					onclick={() => selectLayer(c)}
					onpointerenter={() => selectLayer(c)}
					onfocus={() => selectLayer(c)}
					onkeydown={(e) => onLayerKey(e, c)}
				>
					<rect x={COL_X[c] - 34} y="274" width="68" height="40" rx="6" fill="transparent" />
					<text class="ha-col-name" x={COL_X[c]} y="290" text-anchor="middle">{col.name}</text>
					<text class="ha-col-dim" x={COL_X[c]} y="307" text-anchor="middle">{col.shape}</text>
				</g>
			{/each}
		</g>
	</svg>
</figure>

<style>
	.ha-flow {
		margin: 0;
		padding: 4px 0 0;
		color: var(--ink);
		min-width: 0;
	}
	.ha-eq-row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		padding: 0 12px 0 14px;
		margin-bottom: 4px;
		flex-wrap: wrap;
	}
	.ha-pass {
		font: 500 11px/1.2 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.ha-eq {
		font: 400 clamp(17px, 1.55vw, 22px) / 1.1 var(--serif);
		color: var(--ink);
		letter-spacing: -0.01em;
	}
	.ha-eq i {
		font-style: italic;
	}
	.ha-svg {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}
	.ha-web line {
		stroke: var(--ink-3);
		stroke-width: 0.9;
		opacity: 0.14;
		transition:
			stroke 0.25s var(--ease),
			opacity 0.25s var(--ease),
			stroke-width 0.25s var(--ease);
	}
	.ha-web line.causal {
		opacity: 0.2;
	}
	.ha-web line.future {
		opacity: 0.07;
	}
	.ha-web line.causal-flow {
		stroke: var(--ultra);
		stroke-width: 1.1;
		opacity: 0.34;
	}
	.ha-web line.active-edge {
		stroke: var(--ultra);
		stroke-width: 1.65;
		opacity: 0.78;
	}
	.ha-down line {
		stroke: var(--ink-3);
		stroke-width: 1;
		opacity: 0.55;
		transition: opacity 0.25s var(--ease);
	}
	.ha-down line.active-down {
		opacity: 0.85;
	}
	.ha-down line.future {
		opacity: 0.22;
	}
	.ha-arrow-dim {
		stroke: var(--ink-3);
		stroke-width: 1.1;
		opacity: 0.24;
	}
	.ha-arrow-dim.context-tok {
		opacity: 0.45;
	}
	.ha-arrow-active {
		stroke: var(--ultra);
		stroke-width: 1.8;
		stroke-linecap: round;
	}
	.ha-node-btn {
		cursor: pointer;
	}
	.ha-hit {
		fill: transparent;
		stroke: none;
	}
	.ha-node {
		fill: var(--ivory);
		stroke: var(--ink-2);
		stroke-width: 1.45;
		transition:
			fill 0.25s var(--ease),
			stroke 0.25s var(--ease),
			stroke-width 0.25s var(--ease),
			opacity 0.25s var(--ease);
	}
	.ha-node.context {
		stroke: var(--ink);
		fill: color-mix(in srgb, var(--ink) 5%, var(--ivory));
	}
	.ha-node.future {
		opacity: 0.38;
	}
	.ha-node.path {
		stroke: var(--ultra);
		stroke-width: 1.8;
		fill: color-mix(in srgb, var(--ultra) 14%, var(--ivory));
	}
	.ha-node.lead {
		fill: var(--ultra);
		stroke: var(--ultra);
		stroke-width: 1.8;
	}
	.ha-halo {
		fill: color-mix(in srgb, var(--ultra) 18%, transparent);
		stroke: none;
		pointer-events: none;
	}
	.ha-pill {
		cursor: pointer;
	}
	.ha-pill rect {
		fill: var(--ivory);
		stroke: var(--ink-2);
		stroke-width: 1.3;
		transition:
			stroke 0.25s var(--ease),
			fill 0.25s var(--ease);
	}
	.ha-pill text {
		font: 500 13px/1 var(--sans);
		fill: var(--ink);
		pointer-events: none;
		user-select: none;
	}
	.ha-pill.context rect {
		stroke: var(--ink-2);
	}
	.ha-pill:hover rect {
		stroke: var(--ink);
	}
	.ha-pill.on rect {
		stroke: var(--ultra);
		stroke-width: 1.75;
		fill: color-mix(in srgb, var(--ultra) 7%, var(--ivory));
	}
	.ha-col-btn {
		cursor: pointer;
	}
	.ha-col-name {
		font: 600 13.5px/1 var(--sans);
		fill: var(--ink-2);
		transition: fill 0.2s var(--ease);
	}
	.ha-col-btn.passed .ha-col-name {
		fill: var(--ink);
	}
	.ha-col-btn.on .ha-col-name {
		fill: var(--ultra-ink);
	}
	.ha-col-dim {
		font: 400 11.5px/1 var(--mono);
		fill: var(--ink-3);
	}
	.ha-pill:focus-visible,
	.ha-node-btn:focus-visible,
	.ha-col-btn:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 3px;
	}
	@media (max-width: 560px) {
		.ha-eq-row {
			padding-left: 0;
			padding-right: 0;
		}
	}
</style>
