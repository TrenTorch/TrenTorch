<script lang="ts">
	import { getPartProgress } from '$data/questions';
	import { solved } from '$processes/progress-tracking/solved.svelte';

	// A public profile passes the viewed person's solved set instead of this browser's.
	let { slugs }: { slugs?: ReadonlySet<string> } = $props();

	const rows = $derived(getPartProgress(slugs ?? solved.slugs));
</script>

<!-- Compact list: one hairline row per Part, thin red meter, solved / total. -->
<ul class="m-0 list-none border-t border-[var(--rule)] p-0">
	{#each rows as row (row.id)}
		{@const percent = row.total === 0 ? 0 : Math.round((row.solved / row.total) * 100)}
		<li
			class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-b border-[var(--rule)] py-2.5 sm:grid-cols-[minmax(0,1fr)_160px_56px]"
		>
			<span class="truncate text-[14.5px]" title={row.title}>{row.title}</span>
			<span
				class="order-3 col-span-2 h-1 overflow-hidden rounded-full bg-[var(--stone)] sm:order-none sm:col-span-1"
				role="progressbar"
				aria-label={row.title}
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
