<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	const base = [0.02, -0.11, 0.37, -0.5, 0.08, 0.91, -0.73, 1.27];
	let bits = $state(8);
	let outlier = $state(1.27);
	let group = $state(8);
	const r = $derived.by(() => {
		const x = [...base.slice(0, 7), outlier];
		const qmax = 2 ** (bits - 1) - 1;
		const rows = x.map((v, i) => {
			const block = x.slice(Math.floor(i / group) * group, (Math.floor(i / group) + 1) * group);
			const s = Math.max(...block.map(Math.abs)) / qmax || 1;
			const q = Math.max(-qmax, Math.min(qmax, Math.round(v / s)));
			return { v, q, hat: q * s, s };
		});
		const mse = rows.reduce((a, t) => a + (t.v - t.hat) ** 2, 0) / rows.length;
		return { rows, rmse: Math.sqrt(mse), qmax };
	});
</script>

<Frame {title}>
	<div class="iv-ctls">
		<label>bits {bits}<input type="range" min="2" max="8" bind:value={bits} /></label>
		<label>
			last value (outlier) {outlier.toFixed(2)}<input
				type="range"
				min="1.27"
				max="20"
				step="0.01"
				bind:value={outlier}
			/>
		</label>
		<label>
			values sharing a scale<select bind:value={group}>
				<option value={8}>8 (one scale)</option><option value={4}>4</option><option value={2}>
					2
				</option>
			</select>
		</label>
	</div>
	<div class="iv-scroll">
		<table class="iv-grid">
			<tbody>
				<tr>
					<th>x</th>{#each r.rows as t, i (i)}<td>{t.v.toFixed(2)}</td>{/each}
				</tr>
				<tr>
					<th>q</th>{#each r.rows as t, i (i)}<td style="background:var(--peri)">{t.q}</td>{/each}
				</tr>
				<tr>
					<th>q × s</th>{#each r.rows as t, i (i)}<td>{t.hat.toFixed(2)}</td>{/each}
				</tr>
			</tbody>
		</table>
	</div>
	<div class="iv-out">
		<div><span>integer range</span><b>±{r.qmax}</b></div>
		<div><span>first block step s</span><b>{r.rows[0].s.toPrecision(3)}</b></div>
		<div><span>RMS error</span><b>{r.rmse.toPrecision(3)}</b></div>
	</div>
</Frame>
