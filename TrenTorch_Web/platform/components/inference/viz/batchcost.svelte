<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	let price = $state(3);
	let slo = $state(30);
	let ctx = $state(2000);
	// 8B model at FP16 on an H100: the roofline floor, then an assumed 60% of it in practice.
	const rows = $derived(
		[1, 4, 16, 64, 128, 256].map((B) => {
			const bytes = 16.06e9 + B * ctx * 131072;
			const step = Math.max(bytes / 3.35e12, (2 * 8.03e9 * B) / 989e12) / 0.6;
			const tps = B / step;
			const fits = bytes + 8e9 < 80e9;
			return {
				B,
				ms: step * 1000,
				tps,
				cost: (price / (tps * 3600)) * 1e6,
				fits,
				ok: fits && step * 1000 <= slo
			};
		})
	);
	const best = $derived(rows.filter((r) => r.ok).sort((a, b) => a.cost - b.cost)[0]);
</script>

<Frame {title}>
	<div class="iv-ctls">
		<label>
			GPU price ${price.toFixed(2)} per hour<input
				type="range"
				min="1"
				max="10"
				step="0.25"
				bind:value={price}
			/>
		</label>
		<label>TPOT limit {slo} ms<input type="range" min="5" max="100" bind:value={slo} /></label>
		<label>
			cached tokens per request {ctx}<input
				type="range"
				min="200"
				max="8000"
				step="200"
				bind:value={ctx}
			/>
		</label>
	</div>
	<div class="iv-scroll">
		<table class="iv-grid">
			<thead>
				<tr><th>batch</th><th>step ms</th><th>tokens/s</th><th>$ per 1M</th><th>verdict</th></tr>
			</thead>
			<tbody>
				{#each rows as r (r.B)}
					<tr style={best?.B === r.B ? 'background:var(--peri)' : ''}>
						<td>{r.B}</td><td>{r.fits ? r.ms.toFixed(1) : '·'}</td><td>
							{r.fits ? Math.round(r.tps) : '·'}
						</td>
						<td>{r.fits ? r.cost.toFixed(3) : '·'}</td>
						<td>
							{!r.fits
								? 'out of memory'
								: !r.ok
									? 'too slow'
									: best?.B === r.B
										? 'cheapest feasible'
										: 'ok'}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="iv-say">
		Prices are inputs, not quotes. The model assumes a real engine reaches 60% of the roofline.
	</p>
</Frame>
