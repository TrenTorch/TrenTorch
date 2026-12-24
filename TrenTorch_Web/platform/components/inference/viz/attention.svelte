<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	const tokens = ['The', 'cat', 'sat', 'on', 'the', 'mat'];
	// Fixed illustrative dot products for d_k = 64 (standard deviation about 8).
	const dot = [
		[9, 2, -3, 1, 4, -2],
		[7, 11, 3, -4, 0, 2],
		[-1, 13, 8, 2, -5, 3],
		[2, -2, 12, 6, 1, 4],
		[8, 1, -3, 5, 10, 0],
		[-4, 6, 2, 9, 11, 7]
	];
	let causal = $state(true);
	let scaled = $state(true);
	let row = $state(2);
	const weights = $derived(
		dot.map((r, i) => {
			const s = r.map((v, j) => (causal && j > i ? -Infinity : scaled ? v / 8 : v));
			const m = Math.max(...s);
			const e = s.map((v) => Math.exp(v - m));
			const sum = e.reduce((a, b) => a + b);
			return e.map((v) => v / sum);
		})
	);
	const entropy = $derived(-weights[row].reduce((a, v) => a + (v > 0 ? v * Math.log2(v) : 0), 0));
</script>

<Frame {title}>
	<div class="iv-ctls">
		<button class="iv-btn" aria-pressed={causal} onclick={() => (causal = !causal)}>
			causal mask: {causal ? 'on' : 'off'}
		</button>
		<button class="iv-btn" aria-pressed={scaled} onclick={() => (scaled = !scaled)}>
			divide by √64: {scaled ? 'on' : 'off'}
		</button>
	</div>
	<div class="iv-scroll">
		<table class="iv-grid">
			<thead>
				<tr>
					<th></th>{#each tokens as t, j (j)}<th>{t}</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each weights as w, i (i)}
					<tr>
						<th>
							<button
								class="iv-btn"
								style={row === i ? 'border-color:var(--ultra)' : ''}
								onclick={() => (row = i)}
							>
								{tokens[i]}
							</button>
						</th>
						{#each w as v, j (j)}
							<td style="background:color-mix(in srgb, var(--ultra) {v * 70}%, transparent)">
								{causal && j > i ? '·' : v.toFixed(2)}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<div class="iv-out">
		<div>
			<span>query "{tokens[row]}" top weight</span><b>{Math.max(...weights[row]).toFixed(3)}</b>
		</div>
		<div><span>entropy of its row</span><b>{Math.abs(entropy).toFixed(2)} bits</b></div>
	</div>
	<p class="iv-say">
		Turn the scaling off and each row collapses onto one key, which is where softmax gradients
		vanish.
	</p>
</Frame>
