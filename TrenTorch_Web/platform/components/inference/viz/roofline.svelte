<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	// Datasheet dense figures (no sparsity). FP16 compute, HBM bandwidth.
	const gpus = [
		{ name: 'H100 SXM', tflops: 989, tbps: 3.35, gb: 80 },
		{ name: 'A100 80GB SXM', tflops: 312, tbps: 2.04, gb: 80 },
		{ name: 'L4', tflops: 60, tbps: 0.3, gb: 24 }
	];
	let g = $state(0);
	let logB = $state(0);
	let bytes = $state(2);
	let ctx = $state(1000);
	const N = 8.03e9; // Llama 3 8B parameters
	const KV = 131072; // its FP16 KV bytes per token

	const r = $derived.by(() => {
		const gpu = gpus[g];
		const B = 2 ** logB;
		const weights = N * bytes;
		const kv = B * ctx * KV;
		const tMem = (weights + kv) / (gpu.tbps * 1e12);
		const tComp = (2 * N * B) / (gpu.tflops * 1e12);
		const step = Math.max(tMem, tComp);
		return {
			B,
			weights,
			kv,
			tMem,
			tComp,
			step,
			ai: (2 * N * B) / (weights + kv),
			ridge: gpu.tflops / gpu.tbps,
			fits: weights + kv < gpu.gb * 1e9
		};
	});
	const gb = (v: number) => `${(v / 1e9).toFixed(1)} GB`;
	const ms = (v: number) => `${(v * 1000).toFixed(v < 0.001 ? 3 : 1)} ms`;
</script>

<Frame {title}>
	<div class="iv-ctls">
		<label>
			GPU<select bind:value={g}>
				{#each gpus as x, i (x.name)}<option value={i}>{x.name}</option>{/each}
			</select>
		</label>
		<label>
			weights<select bind:value={bytes}>
				<option value={2}>FP16</option><option value={1}>INT8 / FP8</option><option value={0.5}>
					INT4
				</option>
			</select>
		</label>
		<label>batch {r.B}<input type="range" min="0" max="9" step="1" bind:value={logB} /></label>
		<label>
			cached tokens per request {ctx}<input
				type="range"
				min="100"
				max="8000"
				step="100"
				bind:value={ctx}
			/>
		</label>
	</div>
	<div class="iv-row">
		<span>memory time</span><span class="iv-track">
			<i class="iv-fill" class:on={r.tMem >= r.tComp} style="width:{(100 * r.tMem) / r.step}%"></i>
		</span><span>{ms(r.tMem)}</span>
	</div>
	<div class="iv-row">
		<span>compute time</span><span class="iv-track">
			<i class="iv-fill" class:on={r.tComp > r.tMem} style="width:{(100 * r.tComp) / r.step}%"></i>
		</span><span>{ms(r.tComp)}</span>
	</div>
	<div class="iv-out">
		<div><span>intensity / ridge</span><b>{r.ai.toFixed(1)} / {r.ridge.toFixed(0)}</b></div>
		<div><span>best case per token</span><b>{ms(r.step)}</b></div>
		<div>
			<span>aggregate tokens/s</span><b>{Math.round(r.B / r.step).toLocaleString('en-US')}</b>
		</div>
		<div><span>weights + KV</span><b>{gb(r.weights)} + {gb(r.kv)}</b></div>
	</div>
	<p class="iv-say">
		{#if !r.fits}This does not fit on one {gpus[g].name}: the run would fail before latency
			mattered.
		{:else if r.tMem >= r.tComp}Memory-bound: the arithmetic units wait for bytes. Fewer bytes or
			more sequences per read helps.
		{:else}Compute-bound: bandwidth is no longer the limit. Only more FLOP/s helps.{/if}
	</p>
</Frame>
