<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	let slow = $state(1);
	let slowMs = $state(4000);
	const n = 100;
	const xs = $derived(Array.from({ length: n }, (_, i) => (i < n - slow ? 40 : slowMs)));
	const pct = (p: number) => {
		const r = (p / 100) * (n - 1);
		const lo = Math.floor(r);
		return xs[lo] + (r - lo) * (xs[Math.min(lo + 1, n - 1)] - xs[lo]);
	};
	const stats = $derived([
		['mean', xs.reduce((a, b) => a + b) / n],
		['P50', pct(50)],
		['P95', pct(95)],
		['P99', pct(99)],
		['max', xs[n - 1]]
	] as [string, number][]);
</script>

<Frame {title}>
	<div class="iv-ctls">
		<label>
			slow requests out of 100: {slow}<input type="range" min="0" max="20" bind:value={slow} />
		</label>
		<label>
			slow latency {slowMs} ms<input
				type="range"
				min="100"
				max="8000"
				step="100"
				bind:value={slowMs}
			/>
		</label>
	</div>
	{#each stats as [name, v] (name)}
		<div class="iv-row">
			<span>{name}</span><span class="iv-track">
				<i
					class="iv-fill"
					class:on={name === 'P99'}
					style="width:{(100 * v) / Math.max(slowMs, 40)}%"
				></i>
			</span><span>{v.toFixed(0)} ms</span>
		</div>
	{/each}
	<p class="iv-say">
		With exactly one slow request in 100, P99 still reports the fast value. A percentile cannot see
		a tail smaller than itself.
	</p>
</Frame>
