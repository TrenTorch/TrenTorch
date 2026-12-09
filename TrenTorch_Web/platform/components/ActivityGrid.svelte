<script lang="ts">
	/* eslint-disable svelte/prefer-svelte-reactivity -- throwaway Dates for calendar math, never stored in state */
	import { heatLevel } from '$processes/profile/chart-math';

	// One square per day, a column per week (Sunday on top), the last column ending today.
	let { dates, weeks = 26 }: { dates: string[]; weeks?: number } = $props();

	const CELL = 14;
	const GAP = 4;
	const STEP = CELL + GAP;
	const TOP = 2;
	const LABEL_H = 26;

	// Local calendar day, so a solve at 11pm lands on the day the person saw.
	const dayKey = (d: Date) =>
		`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

	const counts = $derived.by(() => {
		const map = new Map<string, number>();
		for (const iso of dates) {
			const key = dayKey(new Date(iso));
			map.set(key, (map.get(key) ?? 0) + 1);
		}
		return map;
	});

	const grid = $derived.by(() => {
		const today = new Date();
		today.setHours(0, 0, 0, 0);
		const start = new Date(today);
		start.setDate(today.getDate() - today.getDay() - (weeks - 1) * 7);
		const cells: { key: string; count: number; week: number; day: number }[] = [];
		for (let week = 0; week < weeks; week++) {
			for (let day = 0; day < 7; day++) {
				const d = new Date(start);
				d.setDate(start.getDate() + week * 7 + day);
				if (d > today) continue;
				const key = dayKey(d);
				cells.push({ key, count: counts.get(key) ?? 0, week, day });
			}
		}
		const months: { label: string; week: number }[] = [];
		let lastMonth = -1;
		for (let week = 0; week < weeks; week++) {
			const d = new Date(start);
			d.setDate(start.getDate() + week * 7);
			if (d.getMonth() !== lastMonth && (week === 0 || d.getDate() <= 7)) {
				// a label too close to the previous one would overlap it
				if (!months.length || week - months[months.length - 1].week >= 3)
					months.push({ label: d.toLocaleDateString('en', { month: 'short' }), week });
				lastMonth = d.getMonth();
			}
		}
		return { cells, months };
	});

	const total = $derived(grid.cells.reduce((sum, c) => sum + c.count, 0));
	const activeDays = $derived(grid.cells.filter((c) => c.count > 0).length);
	const width = $derived(weeks * STEP - GAP);
	const height = TOP + 7 * STEP - GAP + LABEL_H;

	let hovered = $state<{ key: string; count: number } | null>(null);
	const formatDay = (key: string) =>
		new Date(key + 'T00:00:00').toLocaleDateString('en', {
			weekday: 'short',
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});
</script>

<svg
	viewBox="0 0 {width} {height}"
	class="ag"
	role="img"
	aria-label="Activity: {total} questions solved over the last {weeks} weeks on {activeDays} days"
	onpointerleave={() => (hovered = null)}
>
	{#each grid.cells as cell (cell.key)}
		<rect
			class="l{heatLevel(cell.count)}"
			class:on={hovered?.key === cell.key}
			x={cell.week * STEP}
			y={TOP + cell.day * STEP}
			width={CELL}
			height={CELL}
			rx="3"
			role="presentation"
			onpointerenter={() => (hovered = { key: cell.key, count: cell.count })}
		/>
	{/each}
	{#each grid.months as month (month.week)}
		<text class="ml" x={month.week * STEP} y={height - 6}>{month.label}</text>
	{/each}
</svg>
<p class="ag-cap" aria-live="polite">
	{#if hovered}
		<b>{hovered.count}</b>
		{hovered.count === 1 ? 'question' : 'questions'} on {formatDay(hovered.key)}
	{/if}
</p>

<style>
	.ag {
		display: block;
		width: 100%;
		height: auto;
	}
	.ag rect {
		fill: var(--stone);
		transition: fill 0.2s var(--ease);
	}
	.ag rect.l1 {
		fill: color-mix(in srgb, var(--ultra) 28%, var(--stone));
	}
	.ag rect.l2 {
		fill: color-mix(in srgb, var(--ultra) 52%, var(--stone));
	}
	.ag rect.l3 {
		fill: color-mix(in srgb, var(--ultra) 78%, var(--stone));
	}
	.ag rect.l4 {
		fill: var(--ultra);
	}
	.ag rect.on {
		stroke: var(--ink);
		stroke-width: 1.2;
	}
	.ml {
		font: 400 12px/1 var(--mono);
		fill: var(--ink-2);
	}
	.ag-cap {
		min-height: 20px;
		margin: 6px 0 0;
		font: 400 12px/1.4 var(--mono);
		color: var(--ink-3);
	}
	.ag-cap b {
		color: var(--ink);
		font-weight: 500;
	}
</style>
