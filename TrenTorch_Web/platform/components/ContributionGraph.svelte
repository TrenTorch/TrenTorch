<script lang="ts">
	import { session } from '$processes/auth/session.svelte';
	import { fetchSolvedDates } from '$processes/progress-tracking/supabase-solved-store';
	import ActivityGrid from './ActivityGrid.svelte';

	let dates = $state<string[] | null>(null);
	let loading = $state(true);

	// A public profile passes the person being viewed; otherwise it is the signed-in user.
	let { userId: viewedId }: { userId?: string } = $props();
	const userId = $derived(viewedId ?? session.user?.id ?? null);

	$effect(() => {
		const id = userId;
		if (!id) return;
		loading = true;
		fetchSolvedDates(id).then((rows) => {
			if (userId !== id) return;
			dates = rows;
			loading = false;
		});
	});
</script>

{#if userId}
	<h2 class="m-0 text-2xl leading-tight font-semibold tracking-tight">Activity</h2>
	<div class="mt-5">
		{#if loading}
			<p class="text-sm text-muted-foreground">Loading your activity...</p>
		{:else if dates === null}
			<p class="text-sm text-muted-foreground">Activity is not available right now.</p>
		{:else}
			<ActivityGrid {dates} />
		{/if}
	</div>
{/if}
