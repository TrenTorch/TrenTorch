<script lang="ts">
	import { tick } from 'svelte';
	import { House, ChartNoAxesColumn, CalendarDays, Settings } from '@lucide/svelte';
	import AccountHeader from '$components/AccountHeader.svelte';
	import PartsChart from '$components/PartsChart.svelte';
	import DifficultyChart from '$components/DifficultyChart.svelte';
	import DeleteAccountCard from '$components/DeleteAccountCard.svelte';
	import ProfileSection from '$components/ProfileSection.svelte';
	import RatingHistory from '$components/RatingHistory.svelte';
	import ContributionGraph from '$components/ContributionGraph.svelte';
	import SEO from '$components/SEO.svelte';
	import { withSiteName } from '$processes/seo/with-site-name';
	import { getProgressStats } from '$data/questions';
	import { solved } from '$processes/progress-tracking/solved.svelte';
	import { attempted } from '$processes/progress-tracking/attempted.svelte';
	import { fetchSolvedDates } from '$processes/progress-tracking/supabase-solved-store';
	import { currentStreak } from '$processes/progress-tracking/streak';
	import { session } from '$processes/auth/session.svelte';
	import { ratingStore } from '$processes/rating/rating-store.svelte';
	import { getProblemsetProgressStats } from '$processes/problemset/progress-stats';

	type View = 'overview' | 'progress' | 'activity' | 'settings';
	const views: { id: View; label: string; Icon: typeof House }[] = [
		{ id: 'overview', label: 'Overview', Icon: House },
		{ id: 'progress', label: 'Progress', Icon: ChartNoAxesColumn },
		{ id: 'activity', label: 'Activity', Icon: CalendarDays },
		{ id: 'settings', label: 'Settings', Icon: Settings }
	];
	let view = $state<View>('overview');

	const stats = $derived(getProgressStats(solved.slugs));
	const problemsetStats = $derived(getProblemsetProgressStats(solved.slugs));
	const rating = $derived(ratingStore.rating);
	const inProgress = $derived(
		[...attempted.slugs].filter((slug) => !solved.slugs.has(slug)).length
	);

	let solvedDates = $state<string[] | null>(null);
	$effect(() => {
		const id = session.user?.id;
		if (!id) {
			solvedDates = null;
			return;
		}
		fetchSolvedDates(id).then((rows) => {
			if (session.user?.id === id) solvedDates = rows;
		});
	});
	const streak = $derived(solvedDates ? currentStreak(solvedDates) : null);

	let profileEl = $state<HTMLElement>();
	async function editProfile() {
		view = 'settings';
		await tick();
		profileEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
</script>

<SEO
	title={withSiteName('Your account')}
	description="Your TrenTorch account and progress."
	path="/account"
	noindex
/>

<main id="main" class="acct">
	<aside class="acct-side" aria-label="Account sections">
		<span class="acct-label">Account</span>
		<nav>
			{#each views as v (v.id)}
				<button
					type="button"
					class="acct-nav"
					aria-current={view === v.id ? 'page' : undefined}
					onclick={() => (view = v.id)}
				>
					<v.Icon class="size-[18px]" aria-hidden="true" />
					{v.label}
				</button>
			{/each}
		</nav>
	</aside>

	<div class="acct-main">
		<p class="acct-crumb">
			<i aria-hidden="true"></i>Account <span aria-hidden="true">/</span>
			<b>{views.find((v) => v.id === view)?.label}</b>
		</p>

		{#if view === 'overview'}
			<div class="acct-top">
				<AccountHeader onedit={editProfile} />
				<dl class="acct-stats" aria-label="Progress at a glance">
					{#if session.user && rating !== null}
						<div>
							<dt>Rating</dt>
							<dd>{rating}</dd>
						</div>
					{/if}
					<div>
						<dt>Solved</dt>
						<dd>{stats.completed}<small>&nbsp;/&nbsp;{stats.total}</small></dd>
					</div>
					<div>
						<dt>In progress</dt>
						<dd>{inProgress}</dd>
					</div>
					{#if streak !== null}
						<div>
							<dt>Day streak</dt>
							<dd>{streak}</dd>
						</div>
					{/if}
				</dl>
			</div>

			{#if session.user}
				<div class="acct-grid">
					<section class="acct-panel wide" aria-label="Rating history"><RatingHistory /></section>
					<section class="acct-panel" aria-label="Activity"><ContributionGraph /></section>
				</div>
			{/if}
			<div class="acct-grid even">
				<section class="acct-panel" aria-label="Progress">
					<h2 class="acct-h">Progress</h2>
					<ul class="acct-bars">
						<li>
							<span>Curriculum</span>
							<i style="--w:{stats.total ? (stats.completed / stats.total) * 100 : 0}%"></i>
							<em>{stats.completed} / {stats.total}</em>
						</li>
						<li>
							<span>Problemset</span>
							<i
								style="--w:{problemsetStats.total
									? (problemsetStats.solved / problemsetStats.total) * 100
									: 0}%"
							></i>
							<em>{problemsetStats.solved} / {problemsetStats.total}</em>
						</li>
					</ul>
				</section>
				<section class="acct-panel" aria-label="By difficulty">
					<h2 class="acct-h">By difficulty</h2>
					<DifficultyChart />
				</section>
			</div>
		{:else if view === 'progress'}
			<h1 class="acct-title">Progress</h1>
			<div class="acct-grid even">
				<section class="acct-panel">
					<h2 class="acct-h">By level</h2>
					<DifficultyChart />
				</section>
				<section class="acct-panel">
					<h2 class="acct-h">Problemset by level</h2>
					<ul class="acct-bars">
						{#each problemsetStats.byDifficulty as p (p.difficulty)}
							<li>
								<span>
									{(
										{ Easy: 'Beginner', Medium: 'Intermediate', Hard: 'Advanced' } as Record<
											string,
											string
										>
									)[p.difficulty] ?? p.difficulty}
								</span>
								<i style="--w:{p.total ? (p.solved / p.total) * 100 : 0}%"></i>
								<em>{p.solved} / {p.total}</em>
							</li>
						{/each}
					</ul>
				</section>
			</div>
			<section class="acct-panel flat">
				<h2 class="acct-h">By part</h2>
				<PartsChart />
			</section>
		{:else if view === 'activity'}
			<h1 class="acct-title">Activity</h1>
			<section class="acct-panel flat"><ContributionGraph /></section>
			<section class="acct-panel flat"><RatingHistory /></section>
		{:else}
			<h1 class="acct-title">Settings</h1>
			<div bind:this={profileEl} class="scroll-mt-20">
				<section class="acct-panel flat">
					<h2 class="acct-h">Edit profile</h2>
					<ProfileSection />
				</section>
			</div>
			<section class="acct-panel flat">
				<h2 class="acct-h">Delete account</h2>
				<DeleteAccountCard />
			</section>
		{/if}
	</div>
</main>

<style>
	.acct {
		display: grid;
		grid-template-columns: 220px minmax(0, 1fr);
		max-width: 1240px;
		margin: 0 auto;
		padding: 0 clamp(16px, 3vw, 40px);
		min-height: calc(100vh - 60px);
	}
	.acct-side {
		border-right: 1px solid var(--rule);
		padding: 44px 24px 40px 0;
	}
	.acct-label {
		display: block;
		font: 500 11.5px/1 var(--mono);
		letter-spacing: 0.12em;
		text-transform: uppercase;
		margin-bottom: 26px;
	}
	.acct-side nav {
		display: grid;
		gap: 2px;
	}
	.acct-nav {
		all: unset;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		gap: 14px;
		cursor: pointer;
		padding: 14px 0;
		font-size: 15.5px;
		color: var(--ink-2);
		border-bottom: 1px solid transparent;
	}
	.acct-nav:hover {
		color: var(--ink);
	}
	.acct-nav[aria-current='page'] {
		color: var(--ultra-ink);
		font-weight: 500;
		border-bottom-color: var(--rule);
	}
	.acct-nav:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
	}
	.acct-main {
		padding: 44px 0 64px clamp(20px, 3vw, 44px);
		min-width: 0;
	}
	.acct-crumb {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0 0 28px;
		font: 500 11.5px/1 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.acct-crumb i {
		width: 7px;
		height: 7px;
		background: var(--ultra);
	}
	.acct-crumb b {
		color: var(--ink);
		font-weight: 500;
	}
	.acct-title {
		margin: 0 0 24px;
		font: 400 clamp(32px, 4vw, 44px) / 1.05 var(--serif);
		letter-spacing: -0.01em;
	}
	.acct-top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 28px 40px;
		padding-bottom: 32px;
		border-bottom: 1px solid var(--rule);
	}
	.acct-top > :global(*:first-child) {
		flex: 1 1 360px;
		min-width: 0;
	}
	.acct-stats {
		display: flex;
		margin: 0;
	}
	.acct-stats > div {
		padding: 0 26px;
		border-left: 1px solid var(--rule);
	}
	.acct-stats > div:first-child {
		border-left: 0;
	}
	.acct-stats > div:last-child {
		padding-right: 0;
	}
	.acct-stats dt {
		order: 2;
		margin-top: 8px;
		font: 500 11px/1 var(--mono);
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.acct-stats > div {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
	}
	.acct-stats dd {
		margin: 0;
		font: 600 34px/1 var(--sans);
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}
	.acct-stats small {
		font: 600 34px/1 var(--sans);
		color: var(--ink);
	}
	.acct-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
		gap: 0;
		border-bottom: 1px solid var(--rule);
	}
	.acct-grid.even {
		grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
		border-bottom: 0;
	}
	.acct-panel {
		padding: 28px 0 32px;
		min-width: 0;
	}
	.acct-grid > .acct-panel + .acct-panel {
		padding-left: 32px;
		border-left: 1px solid var(--rule);
	}
	.acct-panel.flat {
		border-top: 1px solid var(--rule);
		padding-right: 0;
	}
	.acct-panel :global(.border-t) {
		border-top-width: 0;
	}
	.acct-h {
		margin: 0 0 18px;
		font: 600 24px/1.1 var(--sans);
		letter-spacing: -0.02em;
		text-transform: none;
		color: var(--ink);
	}
	.acct-bars {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 22px;
	}
	.acct-bars li {
		display: grid;
		grid-template-columns: 96px minmax(0, 1fr) auto;
		align-items: center;
		gap: 14px;
		font-size: 15px;
	}
	.acct-bars i {
		position: relative;
		display: block;
		height: 4px;
		border-radius: 2px;
		background: var(--stone);
		overflow: hidden;
	}
	.acct-bars i::after {
		content: '';
		position: absolute;
		inset: 0;
		width: max(var(--w), 3px);
		background: var(--ultra);
		border-radius: 2px;
	}
	.acct-bars em {
		font: 400 12.5px/1 var(--mono);
		font-style: normal;
		color: var(--ink-3);
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 900px) {
		.acct {
			grid-template-columns: 1fr;
		}
		.acct-side {
			border-right: 0;
			border-bottom: 1px solid var(--rule);
			padding: 24px 0 0;
		}
		.acct-label {
			margin-bottom: 8px;
		}
		.acct-side nav {
			display: flex;
			gap: 20px;
			overflow-x: auto;
		}
		.acct-nav {
			padding: 12px 0;
			white-space: nowrap;
		}
		.acct-main {
			padding-left: 0;
		}
		.acct-grid,
		.acct-grid.even {
			grid-template-columns: 1fr;
		}
		.acct-grid > .acct-panel + .acct-panel {
			padding-left: 0;
			border-left: 0;
			border-top: 1px solid var(--rule);
		}
		.acct-stats {
			flex-wrap: wrap;
			row-gap: 20px;
		}
		.acct-stats > div {
			padding: 0 20px 0 0;
			border-left: 0;
		}
	}
</style>
