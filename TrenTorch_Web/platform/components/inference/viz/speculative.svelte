<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	const names = ['cat', 'dog', 'fox'];
	const target = [0.5, 0.3, 0.2];
	let qCat = $state(0.7);
	let gamma = $state(4);
	const r = $derived.by(() => {
		const q = [qCat, (1 - qCat) * (2 / 3), (1 - qCat) / 3];
		const accepted = target.map((p, i) => Math.min(p, q[i]));
		const alpha = accepted.reduce((a, b) => a + b);
		const residual = target.map((p, i) => Math.max(0, p - q[i]));
		let expected = 0;
		for (let k = 0; k <= gamma; k++) expected += alpha ** k;
		return { q, accepted, residual, alpha, expected };
	});
</script>

<Frame {title}>
	<div class="iv-ctls">
		<label>
			draft probability of "cat" {qCat.toFixed(2)}<input
				type="range"
				min="0.01"
				max="0.98"
				step="0.01"
				bind:value={qCat}
			/>
		</label>
		<label>
			draft length γ = {gamma}<input type="range" min="1" max="10" bind:value={gamma} />
		</label>
	</div>
	<div class="iv-scroll">
		<table class="iv-grid">
			<thead>
				<tr>
					<th></th><th>target p</th><th>draft q</th><th>via accept</th><th>via resample</th><th>
						total
					</th>
				</tr>
			</thead>
			<tbody>
				{#each names as n, i (n)}
					<tr>
						<th>{n}</th><td>{target[i].toFixed(2)}</td><td>{r.q[i].toFixed(2)}</td>
						<td>{r.accepted[i].toFixed(3)}</td><td>{r.residual[i].toFixed(3)}</td>
						<td style="background:var(--peri)">{(r.accepted[i] + r.residual[i]).toFixed(3)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<div class="iv-out">
		<div><span>acceptance rate α</span><b>{r.alpha.toFixed(2)}</b></div>
		<div><span>tokens per target pass</span><b>{r.expected.toFixed(2)}</b></div>
	</div>
	<p class="iv-say">
		Move the draft anywhere: the total column stays equal to p. Only the speed changes.
	</p>
</Frame>
