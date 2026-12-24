<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	const words = ['the', 'a', 'this', 'our', 'one', 'some', 'every', 'zebra'];
	const logits = [4.0, 3.2, 2.5, 1.9, 1.4, 0.6, 0.1, -1.5];
	let T = $state(1);
	let k = $state(8);
	let p = $state(1);
	let minP = $state(0);
	let draws = $state<string[]>([]);

	const out = $derived.by(() => {
		const scaled = logits.map((z) => z / Math.max(T, 0.001));
		const m = Math.max(...scaled);
		const e = scaled.map((z) => Math.exp(z - m));
		const sum = e.reduce((a, b) => a + b);
		const raw = e.map((v) => v / sum);
		// logits are already sorted, so every filter keeps a prefix
		let cum = 0;
		let nucleus = 0;
		while (nucleus < raw.length && cum < p - 1e-12) cum += raw[nucleus++];
		const keep = raw.map((v, i) =>
			T === 0 ? i === 0 : i < k && i < Math.max(1, nucleus) && v >= minP * raw[0]
		);
		const kept = raw.reduce((a, v, i) => a + (keep[i] ? v : 0), 0);
		const final = raw.map((v, i) => (keep[i] ? v / kept : 0));
		const entropy = -final.reduce((a, v) => a + (v > 0 ? v * Math.log2(v) : 0), 0);
		return { final, entropy, n: keep.filter(Boolean).length };
	});

	function sample() {
		let u = Math.random();
		let i = 0;
		while (i < words.length - 1 && u >= out.final[i]) u -= out.final[i++];
		draws = [...draws, words[i]].slice(-14);
	}
</script>

<Frame {title}>
	<div class="iv-ctls">
		<label>
			temperature {T.toFixed(2)}<input type="range" min="0" max="2.5" step="0.05" bind:value={T} />
		</label>
		<label>top-k {k}<input type="range" min="1" max="8" step="1" bind:value={k} /></label>
		<label>
			top-p {p.toFixed(2)}<input type="range" min="0.05" max="1" step="0.05" bind:value={p} />
		</label>
		<label>
			min-p {minP.toFixed(2)}<input type="range" min="0" max="0.9" step="0.01" bind:value={minP} />
		</label>
	</div>
	{#each words as w, i (w)}
		<div class="iv-row">
			<span>{w} <small>{logits[i].toFixed(1)}</small></span>
			<span class="iv-track">
				<i class="iv-fill" class:on={i === 0} style="width:{out.final[i] * 100}%"></i>
			</span>
			<span>{(out.final[i] * 100).toFixed(1)}%</span>
		</div>
	{/each}
	<div class="iv-out">
		<div><span>tokens that can be drawn</span><b>{out.n}</b></div>
		<div><span>entropy</span><b>{Math.abs(out.entropy).toFixed(2)} bits</b></div>
	</div>
	<div class="iv-ctls" style="margin:14px 0 0">
		<button class="iv-btn" onclick={sample}>sample a token</button>
	</div>
	<div class="iv-chips">
		{#each draws as d, i (i)}<span class="iv-chip">{d}</span>{/each}
	</div>
</Frame>
