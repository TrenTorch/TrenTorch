<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	// Each component writes a 2-D vector; the readout direction is u_correct - u_wrong.
	const parts = [
		{ name: 'embedding', v: [0.2, 0.5] },
		{ name: 'attn 1', v: [0.4, -0.3] },
		{ name: 'mlp 1', v: [-0.2, 0.8] },
		{ name: 'attn 2', v: [1.9, 0.1] },
		{ name: 'mlp 2', v: [0.5, -0.6] }
	];
	let on = $state(parts.map(() => true));
	let angle = $state(0);
	const u = $derived([Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)]);
	const c = $derived(parts.map((p, i) => (on[i] ? p.v[0] * u[0] + p.v[1] * u[1] : 0)));
	const total = $derived(c.reduce((a, b) => a + b, 0));
</script>

<Frame {title}>
	<div class="iv-ctls">
		<label>
			angle of u_correct − u_wrong: {angle}°<input
				type="range"
				min="0"
				max="360"
				bind:value={angle}
			/>
		</label>
	</div>
	{#each parts as p, i (p.name)}
		<div class="iv-row">
			<label><input type="checkbox" bind:checked={on[i]} /> {p.name}</label>
			<span class="iv-track">
				<i class="iv-fill" class:on={c[i] > 0} style="width:{(Math.abs(c[i]) / 2) * 100}%"></i>
			</span>
			<span>{c[i] >= 0 ? '+' : ''}{c[i].toFixed(2)}</span>
		</div>
	{/each}
	<div class="iv-out">
		<div><span>logit difference (sum of the rows)</span><b>{total.toFixed(2)}</b></div>
	</div>
	<p class="iv-say">
		Red bars push toward the correct token, grey bars push against it. Unticking a row removes
		exactly its bar.
	</p>
</Frame>
