<script lang="ts">
	import Frame from './Frame.svelte';
	let { title }: { title: string } = $props();
	let corpus = $state(
		'low low low low low lower lower newest newest newest newest newest newest widest widest widest'
	);
	let merges = $state(0);

	// Byte-pair merging over the words of the corpus: count adjacent pairs, merge the most frequent.
	const run = $derived.by(() => {
		let words = corpus
			.trim()
			.split(/\s+/)
			.filter(Boolean)
			.map((w) => [...w]);
		const rules: { a: string; b: string; n: number }[] = [];
		while (rules.length < merges) {
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local scratch, not state
			const counts = new Map<string, { a: string; b: string; n: number }>();
			for (const w of words)
				for (let i = 0; i + 1 < w.length; i++) {
					const key = JSON.stringify([w[i], w[i + 1]]);
					const c = counts.get(key) ?? { a: w[i], b: w[i + 1], n: 0 };
					c.n++;
					counts.set(key, c);
				}
			let best: { a: string; b: string; n: number } | undefined;
			for (const c of counts.values()) if (!best || c.n > best.n) best = c;
			if (!best || best.n < 2) break;
			const { a, b } = best;
			words = words.map((w) => {
				const out: string[] = [];
				for (let i = 0; i < w.length; i++) {
					if (w[i] === a && w[i + 1] === b) {
						out.push(a + b);
						i++;
					} else out.push(w[i]);
				}
				return out;
			});
			rules.push(best);
		}
		const unique = [...new Map(words.map((w) => [w.join('|'), w])).values()];
		return { rules, unique, tokens: words.reduce((s, w) => s + w.length, 0) };
	});
</script>

<Frame {title}>
	<div class="iv-ctls">
		<label style="flex:1">
			corpus <input type="text" bind:value={corpus} oninput={() => (merges = 0)} />
		</label>
		<button class="iv-btn" onclick={() => (merges = run.rules.length + 1)}>merge next pair</button>
		<button class="iv-btn" onclick={() => (merges = 0)}>reset</button>
	</div>
	{#each run.unique as word, i (i)}
		<div class="iv-chips">
			{#each word as t, k (k)}<span class="iv-chip" class:on={t.length > 1}>{t}</span>{/each}
		</div>
	{/each}
	<div class="iv-out">
		<div><span>merges learned</span><b>{run.rules.length}</b></div>
		<div><span>corpus length</span><b>{run.tokens} tokens</b></div>
		<div>
			<span>last rule</span>
			<b>
				{run.rules.length
					? `${run.rules.at(-1)!.a} + ${run.rules.at(-1)!.b} (${run.rules.at(-1)!.n}×)`
					: 'none'}
			</b>
		</div>
	</div>
</Frame>
