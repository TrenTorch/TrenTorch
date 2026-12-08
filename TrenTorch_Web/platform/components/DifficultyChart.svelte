<script lang="ts">
	import { getDifficultyProgress } from '$data/questions';
	import { solved } from '$processes/progress-tracking/solved.svelte';
	import type { Difficulty } from '$data/questions';

	// A public profile passes the viewed person's solved set instead of this browser's.
	let { slugs }: { slugs?: ReadonlySet<string> } = $props();

	const rows = $derived(getDifficultyProgress(slugs ?? solved.slugs));

	// Site-wide naming for the three levels.
	const label: Record<Difficulty, string> = {
		Easy: 'Beginner',
		Medium: 'Intermediate',
		Hard: 'Advanced'
	};
	const tone: Record<Difficulty, string> = {
		Easy: 'var(--ok)',
		Medium: 'var(--ultra)',
		Hard: 'var(--ultra-ink)'
	};
</script>

<ul class="m-0 grid list-none gap-4 p-0">
	{#each rows as row (row.difficulty)}
		{@const percent = row.total === 0 ? 0 : (row.solved / row.total) * 100}
		<li class="grid grid-cols-[104px_minmax(0,1fr)_auto] items-center gap-x-4">
			<span class="text-[14.5px]">{label[row.difficulty]}</span>
			<span
				class="h-[5px] overflow-hidden rounded-full bg-[var(--stone)]"
				role="progressbar"
				aria-label={label[row.difficulty]}
				aria-valuenow={row.solved}
				aria-valuemin="0"
				aria-valuemax={row.total}
			>
				<i
					class="block h-full rounded-full"
					style="width: max({percent}%, {row.solved > 0 ? 4 : 3}px); background: {tone[
						row.difficulty
					]}"
				></i>
			</span>
			<span class="text-right font-mono text-[12.5px] text-[var(--ink-2)] tabular-nums">
				{row.solved} / {row.total}
			</span>
		</li>
	{/each}
</ul>
