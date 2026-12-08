<script lang="ts">
	import { page } from '$app/state';
	import AccountHeader from '$components/AccountHeader.svelte';
	import PartsChart from '$components/PartsChart.svelte';
	import DifficultyChart from '$components/DifficultyChart.svelte';
	import RatingHistory from '$components/RatingHistory.svelte';
	import ContributionGraph from '$components/ContributionGraph.svelte';
	import SEO from '$components/SEO.svelte';
	import { withSiteName } from '$processes/seo/with-site-name';
	import { getProgressStats } from '$data/questions';
	import { fetchPublicProfile, type ViewedProfile } from '$processes/profile/public-profile';
	import { fetchPublicSolvedQuestionIds } from '$processes/progress-tracking/supabase-solved-store';
	import { getProblemsetProgressStats } from '$processes/problemset/progress-stats';
	import { fetchPublicProblemsetSolved } from '$processes/problemset/public-progress';

	// The path segment is "@name"; the database only answers for public profiles.
	const username = $derived(page.params.username?.replace(/^@/, '').toLowerCase() ?? '');

	type State =
		| { status: 'loading' }
		| { status: 'missing' }
		| { status: 'error' }
		| {
				status: 'ready';
				viewed: ViewedProfile;
				slugs: Set<string>;
				problemsetSlugs: Set<string> | null;
		  };
	let state = $state<State>({ status: 'loading' });

	$effect(() => {
		const name = username;
		state = { status: 'loading' };
		(async () => {
			const viewed = await fetchPublicProfile(name);
			if (name !== username) return;
			if (viewed === undefined) return void (state = { status: 'error' });
			if (viewed === null) return void (state = { status: 'missing' });
			const [questionIds, problemsetSlugs] = await Promise.all([
				fetchPublicSolvedQuestionIds(viewed.id),
				fetchPublicProblemsetSolved(name)
			]);
			if (name !== username) return;
			state = {
				status: 'ready',
				viewed,
				slugs: new Set(questionIds),
				problemsetSlugs
			};
		})();
	});

	const stats = $derived(state.status === 'ready' ? getProgressStats(state.slugs) : null);
	const problemsetStats = $derived(
		state.status === 'ready' && state.problemsetSlugs
			? getProblemsetProgressStats(state.problemsetSlugs)
			: null
	);
	const title = $derived(
		state.status === 'ready'
			? `${state.viewed.profile.displayName || `@${state.viewed.profile.username}`} (@${state.viewed.profile.username})`
			: 'Profile'
	);
</script>

<SEO
	title={withSiteName(title)}
	description="A TrenTorch profile and progress."
	path={`/accounts/@${username}`}
	noindex={state.status !== 'ready'}
/>

<main id="main" class="mx-auto max-w-[880px] px-4 py-10 md:px-6 md:py-14">
	{#if state.status === 'ready' && stats}
		<p class="label mb-6">Profile</p>
		<AccountHeader viewed={state.viewed} />

		<section class="mt-10" aria-label="Progress at a glance">
			<div class="stats">
				<div class="stat"><b>{stats.completed}</b><span>of {stats.total} solved</span></div>
				{#if state.viewed.rating !== null}
					<div class="stat"><b>{state.viewed.rating}</b><span>POTD rating</span></div>
				{/if}
				{#if problemsetStats}
					<div class="stat">
						<b>{problemsetStats.solved}</b><span>of {problemsetStats.total} problemset</span>
					</div>
				{/if}
			</div>
			{#if !problemsetStats}
				<p class="mt-3 text-sm text-[var(--ink-3)]">
					Problemset progress is temporarily unavailable.
				</p>
			{/if}
			<div class="mt-8">
				<h2 class="h">By level</h2>
				<DifficultyChart slugs={state.slugs} />
			</div>
			<div class="mt-8">
				<h2 class="h">By part</h2>
				<PartsChart slugs={state.slugs} />
			</div>
		</section>

		<section class="mt-10">
			<details class="more" style="border-top: 1px solid var(--rule)">
				<summary>Activity and rating history</summary>
				<div class="body">
					<ContributionGraph userId={state.viewed.id} />
					<RatingHistory userId={state.viewed.id} />
				</div>
			</details>
		</section>
	{:else if state.status === 'loading'}
		<p class="text-sm text-[var(--ink-3)]">Loading profile...</p>
	{:else if state.status === 'missing'}
		<h1 class="font-serif text-3xl">Profile not found</h1>
		<p class="mt-2 text-sm text-[var(--ink-3)]">This profile does not exist or is private.</p>
	{:else}
		<h1 class="font-serif text-3xl">Profile unavailable</h1>
		<p class="mt-2 text-sm text-[var(--ink-3)]">Could not load this profile. Try again shortly.</p>
	{/if}
</main>

<style>
	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
		border-block: 1px solid var(--rule);
	}
	.stat {
		padding: 20px 0;
		padding-right: 16px;
	}
	.stat b {
		display: block;
		font: 400 38px/1 var(--serif);
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}
	.stat span {
		display: block;
		margin-top: 8px;
		font: 500 11.5px/1.3 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.h {
		margin: 0 0 12px;
		font: 500 11.5px/1.3 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.more {
		border-bottom: 1px solid var(--rule);
	}
	.more > summary {
		cursor: pointer;
		padding: 16px 0;
		font-size: 15px;
		font-weight: 500;
		list-style: none;
	}
	.more > summary::-webkit-details-marker {
		display: none;
	}
	.more > summary::after {
		content: '+';
		float: right;
		font-family: var(--mono);
		color: var(--ink-3);
	}
	.more[open] > summary::after {
		content: '\2212';
	}
	.more > summary:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
	}
	.more > .body {
		padding-bottom: 24px;
	}
</style>
