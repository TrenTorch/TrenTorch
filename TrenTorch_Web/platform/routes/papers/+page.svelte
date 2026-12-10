<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { resolve } from '$app/paths';
	import Fuse from 'fuse.js';
	import SEO from '$components/SEO.svelte';
	import { recent } from '$processes/progress-tracking/recent.svelte';
	import { solved } from '$processes/progress-tracking/solved.svelte';
	import { attempted } from '$processes/progress-tracking/attempted.svelte';
	import { buildTrackSwitcher } from '../../lib/curriculum-builders';
	import { lib } from '../../lib/illustrations';
	import { topicFigure } from '../../lib/illustrations/papers/figures';
	import { pfLive } from '../../lib/illustrations/papers/live';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { buildCourseJsonLd } from '$processes/seo/build-course-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import { gateBehindSignIn } from '$processes/auth/gate-behind-sign-in';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const topics = $derived(data.topics);
	const pad = (n: number) => String(n).padStart(2, '0');
	const kindLabel = { foundational: 'Foundational', breakthrough: 'Breakthrough' } as const;
	const switcher = buildTrackSwitcher('papers');

	const allPapers = $derived(
		topics.flatMap((topic, ti) =>
			topic.papers.map((paper) => ({
				...paper,
				topicSlug: topic.slug,
				topicTitle: topic.title,
				chapterId: `ch-${ti + 1}`
			}))
		)
	);
	const exerciseCount = $derived(allPapers.reduce((n, p) => n + p.exerciseSlugs.length, 0));
	type Row = (typeof allPapers)[number];

	// The paper they last read, else the first one.
	const paperGreen = $derived.by(() => {
		const last = allPapers.find((paper) => paper.slug === recent.get('paper'));
		const paper = last ?? allPapers[0];
		return paper
			? {
					label: last ? 'last paper' : 'first paper',
					href: resolve('/papers/[slug]', { slug: paper.slug })
				}
			: null;
	});

	// A paper is done when every one of its exercises is solved (client side, from local progress).
	const status = (paper: Row): 'solved' | 'attempted' | 'todo' => {
		if (paper.exerciseSlugs.length > 0 && paper.exerciseSlugs.every((s) => solved.isSolved(s)))
			return 'solved';
		if (paper.exerciseSlugs.some((s) => solved.isSolved(s) || attempted.slugs.has(s)))
			return 'attempted';
		return 'todo';
	};

	/* ---- chapters: one per topic, its papers split into Foundational / Breakthrough ---- */
	const chapters = $derived(
		topics.map((topic, ti) => {
			const id = `ch-${ti + 1}`;
			const subs = (['foundational', 'breakthrough'] as const)
				.map((kind) => ({
					id: `${id}-${kind}`,
					kind,
					title: kindLabel[kind],
					rows: allPapers.filter((p) => p.topicSlug === topic.slug && p.kind === kind)
				}))
				.filter((s) => s.rows.length > 0);
			return {
				id,
				num: pad(ti + 1),
				topic,
				subs,
				figure: topicFigure(topic.slug)
			};
		})
	);

	/* ---- search + filters + latest ---- */
	const LATEST_CUTOFF_YEAR = 2023;
	let latestOnly = $state(false);
	let query = $state('');
	let statusFilter = $state<'' | 'todo' | 'attempted' | 'solved'>('');
	let levelFilter = $state('');
	let kindFilter = $state('');
	const q = $derived(query.trim());
	const filterCount = $derived(
		(statusFilter ? 1 : 0) + (levelFilter ? 1 : 0) + (kindFilter ? 1 : 0)
	);
	const isFiltering = $derived(q !== '' || filterCount > 0);

	const latestPapers = $derived(
		[...allPapers]
			.reverse()
			.filter((p) => p.year >= LATEST_CUTOFF_YEAR)
			.sort((a, b) => b.year - a.year)
	);
	const maxPaperYear = $derived(latestPapers[0]?.year ?? LATEST_CUTOFF_YEAR);

	const searchIndex = $derived(
		new Fuse(
			allPapers.map((p) => ({ ...p, yearText: String(p.year) })),
			{
				keys: [
					{ name: 'title', weight: 2 },
					{ name: 'authors', weight: 1.2 },
					{ name: 'topicTitle', weight: 1 },
					{ name: 'yearText', weight: 0.8 }
				],
				threshold: 0.35,
				ignoreLocation: true
			}
		)
	);
	const matching = $derived(q ? new Set(searchIndex.search(q).map((r) => r.item.slug)) : null);
	const shown = $derived(
		new Set(
			allPapers
				.filter((p) => {
					if (matching && !matching.has(p.slug)) return false;
					if (kindFilter && p.kind !== kindFilter) return false;
					if (levelFilter && p.level !== levelFilter) return false;
					if (statusFilter && status(p) !== statusFilter) return false;
					return true;
				})
				.map((p) => p.slug)
		)
	);
	const countIn = (ch: (typeof chapters)[number]) =>
		ch.subs.reduce((n, s) => n + s.rows.filter((r) => shown.has(r.slug)).length, 0);
	const doneIn = (ch: (typeof chapters)[number]) =>
		ch.subs.reduce((n, s) => n + s.rows.filter((r) => status(r) === 'solved').length, 0);
	const noun = (n: number) => `${n} ${n === 1 ? 'paper' : 'papers'}`;

	const latestShown = $derived(latestPapers.filter((p) => shown.has(p.slug)));

	function reset() {
		latestOnly = false;
		query = '';
		statusFilter = '';
		levelFilter = '';
		kindFilter = '';
	}

	function toggleLatest(force?: boolean) {
		latestOnly = force !== undefined ? force : !latestOnly;
		filterOpen = false;
		switcherOpen = false;
		if (latestOnly && typeof window !== 'undefined') {
			requestAnimationFrame(() => {
				document
					.getElementById('ch-latest')
					?.scrollIntoView({ behavior: 'smooth', block: 'start' });
			});
		}
	}

	/* ---- dropdowns, scroll spy ---- */
	let switcherOpen = $state(false);
	let filterOpen = $state(false);
	let switcherEl: HTMLElement | undefined = $state();
	let filterEl: HTMLElement | undefined = $state();
	let searchEl: HTMLInputElement | undefined = $state();
	let activeCh = $state('ch-1');
	let activeSub = $state('');
	const activeChapter = $derived(chapters.find((c) => c.id === activeCh) ?? chapters[0]);

	async function toggleSwitcher() {
		switcherOpen = !switcherOpen;
		filterOpen = false;
		if (switcherOpen) {
			await tick();
			switcherEl?.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
		}
	}

	onMount(() => {
		const onClick = (e: MouseEvent) => {
			const t = e.target as Node | null;
			if (switcherOpen && switcherEl && t && !switcherEl.contains(t)) switcherOpen = false;
			if (filterOpen && filterEl && t && !filterEl.contains(t)) filterOpen = false;
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				switcherOpen = false;
				filterOpen = false;
			} else if (
				e.key === '/' &&
				!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '')
			) {
				e.preventDefault();
				searchEl?.focus();
			}
		};
		document.addEventListener('click', onClick);
		document.addEventListener('keydown', onKey);

		const spy = (selector: string, set: (id: string) => void) => {
			const els = [...document.querySelectorAll<HTMLElement>(selector)];
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local to the observer, not reactive state
			const seen = new Set<HTMLElement>();
			const io = new IntersectionObserver(
				(entries) => {
					for (const en of entries) {
						if (en.isIntersecting) seen.add(en.target as HTMLElement);
						else seen.delete(en.target as HTMLElement);
					}
					const top = els.find((el) => seen.has(el));
					if (top) set(top.id);
				},
				{ rootMargin: '-80px 0px -65% 0px' }
			);
			els.forEach((el) => io.observe(el));
			return io;
		};
		const a = spy('.pp-sec', (id) => (activeCh = id));
		const b = spy('.pp-sub', (id) => (activeSub = id));
		return () => {
			document.removeEventListener('click', onClick);
			document.removeEventListener('keydown', onKey);
			a.disconnect();
			b.disconnect();
		};
	});

	const heroSvg = $derived(lib['papers-iso']?.({ n: allPapers.length }) ?? '');
	const description = $derived(
		`Research Papers: ${topics.length} chapters and ${allPapers.length} papers. ${topics
			.slice(0, 6)
			.map((t) => t.title)
			.join(', ')}.`
	);
	const ARROW =
		'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
</script>

<SEO
	title={withSiteName('Research Papers · Curriculum')}
	{description}
	path="/papers"
	cover="papers"
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Curriculum', path: '/modules' },
			{ name: 'Research Papers', path: '/papers' }
		]),
		buildCourseJsonLd('Research Papers', description, '/papers')
	]}
/>

<main id="main" class="reader cur pp-reader">
	<aside class="side mini cur-side" aria-label="Track and chapters">
		<span class="label"><span class="sq" aria-hidden="true"></span>Research Papers</span>
		<div class="navdd" class:open={switcherOpen} bind:this={switcherEl}>
			<button
				type="button"
				class="dd-btn"
				aria-expanded={switcherOpen}
				aria-controls="subjList"
				onclick={toggleSwitcher}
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
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by the builder -->
					<a href={switcher.allHref}>All tracks</a>
				</div>
				{#each switcher.groups as group, gi (gi)}
					<ol class="dd-list">
						{#each group.items as item (item.href)}
							<li>
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by the builder -->
								<a
									class="dd-row"
									href={item.href}
									aria-current={item.current ? 'page' : undefined}
									onclick={gateBehindSignIn}
								>
									<i>{item.code}</i><span>{item.label}</span>
								</a>
							</li>
						{/each}
					</ol>
				{/each}
			</div>
		</div>

		<nav class="cur-chs" aria-label="Chapters">
			<ol class="cur-nav">
				<li>
					<button
						type="button"
						class="pp-nav-btn"
						class:on={latestOnly}
						aria-pressed={latestOnly}
						onclick={() => toggleLatest()}
					>
						<i>00</i>
						<span>Latest</span>
						<small>{latestPapers.length}</small>
					</button>
				</li>
				{#each chapters as ch (ch.id)}
					{@const total = ch.topic.papers.length}
					{@const done = doneIn(ch)}
					<li hidden={isFiltering && countIn(ch) === 0}>
						<a
							href="#{ch.id}"
							class:on={!latestOnly && activeCh === ch.id}
							onclick={() => (latestOnly = false)}
						>
							<i>{ch.num}</i>
							<span>{ch.topic.title}</span>
							<small>{done > 0 ? `${done}/${total}` : total}</small>
						</a>
					</li>
				{/each}
			</ol>
		</nav>
	</aside>

	<article>
		<header class="cur-head">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<span class="label">Track · Papers</span>
				<div class="flex flex-wrap items-center gap-2">
					<button
						type="button"
						class="btn btn-sm {latestOnly ? 'btn-ink' : 'btn-line'} pp-latest-pill"
						aria-pressed={latestOnly}
						onclick={() => toggleLatest()}
					>
						<span class="pp-dot" aria-hidden="true"></span>
						Latest · {latestPapers.length}
					</button>
					{#if paperGreen}
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
						<a class="btn btn-line btn-sm" href={paperGreen.href} onclick={gateBehindSignIn}>
							Continue {paperGreen.label} →
						</a>
					{/if}
				</div>
			</div>
			<h1>Research Papers</h1>
			<dl class="cur-stats">
				<div>
					<dt>Chapters</dt>
					<dd>{topics.length}</dd>
				</div>
				<div>
					<dt>Papers</dt>
					<dd>{allPapers.length}</dd>
				</div>
				<div>
					<dt>Implementations</dt>
					<dd>{exerciseCount}</dd>
				</div>
			</dl>
			<figure class="cur-fig live" aria-hidden="true">
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
				{@html heroSvg}
			</figure>
		</header>

		<div class="pl-bar cur-bar">
			<label class="srch">
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5" /><path
						d="M10.5 10.5L14 14"
						stroke="currentColor"
						stroke-width="1.5"
						stroke-linecap="round"
					/>
				</svg>
				<span class="sr-only">Search papers</span>
				<input
					bind:this={searchEl}
					bind:value={query}
					id="cq"
					type="search"
					placeholder="Search papers, authors or chapters"
					autocomplete="off"
					spellcheck="false"
				/>
				<kbd>/</kbd>
			</label>
			<button
				type="button"
				class="dd-btn fbtn pp-latest-btn"
				aria-pressed={latestOnly}
				onclick={() => toggleLatest()}
			>
				<span class="pp-dot" aria-hidden="true"></span>
				Latest
				<span class="fcount">{latestPapers.length}</span>
			</button>
			<div class="navdd fdd" class:open={filterOpen} bind:this={filterEl}>
				<button
					type="button"
					class="dd-btn fbtn"
					aria-expanded={filterOpen}
					aria-controls="cfPanel"
					onclick={() => {
						filterOpen = !filterOpen;
						switcherOpen = false;
					}}
				>
					<svg viewBox="0 0 16 16" aria-hidden="true">
						<path
							d="M2 4h12M4.5 8h7M7 12h2"
							stroke="currentColor"
							stroke-width="1.5"
							stroke-linecap="round"
						/>
					</svg>
					Filters
					{#if filterCount > 0}<span class="fcount">{filterCount}</span>{/if}
				</button>
				<div class="dd-panel fpanel" id="cfPanel" hidden={!filterOpen}>
					<div class="fsec">
						<span class="flab">Status</span>
						<div class="fchips">
							{#each [{ v: '', l: 'Any' }, { v: 'todo', l: 'Not started' }, { v: 'attempted', l: 'Attempted' }, { v: 'solved', l: 'Solved' }] as st (st.l)}
								<button
									type="button"
									class="fchip"
									aria-pressed={statusFilter === st.v}
									onclick={() => (statusFilter = st.v as typeof statusFilter)}
								>
									{st.l}
								</button>
							{/each}
						</div>
					</div>
					<div class="fsec">
						<span class="flab">Level</span>
						<div class="fchips">
							{#each ['', 'Beginner', 'Intermediate', 'Advanced'] as lv (lv)}
								<button
									type="button"
									class="fchip"
									aria-pressed={levelFilter === lv}
									onclick={() => (levelFilter = lv)}
								>
									{lv || 'Any'}
								</button>
							{/each}
						</div>
					</div>
					<div class="fsec">
						<span class="flab">Kind</span>
						<div class="fchips">
							{#each [{ v: '', l: 'Any' }, { v: 'foundational', l: 'Foundational' }, { v: 'breakthrough', l: 'Breakthrough' }] as k (k.l)}
								<button
									type="button"
									class="fchip"
									aria-pressed={kindFilter === k.v}
									onclick={() => (kindFilter = k.v)}
								>
									{k.l}
								</button>
							{/each}
						</div>
					</div>
					<div class="ffoot">
						<button type="button" class="btn-txt" onclick={reset}>Reset</button>
						<button type="button" class="btn btn-ink btn-sm" onclick={() => (filterOpen = false)}>
							Show {noun(shown.size)}
						</button>
					</div>
				</div>
			</div>
		</div>

		{#if (isFiltering && shown.size === 0) || (latestOnly && latestShown.length === 0)}
			<p class="cur-empty">
				Nothing on this page matches.
				<button type="button" class="btn-txt" onclick={reset}>Clear filters</button>
			</p>
		{/if}

		{#if latestOnly && latestShown.length > 0}
			<section class="cur-sec pp-sec pp-latest-sec" id="ch-latest" aria-labelledby="ch-latest-h">
				<header>
					<span class="num">00</span>
					<h2 id="ch-latest-h">Latest Frontier Papers</h2>
					<span class="cnt">{noun(latestShown.length)}</span>
				</header>
				<div class="pp-latest-meta">
					<p class="cur-d">
						Recent frontier papers from {LATEST_CUTOFF_YEAR}–{maxPaperYear}, sorted newest first —
						including Mixture-of-Transformers, Looped Language Models (Ouro), Mamba,
						FlashAttention-2, PagedAttention, and DPO.
					</p>
					<button type="button" class="btn-txt pp-all-btn" onclick={() => (latestOnly = false)}>
						View all chapters →
					</button>
				</div>
				<ul class="cur-rows">
					{#each latestShown as paper (paper.slug)}
						{@const st = status(paper)}
						<li>
							<a
								class="cur-row"
								href={resolve('/papers/[slug]', { slug: paper.slug })}
								onclick={gateBehindSignIn}
							>
								<span
									class="st"
									class:st-solved={st === 'solved'}
									class:st-attempted={st === 'attempted'}
									title={st === 'solved'
										? 'Solved'
										: st === 'attempted'
											? 'Attempted'
											: 'Not started'}
								></span>
								<span class="t">
									<span class="pp-row-top">
										<span>{paper.title}</span>
										{#if paper.year === maxPaperYear}
											<span class="pp-new">NEW</span>
										{/if}
									</span>
									<small class="pp-by">
										{paper.topicTitle} · {paper.authors} · {paper.level}{paper.readMinutes
											? ` · ${paper.readMinutes} min`
											: ''}
									</small>
								</span>
								<span class="yr">{paper.year}</span>
								<span class="go" aria-hidden="true">
									<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
									{@html ARROW}
								</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#each chapters as ch (ch.id)}
			{@const n = countIn(ch)}
			<section
				class="cur-sec pp-sec"
				id={ch.id}
				aria-labelledby="{ch.id}-h"
				hidden={latestOnly || (isFiltering && n === 0)}
			>
				<header>
					<span class="num">{ch.num}</span>
					<h2 id="{ch.id}-h">{ch.topic.title}</h2>
					<span class="cnt">{noun(isFiltering ? n : ch.topic.papers.length)}</span>
				</header>
				{#if ch.topic.description}<p class="cur-d">{ch.topic.description}</p>{/if}
				<figure class="pp-fig" {@attach pfLive}>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
					{@html ch.figure}
				</figure>

				{#each ch.subs as sub, si (sub.id)}
					{@const subShown = sub.rows.filter((r) => shown.has(r.slug)).length}
					<div class="cur-sub pp-sub" id={sub.id} hidden={isFiltering && subShown === 0}>
						<h3><i>{ch.num}.{si + 1}</i><span>{sub.title}</span></h3>
						<ul class="cur-rows">
							{#each sub.rows as paper (paper.slug)}
								{@const st = status(paper)}
								<li hidden={!shown.has(paper.slug)}>
									<a
										class="cur-row"
										href={resolve('/papers/[slug]', { slug: paper.slug })}
										onclick={gateBehindSignIn}
									>
										<span
											class="st"
											class:st-solved={st === 'solved'}
											class:st-attempted={st === 'attempted'}
											title={st === 'solved'
												? 'Solved'
												: st === 'attempted'
													? 'Attempted'
													: 'Not started'}
										></span>
										<span class="t">
											{paper.title}<small class="pp-by">
												{paper.authors} · {paper.level}{paper.readMinutes
													? ` · ${paper.readMinutes} min`
													: ''}
											</small>
										</span>
										<span class="yr">{paper.year}</span>
										<span class="go" aria-hidden="true">
											<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
											{@html ARROW}
										</span>
									</a>
								</li>
							{/each}
						</ul>
					</div>
				{/each}
			</section>
		{/each}
	</article>

	<aside class="rail cur-rail">
		<nav class="toc" aria-label="In this chapter">
			<h4 class="label">{latestOnly ? 'Sorted newest first' : 'In this chapter'}</h4>
			{#if latestOnly}
				<ol>
					<li>
						<button type="button" class="pp-rail-btn on" onclick={() => toggleLatest(true)}>
							Newest · {maxPaperYear}
						</button>
					</li>
					<li>
						<button type="button" class="pp-rail-btn" onclick={() => (latestOnly = false)}>
							All {chapters.length} chapters
						</button>
					</li>
				</ol>
			{:else if activeChapter}
				<ol>
					{#each activeChapter.subs as sub (sub.id)}
						<li><a href="#{sub.id}" class:on={activeSub === sub.id}>{sub.title}</a></li>
					{/each}
				</ol>
			{/if}
		</nav>
	</aside>
</main>

<style>
	/* Own grid: rails have real minimum widths and the centre column gives way first, so
	   nothing sits under the window edge at 1280, 1440 or 1920. Rails fold away under 1100px. */
	.pp-reader {
		grid-template-columns:
			minmax(200px, 240px)
			minmax(0, 780px)
			minmax(176px, 244px);
		justify-content: center;
		gap: clamp(28px, 3.2vw, 56px);
		padding-inline: clamp(20px, 3vw, 48px);
	}
	.pp-reader > :global(.rail) {
		display: flex;
	}
	.pp-reader > :global(article) {
		width: 100%;
		min-width: 0;
		max-width: none;
		margin-inline: 0;
	}
	@media (max-width: 1100px) {
		.pp-reader {
			grid-template-columns: minmax(200px, 230px) minmax(0, 1fr);
			gap: 36px;
		}
		.pp-reader :global(.rail) {
			display: none;
		}
	}
	@media (max-width: 900px) {
		.pp-reader {
			grid-template-columns: minmax(0, 1fr);
			gap: 20px;
		}
	}
	.pp-fig {
		margin: 20px 0 4px;
		border: 1px solid var(--rule);
		border-radius: 12px;
		background: var(--paper);
		overflow: hidden;
	}
	.pp-fig :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
	.pp-by {
		display: block;
		margin-top: 2px;
		font: 400 11.5px/1.4 var(--mono);
		color: var(--ink-3);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pp-sec[hidden],
	.pp-sub[hidden] {
		display: none;
	}
	.cur-rail :global(.toc a.on) {
		color: var(--ink);
	}
	.pp-dot {
		width: 7px;
		height: 7px;
		border-radius: 999px;
		background: var(--ultra);
		flex: 0 0 auto;
	}
	.pp-latest-btn {
		flex: 0 0 auto;
	}
	.pp-latest-btn[aria-pressed='true'] {
		background: var(--peri);
		border-color: var(--peri-2);
		color: var(--ink);
	}
	.pp-latest-pill[aria-pressed='true'] .pp-dot {
		background: var(--peri);
	}
	.pp-nav-btn {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 7px 10px;
		border-radius: 8px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--ink-2);
		font: 500 13px/1.35 var(--sans);
		text-align: left;
		cursor: pointer;
		transition:
			background 0.15s ease,
			color 0.15s ease;
	}
	.pp-nav-btn:hover {
		background: var(--stone);
		color: var(--ink);
	}
	.pp-nav-btn.on {
		background: var(--peri);
		color: var(--ink);
	}
	.pp-nav-btn i {
		font: 500 11px/1 var(--mono);
		color: var(--ink-3);
		font-style: normal;
	}
	.pp-nav-btn.on i {
		color: var(--ultra);
	}
	.pp-nav-btn span {
		flex: 1 1 auto;
		min-width: 0;
	}
	.pp-nav-btn small {
		font: 500 11px/1 var(--mono);
		color: var(--ink-3);
	}
	.pp-latest-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px 16px;
		margin-bottom: 14px;
	}
	.pp-latest-meta .cur-d {
		margin: 0;
		flex: 1 1 320px;
	}
	.pp-all-btn {
		white-space: nowrap;
		font: 500 12.5px/1.3 var(--mono);
	}
	.pp-row-top {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.pp-new {
		display: inline-block;
		padding: 2px 6px;
		border-radius: 4px;
		background: var(--peri);
		color: var(--ultra);
		font: 600 10px/1.1 var(--mono);
		letter-spacing: 0.04em;
	}
	.pp-rail-btn {
		display: block;
		width: 100%;
		padding: 4px 0 4px 12px;
		border: 0;
		border-left: 2px solid transparent;
		background: transparent;
		color: var(--ink-3);
		font: 400 12.5px/1.4 var(--sans);
		text-align: left;
		cursor: pointer;
	}
	.pp-rail-btn.on {
		color: var(--ink);
		border-left-color: var(--ultra);
		font-weight: 500;
	}
</style>
