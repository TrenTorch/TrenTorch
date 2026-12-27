<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { browser } from '$app/env';
	import SEO from '$components/SEO.svelte';
	import { aiSystemsParts } from '$data/domains';
	import {
		AI_SYSTEMS_META,
		SUBJECT_BY_PART_ID,
		type CurriculumTier
	} from '../../../lib/curriculum';
	import { buildTrackSwitcher, countPart } from '../../../lib/curriculum-builders';
	import { lib } from '../../../lib/illustrations';
	import { solved } from '$processes/progress-tracking/solved.svelte';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { buildCourseJsonLd } from '$processes/seo/build-course-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import { gateBehindSignIn } from '$processes/auth/gate-behind-sign-in';

	const ARROW_SVG =
		'<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

	const TIERS: CurriculumTier[] = ['Foundations', 'Core', 'Frontier', 'Systems'];

	const subjects = AI_SYSTEMS_META.flatMap((meta, idx) => {
		const part = aiSystemsParts.find((p) => p.id === meta.partId);
		if (!part) return [];
		const counts = countPart(part);
		const ids = part.tracks.flatMap((t) => t.questions.map((q) => q.slug));
		const chapters = (part.sections ?? []).map((s) => s.name);
		return [
			{
				num: String(idx + 1).padStart(2, '0'),
				slug: meta.slug,
				tier: meta.tier,
				short: meta.short,
				title: part.title,
				href: resolve('/modules/aisys/[subject]', { subject: meta.slug }),
				chapters,
				chapterCount: counts.chapters,
				problemCount: counts.problems,
				ids
			}
		];
	});

	const totalChapters = subjects.reduce((s, x) => s + x.chapterCount, 0);
	const totalProblems = subjects.reduce((s, x) => s + x.problemCount, 0);
	const totalSolved = $derived(
		subjects.reduce((sum, s) => sum + s.ids.filter((id) => solved.isSolved(id)).length, 0)
	);

	const aiStackSvg = $derived.by(() => {
		const tierArgs = TIERS.map((t) => [
			t,
			`t-${t.toLowerCase()}`,
			subjects.filter((s) => s.tier === t).map((s) => s.short)
		]);
		return lib['ai-stack']?.({ tiers: tierArgs }) ?? '';
	});

	const switcher = buildTrackSwitcher('aisys');
	let switcherOpen = $state(false);
	let switcherEl: HTMLElement | undefined = $state();
	let searchInput = $state('');
	let activeTier = $state<CurriculumTier | ''>('');
	let searchEl: HTMLInputElement | undefined = $state();
	let figEl: HTMLElement | undefined = $state();

	const normalizedQuery = $derived(searchInput.trim().toLowerCase());

	const visibleTiers = $derived(
		TIERS.map((tier) => {
			const items = subjects.filter((s) => {
				if (s.tier !== tier) return false;
				if (activeTier && activeTier !== tier) return false;
				if (!normalizedQuery) return true;
				const hay = `${s.title} ${s.chapters.join(' ')}`.toLowerCase();
				return hay.includes(normalizedQuery);
			});
			return { tier, id: `t-${tier.toLowerCase()}`, items };
		})
	);

	const anyVisible = $derived(visibleTiers.some((t) => t.items.length > 0));

	onMount(() => {
		if (browser) {
			const linkedPart = page.url.searchParams.get('part');
			const linkedTopic = page.url.searchParams.get('topic');
			if (linkedPart === 'part-inference') {
				void goto(resolve('/modules/inference'), { replaceState: true });
			} else if (linkedPart) {
				const meta = SUBJECT_BY_PART_ID.get(linkedPart);
				if (meta) {
					const target = resolve('/modules/aisys/[subject]', { subject: meta.slug });
					const url = linkedTopic ? `${target}?topic=${encodeURIComponent(linkedTopic)}` : target;
					// eslint-disable-next-line svelte/no-navigation-without-resolve -- already resolved above
					void goto(url, { replaceState: true });
				}
			}
		}

		const onDocClick = (e: MouseEvent) => {
			if (switcherOpen && switcherEl && !switcherEl.contains(e.target as Node)) {
				switcherOpen = false;
			}
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') switcherOpen = false;
			else if (
				e.key === '/' &&
				document.activeElement &&
				!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
			) {
				e.preventDefault();
				searchEl?.focus();
			}
		};
		document.addEventListener('click', onDocClick);
		document.addEventListener('keydown', onKey);

		const still =
			typeof window.matchMedia === 'function' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const svgEl = figEl?.querySelector('svg') as SVGSVGElement | null | undefined;
		let cleanupFig = () => {};
		if (svgEl && typeof svgEl.pauseAnimations === 'function') {
			if (still) {
				svgEl.setCurrentTime(2.2);
				svgEl.pauseAnimations();
			} else {
				const pause = () => svgEl.pauseAnimations();
				const unpause = () => svgEl.unpauseAnimations();
				figEl?.addEventListener('pointerenter', pause);
				figEl?.addEventListener('pointerleave', unpause);
				cleanupFig = () => {
					figEl?.removeEventListener('pointerenter', pause);
					figEl?.removeEventListener('pointerleave', unpause);
				};
			}
		}

		return () => {
			document.removeEventListener('click', onDocClick);
			document.removeEventListener('keydown', onKey);
			cleanupFig();
		};
	});
</script>

<SEO
	title={withSiteName('ML curriculum')}
	description="{subjects.length} subjects, {totalChapters} chapters and {totalProblems.toLocaleString(
		'en-US'
	)} problems: Python, maths, classical ML, deep learning, NLP, RL, vision, agents, distributed systems and production ML."
	path="/modules/aisys"
	cover="ml"
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Curriculum', path: '/modules' },
			{ name: 'ML', path: '/modules/aisys' }
		]),
		buildCourseJsonLd(
			'ML',
			'Python to production ML, one subsystem at a time. Every chapter ends in code you write and run.',
			'/modules/aisys'
		)
	]}
/>

<main id="main" class="reader cur cur-track">
	<aside class="side mini cur-side" aria-label="ML subjects">
		<span class="label"><span class="sq" aria-hidden="true"></span>Curriculum</span>
		<div class="navdd" class:open={switcherOpen} bind:this={switcherEl}>
			<button
				type="button"
				class="dd-btn"
				aria-expanded={switcherOpen}
				aria-controls="subjList"
				onclick={() => (switcherOpen = !switcherOpen)}
			>
				<span class="k">{switcher.code}</span>
				<span class="t">{switcher.label}</span>
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<path
						d="M4 6l4 4 4-4"
						fill="none"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
			</button>
			<div class="dd-panel" id="subjList" hidden={!switcherOpen}>
				<div class="dd-head">
					<b>{switcher.headTitle}</b>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- already resolved -->
					<a href={switcher.allHref}>All tracks</a>
				</div>
				{#each switcher.groups as group, gi (gi)}
					<ol class="dd-list">
						{#each group.items as item (item.href)}
							<li>
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- already resolved -->
								<a
									class="dd-row"
									href={item.href}
									aria-current={item.current ? 'page' : undefined}
									onclick={gateBehindSignIn}
								>
									<i>{item.code}</i>
									<span>{item.label}</span>
								</a>
							</li>
						{/each}
					</ol>
				{/each}
			</div>
		</div>

		<nav class="cur-subs" aria-label="Subjects">
			{#each TIERS as tier (tier)}
				<p class="dd-sub">{tier}</p>
				<ol class="cur-nav">
					{#each subjects.filter((s) => s.tier === tier) as subj (subj.slug)}
						<li>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
							<a href={subj.href} onclick={gateBehindSignIn}>
								<i>{subj.num}</i>
								<span>{subj.title}</span>
								<small>{subj.problemCount}</small>
							</a>
						</li>
					{/each}
				</ol>
			{/each}
		</nav>
	</aside>

	<article>
		<header class="cur-head">
			<span class="label">Track · Curriculum</span>
			<h1>ML</h1>
			<dl class="cur-stats">
				<div>
					<dt>Subjects</dt>
					<dd>{subjects.length}</dd>
				</div>
				<div>
					<dt>Chapters</dt>
					<dd>{totalChapters}</dd>
				</div>
				<div>
					<dt>Problems</dt>
					<dd>{totalProblems.toLocaleString('en-US')}</dd>
				</div>
				<div>
					<dt>Solved</dt>
					<dd>{totalSolved.toLocaleString('en-US')}</dd>
				</div>
			</dl>
			<figure class="cur-fig live" bind:this={figEl}>
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
				{@html aiStackSvg}
			</figure>
		</header>

		<div class="pl-bar cur-bar">
			<label class="srch">
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5" />
					<path
						d="M10.5 10.5L14 14"
						stroke="currentColor"
						stroke-width="1.5"
						stroke-linecap="round"
					/>
				</svg>
				<span class="sr-only">Search subjects</span>
				<input
					bind:this={searchEl}
					bind:value={searchInput}
					id="cq"
					type="search"
					placeholder="Search subjects and chapters"
					autocomplete="off"
					spellcheck="false"
				/>
				<kbd>/</kbd>
			</label>
			<div class="seg" role="group" aria-label="Tier">
				<button type="button" aria-pressed={activeTier === ''} onclick={() => (activeTier = '')}>
					All
				</button>
				{#each TIERS as tier (tier)}
					<button
						type="button"
						aria-pressed={activeTier === tier}
						onclick={() => (activeTier = tier)}
					>
						{tier}
					</button>
				{/each}
			</div>
		</div>

		{#if !anyVisible}
			<p class="cur-empty">
				No subject matches.
				<button
					type="button"
					class="btn-txt"
					onclick={() => {
						searchInput = '';
						activeTier = '';
					}}
				>
					Clear
				</button>
			</p>
		{/if}

		{#each visibleTiers as group (group.id)}
			{#if group.items.length > 0}
				<section class="tier" id={group.id} aria-labelledby="th-{group.id}">
					<h2 id="th-{group.id}">{group.tier}</h2>
					<ol class="sjs">
						{#each group.items as subj (subj.slug)}
							{@const done = subj.ids.filter((id) => solved.isSolved(id)).length}
							{@const pct = subj.ids.length ? (done / subj.ids.length) * 100 : 0}
							<li>
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
								<a class="sj" href={subj.href} onclick={gateBehindSignIn}>
									<i>{subj.num}</i>
									<span class="sj-t">
										<b>{subj.title}</b>
										<ol>
											{#each subj.chapters as ch (ch)}
												<li>{ch}</li>
											{/each}
										</ol>
									</span>
									<span class="sj-n">
										<b>{subj.chapterCount}</b> chapters<br />
										<b>{subj.problemCount}</b> problems
										<span class="sj-p"><i style="width:{pct}%"></i></span>
									</span>
									<span class="go" aria-hidden="true">
										<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
										{@html ARROW_SVG}
									</span>
								</a>
							</li>
						{/each}
					</ol>
				</section>
			{/if}
		{/each}
	</article>
</main>
