<script lang="ts">
	import { tick } from 'svelte';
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
	import { session } from '$processes/auth/session.svelte';
	import { ratingStore } from '$processes/rating/rating-store.svelte';
	import { getProblemsetProgressStats } from '$processes/problemset/progress-stats';

	const stats = $derived(getProgressStats(solved.slugs));
	const problemsetStats = $derived(getProblemsetProgressStats(solved.slugs));
	const rating = $derived(ratingStore.rating);

	let profileOpen = $state(false);
	let profileEl = $state<HTMLElement>();
	async function editProfile() {
		profileOpen = true;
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

<main id="main" class="mx-auto max-w-[880px] px-4 py-10 md:px-6 md:py-14">
	<header class="mb-8">
		<p class="label">Your account</p>
		<h1 class="mt-2 font-serif text-4xl tracking-tight md:text-5xl">Progress, in one place.</h1>
	</header>

	<AccountHeader onedit={editProfile} />

	<section class="mt-10" aria-label="Progress at a glance">
		<div class="stats">
			<div class="stat"><b>{stats.completed}</b><span>of {stats.total} solved</span></div>
			{#if session.user && rating !== null}
				<div class="stat"><b>{rating}</b><span>POTD rating</span></div>
			{/if}
			<div class="stat">
				<b>{problemsetStats.solved}</b><span>of {problemsetStats.total} problemset</span>
			</div>
		</div>

		<div class="mt-8">
			<h2 class="h">By level</h2>
			<DifficultyChart />
		</div>
		<div class="mt-8">
			<h2 class="h">By part</h2>
			<PartsChart />
		</div>
		<details class="more mt-8">
			<summary>Problemset by level</summary>
			<div class="body">
				<ul class="m-0 list-none border-t border-[var(--rule)] p-0">
					{#each problemsetStats.byDifficulty as p (p.difficulty)}
						{@const pct = p.total ? (p.solved / p.total) * 100 : 0}
						<li
							class="grid grid-cols-[110px_minmax(0,1fr)_56px] items-center gap-x-4 border-b border-[var(--rule)] py-2.5"
						>
							<span class="text-[14.5px]">
								{(
									{ Easy: 'Beginner', Medium: 'Intermediate', Hard: 'Advanced' } as Record<
										string,
										string
									>
								)[p.difficulty] ?? p.difficulty}
							</span>
							<span class="h-1 overflow-hidden rounded-full bg-[var(--stone)]">
								<i class="block h-full bg-[var(--ultra)]" style="width: {pct}%"></i>
							</span>
							<span class="text-right font-mono text-xs text-[var(--ink-3)] tabular-nums">
								{p.solved}/{p.total}
							</span>
						</li>
					{/each}
				</ul>
			</div>
		</details>
	</section>

	<section class="mt-10">
		<details class="more" style="border-top: 1px solid var(--rule)">
			<summary>Activity and rating history</summary>
			<div class="body">
				<ContributionGraph />
				<RatingHistory />
			</div>
		</details>
		<div bind:this={profileEl} class="scroll-mt-20">
			<details class="more" bind:open={profileOpen}>
				<summary>Edit profile</summary>
				<div class="body"><ProfileSection /></div>
			</details>
		</div>
		<details class="more">
			<summary>Account settings</summary>
			<div class="body"><DeleteAccountCard /></div>
		</details>
	</section>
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
