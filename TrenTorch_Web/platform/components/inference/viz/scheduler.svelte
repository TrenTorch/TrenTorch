<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	const jobs = [
		{ id: 'A', len: 12 },
		{ id: 'B', len: 3 },
		{ id: 'C', len: 5 },
		{ id: 'D', len: 4 },
		{ id: 'E', len: 2 },
		{ id: 'F', len: 6 },
		{ id: 'G', len: 3 },
		{ id: 'H', len: 4 }
	];
	let mode = $state('static');
	let slots = $state(4);

	const run = $derived.by(() => {
		const queue = jobs.map((j) => ({ ...j }));
		const lanes: string[][] = Array.from({ length: slots }, () => []);
		const active: ({ id: string; left: number } | null)[] = Array(slots).fill(null);
		const done: number[] = [];
		let step = 0;
		while ((queue.length || active.some(Boolean)) && step < 80) {
			const empty = active.every((a) => !a);
			active.forEach((a, i) => {
				if (!a && queue.length && (mode === 'continuous' || empty)) {
					const j = queue.shift()!;
					active[i] = { id: j.id, left: j.len };
				}
			});
			active.forEach((a, i) => {
				lanes[i].push(a ? a.id : '');
				if (a && --a.left === 0) {
					done.push(step + 1);
					active[i] = null;
				}
			});
			step++;
		}
		const work = jobs.reduce((s, j) => s + j.len, 0);
		return {
			lanes,
			step,
			util: work / (step * slots),
			mean: done.reduce((a, b) => a + b, 0) / done.length
		};
	});
</script>

<Frame {title}>
	<div class="iv-ctls">
		<label>
			policy<select bind:value={mode}>
				<option value="static">static batching</option><option value="continuous">
					continuous batching
				</option>
			</select>
		</label>
		<label>batch slots {slots}<input type="range" min="1" max="6" bind:value={slots} /></label>
	</div>
	<div class="iv-scroll">
		<table class="iv-grid">
			<tbody>
				{#each run.lanes as lane, i (i)}
					<tr>
						<th>slot {i}</th>
						{#each lane as c, t (t)}<td
								style={c ? `background:var(--peri)` : 'background:var(--stone)'}
							>
								{c}
							</td>{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<div class="iv-out">
		<div><span>decode iterations</span><b>{run.step}</b></div>
		<div><span>slot utilisation</span><b>{(run.util * 100).toFixed(0)}%</b></div>
		<div><span>mean finish step</span><b>{run.mean.toFixed(1)}</b></div>
	</div>
	<p class="iv-say">
		Eight requests arrive together, with output lengths from 2 to 12 tokens. Grey cells are paid for
		and produce nothing.
	</p>
</Frame>
