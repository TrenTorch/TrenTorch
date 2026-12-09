<script lang="ts">
	import { session } from '$processes/auth/session.svelte';
	import {
		fetchRatingHistory,
		type RatingHistoryPoint
	} from '$processes/rating/supabase-rating-store';
	import RatingChart from './RatingChart.svelte';

	let history = $state<RatingHistoryPoint[] | null>(null);
	let loading = $state(true);

	// A public profile passes the person being viewed; otherwise it is the signed-in user.
	let { userId: viewedId }: { userId?: string } = $props();
	const userId = $derived(viewedId ?? session.user?.id ?? null);

	$effect(() => {
		const id = userId;
		if (!id) return;
		loading = true;
		fetchRatingHistory(id).then((rows) => {
			if (userId !== id) return;
			history = rows;
			loading = false;
		});
	});

	// The first point is the rating before the first result, so the line starts where you started.
	const points = $derived(
		history && history.length > 0
			? [
					{ date: history[0].date, rating: history[0].ratingBefore },
					...history.map((e) => ({ date: e.date, rating: e.ratingAfter }))
				]
			: []
	);
	const current = $derived(history?.[history.length - 1]?.ratingAfter);
	const peak = $derived(history ? Math.max(...history.map((h) => h.ratingAfter)) : 0);
</script>

{#if userId}
	<div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
		<h2 class="m-0 text-2xl leading-tight font-semibold tracking-tight">Rating history</h2>
		{#if history && history.length > 0}
			<p class="m-0 flex gap-5 text-sm text-[var(--ink-2)]">
				<span>Peak <b class="font-medium text-[var(--ultra-ink)] tabular-nums">{peak}</b></span>
				<span>Current <b class="font-medium text-[var(--ink)] tabular-nums">{current}</b></span>
			</p>
		{/if}
	</div>
	<div class="mt-5">
		{#if loading}
			<p class="text-sm text-muted-foreground">Loading your rating history...</p>
		{:else if history === null}
			<p class="text-sm text-muted-foreground">Rating history is not available right now.</p>
		{:else if history.length === 0}
			<p class="text-sm text-muted-foreground">
				No rated Problem of the Day yet. Solve the daily problem and your graph starts here.
			</p>
		{:else}
			<RatingChart {points} />
		{/if}
	</div>
{/if}
