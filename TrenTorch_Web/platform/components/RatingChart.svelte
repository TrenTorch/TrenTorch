<script lang="ts">
	import {
		dayFraction,
		monthTicks,
		ratingAxis,
		stepPath,
		type RatingPoint
	} from '$processes/profile/chart-math';

	// The rating over time as a step line: it holds until the next result, then jumps.
	let { points }: { points: RatingPoint[] } = $props();

	const W = 520;
	const H = 232;
	const L = 46;
	const R = 14;
	const T = 12;
	const B = 30;
	const innerW = W - L - R;
	const innerH = H - T - B;

	const axis = $derived(ratingAxis(points.map((p) => p.rating)));
	const first = $derived(points[0]?.date ?? '');
	const last = $derived(points[points.length - 1]?.date ?? '');
	const x = (date: string) => +(L + dayFraction(date, first, last) * innerW).toFixed(1);
	const y = (rating: number) =>
		+(T + (1 - (rating - axis.min) / (axis.max - axis.min)) * innerH).toFixed(1);

	const plotted = $derived(points.map((p) => ({ ...p, px: x(p.date), py: y(p.rating) })));
	const line = $derived(stepPath(plotted.map((p) => ({ x: p.px, y: p.py }))));
	const area = $derived(plotted.length > 1 ? `${line}V${T + innerH}H${plotted[0].px}Z` : '');
	const months = $derived(first && last ? monthTicks(first, last) : []);

	let hovered = $state<number | null>(null);
	const fmt = (iso: string) =>
		new Date(iso + 'T00:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' });
	const spoken = $derived(
		`Rating history: ${points[0]?.rating ?? ''} on ${fmt(first)}, ${points[points.length - 1]?.rating ?? ''} on ${fmt(last)}`
	);
</script>

<svg
	viewBox="0 0 {W} {H}"
	class="rc"
	role="img"
	aria-label={spoken}
	onpointerleave={() => (hovered = null)}
>
	<defs>
		<linearGradient id="rc-fill" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="var(--ultra)" stop-opacity="0.22" />
			<stop offset="1" stop-color="var(--ultra)" stop-opacity="0" />
		</linearGradient>
	</defs>

	{#each axis.ticks as tick (tick)}
		<line class="grid" x1={L} x2={W - R} y1={y(tick)} y2={y(tick)} />
		<text class="yl" x={L - 12} y={y(tick) + 4} text-anchor="end">{tick}</text>
	{/each}
	{#each months as m (m.label + m.fraction)}
		<text class="xl" x={L + m.fraction * innerW} y={H - 8} text-anchor="middle">{m.label}</text>
	{/each}

	{#if area}<path class="area" d={area} />{/if}
	<path class="line" d={line} />

	{#each plotted as p, i (i)}
		{@const end = i === plotted.length - 1}
		<circle
			class="pt"
			class:end
			class:start={i === 0}
			class:on={hovered === i}
			cx={p.px}
			cy={p.py}
			r={i === 0 || end || hovered === i ? 4.5 : 0}
		/>
		<circle
			class="hit"
			cx={p.px}
			cy={p.py}
			r="9"
			role="presentation"
			onpointerenter={() => (hovered = i)}
		/>
	{/each}
</svg>
<p class="rc-cap" aria-live="polite">
	{#if hovered !== null}
		<b>{points[hovered].rating}</b> on {fmt(points[hovered].date)}
	{/if}
</p>

<style>
	.rc {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}
	.grid {
		stroke: var(--rule);
		stroke-width: 1;
		stroke-dasharray: 2 5;
	}
	.yl,
	.xl {
		font: 400 11.5px/1 var(--mono);
		fill: var(--ink-2);
	}
	.area {
		fill: url(#rc-fill);
	}
	.line {
		fill: none;
		stroke: var(--ultra);
		stroke-width: 1.7;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.pt {
		fill: var(--ultra);
		stroke: var(--ivory);
		stroke-width: 1.5;
		transition: r 0.2s var(--ease);
	}
	.pt.end {
		fill: var(--ivory);
		stroke: var(--ultra);
		stroke-width: 1.7;
	}
	.hit {
		fill: transparent;
		cursor: crosshair;
	}
	.rc-cap {
		min-height: 20px;
		margin: 4px 0 0;
		font: 400 12px/1.4 var(--mono);
		color: var(--ink-3);
	}
	.rc-cap b {
		color: var(--ink);
		font-weight: 500;
	}
</style>
