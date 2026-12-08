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
</script>

<ul class="m-0 list-none border-t border-[var(--rule)] p-0">
	{#each rows as row (row.difficulty)}
		{@const percent = row.total === 0 ? 0 : Math.round((row.solved / row.total) * 100)}
		<li
			class="grid grid-cols-[110px_minmax(0,1fr)_56px] items-center gap-x-4 border-b border-[var(--rule)] py-2.5"
		>
			<span class="text-[14.5px]">{label[row.difficulty]}</span>
			<span
				class="h-1 overflow-hidden rounded-full bg-[var(--stone)]"
				role="progressbar"
				aria-label={label[row.difficulty]}
				aria-valuenow={row.solved}
				aria-valuemin="0"
				aria-valuemax={row.total}
			>
				<i class="block h-full bg-[var(--ultra)]" style="width: {percent}%"></i>
			</span>
			<span class="text-right font-mono text-xs text-[var(--ink-3)] tabular-nums">
				{row.solved}/{row.total}
			</span>
		</li>
	{/each}
</ul>
