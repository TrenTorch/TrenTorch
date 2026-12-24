<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	const models = [
		{ name: 'Llama 3 8B', L: 32, q: 32, kv: 8, d: 128 },
		{ name: 'Llama 3 70B', L: 80, q: 64, kv: 8, d: 128 },
		{ name: 'Mistral 7B', L: 32, q: 32, kv: 8, d: 128 }
	];
	let m = $state(1);
	let variant = $state('gqa');
	let logS = $state(13);
	let B = $state(16);
	let bytes = $state(2);
	const r = $derived.by(() => {
		const x = models[m];
		const heads = variant === 'mha' ? x.q : variant === 'mqa' ? 1 : x.kv;
		const perToken = 2 * x.L * heads * x.d * bytes;
		return {
			heads,
			perToken,
			total: perToken * 2 ** logS * B,
			mha: 2 * x.L * x.q * x.d * bytes * 2 ** logS * B
		};
	});
	const size = (v: number) =>
		v >= 2 ** 30
			? `${(v / 2 ** 30).toFixed(1)} GiB`
			: v >= 2 ** 20
				? `${(v / 2 ** 20).toFixed(1)} MiB`
				: `${(v / 1024).toFixed(0)} KiB`;
</script>

<Frame {title}>
	<div class="iv-ctls">
		<label>
			model<select bind:value={m}>
				{#each models as x, i (x.name)}<option value={i}>{x.name}</option>{/each}
			</select>
		</label>
		<label>
			attention<select bind:value={variant}>
				<option value="mha">MHA</option><option value="gqa">GQA (as shipped)</option><option
					value="mqa"
				>
					MQA
				</option>
			</select>
		</label>
		<label>
			element<select bind:value={bytes}>
				<option value={2}>FP16 / BF16</option><option value={1}>INT8</option>
			</select>
		</label>
		<label>
			sequence {(2 ** logS).toLocaleString('en-US')}<input
				type="range"
				min="9"
				max="17"
				bind:value={logS}
			/>
		</label>
		<label>batch {B}<input type="range" min="1" max="128" bind:value={B} /></label>
	</div>
	<div class="iv-row">
		<span>MHA</span><span class="iv-track"><i class="iv-fill" style="width:100%"></i></span><span>
			{size(r.mha)}
		</span>
	</div>
	<div class="iv-row">
		<span>selected</span><span class="iv-track">
			<i class="iv-fill on" style="width:{(100 * r.total) / r.mha}%"></i>
		</span><span>{size(r.total)}</span>
	</div>
	<div class="iv-out">
		<div><span>KV heads stored</span><b>{r.heads}</b></div>
		<div><span>per token</span><b>{size(r.perToken)}</b></div>
		<div><span>H100 80GB cards for KV alone</span><b>{Math.ceil(r.total / 80e9)}</b></div>
	</div>
</Frame>
