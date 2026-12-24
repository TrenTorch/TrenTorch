<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { browser } from '$app/env';
	import { withReturnTo } from '../lib/safe-return-to';
	import { lib } from '../lib/illustrations';
	import { pickActiveHeading } from '../lib/active-heading';
	import { DIFFICULTY_LABEL, toDifficultyCode, type DifficultyCode } from '../lib/curriculum';
	import { solved } from '$processes/progress-tracking/solved.svelte';
	import { attempted } from '$processes/progress-tracking/attempted.svelte';
	import { gateBehindSignIn } from '$processes/auth/gate-behind-sign-in';

	export interface ReaderRow {
		id: string;
		title: string;
		href: string;
		difficulty?: 'Easy' | 'Medium' | 'Hard' | 'Beginner' | 'Intermediate' | 'Advanced' | 'Mastery';
		year?: string;
	}

	export interface ReaderSubsection {
		id: string;
		title: string;
		theoryHref?: string;
		theoryMinutes?: number;
		/** What the chapter covers, as short phrases shown under the Read row. */
		theoryTopics?: string[];
		rows: ReaderRow[];
	}

	export interface ReaderChapter {
		id: string;
		num: string;
		title: string;
		description?: string;
		/** A theory chapter for the whole section, for tracks that teach per section rather than per topic. */
		theory?: { href: string; title?: string; minutes?: number; topics?: string[] }[];
		subsections: ReaderSubsection[];
	}

	export interface SwitcherGroup {
		title?: string;
		items: { code: string; label: string; href: string; current?: boolean }[];
	}

	export interface SwitcherConfig {
		code: string;
		label: string;
		headTitle: string;
		allHref: string;
		groups: SwitcherGroup[];
	}

	export interface StepLink {
		code: string;
		label: string;
		href: string;
	}

	interface Props {
		trackLabel: string;
		headLabel: string;
		title: string;
		figureName?: string;
		figureArgs?: Record<string, unknown>;
		figureLive?: boolean;
		switcher: SwitcherConfig;
		prevLink?: StepLink | null;
		nextLink?: StepLink | null;
		nextCard?: { label: string; title: string; href: string } | null;
		chapters: ReaderChapter[];
		isPaper?: boolean;
		closer?: { ill: string; quote: string; sub?: string } | null;
	}

	let {
		trackLabel,
		headLabel,
		title,
		figureName,
		figureArgs,
		figureLive = false,
		switcher,
		prevLink = null,
		nextLink = null,
		nextCard = null,
		chapters,
		isPaper = false,
		closer = null
	}: Props = $props();

	// Question links remember this exact page + section so the IDE's back arrow returns here.
	function rowHref(row: ReaderRow, subId: string): string {
		if (!row.href.includes('/ide/') || row.href.includes('returnTo=')) return row.href;
		const path = page.url.pathname;
		return withReturnTo(row.href, `${path}#${subId}`);
	}

	const ARROW_SVG =
		'<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

	const BOOK_SVG =
		'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 4.5c2.2-.8 4.6-.6 6.5.9 1.9-1.5 4.3-1.7 6.5-.9v10.6c-2.2-.8-4.6-.6-6.5.9-1.9-1.5-4.3-1.7-6.5-.9z M10 5.4v10.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/></svg>';

	const figureSvg = $derived.by(() => {
		if (!figureName) return '';
		const fn = lib[figureName];
		return fn ? fn(figureArgs) : '';
	});

	const closerSvg = $derived.by(() => {
		if (!closer) return '';
		const fn = lib[closer.ill];
		return fn ? fn() : '';
	});

	// All rows flattened for totals and difficulty mix
	const allRows = $derived(chapters.flatMap((c) => c.subsections.flatMap((s) => s.rows)));
	const totalItems = $derived(allRows.length);
	const solvedItems = $derived(allRows.filter((r) => solved.isSolved(r.id)).length);
	const progressPct = $derived(
		totalItems > 0 ? Math.max(solvedItems > 0 ? 2 : 0, (solvedItems / totalItems) * 100) : 0
	);

	// Reading time and the first thing to open, for the header of a track that has theory chapters.
	const theoryItems = $derived(
		chapters.flatMap((c) => [
			...(c.theory ?? []).map((t) => ({
				title: t.title ?? c.title,
				href: t.href,
				minutes: t.minutes
			})),
			...c.subsections
				.filter((s) => s.theoryHref)
				.map((s) => ({ title: s.title, href: s.theoryHref!, minutes: s.theoryMinutes }))
		])
	);
	const readingMinutes = $derived(theoryItems.reduce((sum, t) => sum + (t.minutes ?? 0), 0));
	const readingLabel = $derived(
		readingMinutes >= 60
			? `${Math.floor(readingMinutes / 60)} h${readingMinutes % 60 ? ` ${readingMinutes % 60} min` : ''}`
			: `${readingMinutes} min`
	);
	// Where "Continue" goes: the first problem that is not solved yet, or the first chapter on a fresh start.
	const startLink = $derived.by(() => {
		if (isPaper) return null;
		if (solvedItems === 0 && theoryItems.length > 0) {
			return {
				label: `Start with ${theoryItems[0].title}`,
				href: theoryItems[0].href,
				theory: true
			};
		}
		for (const ch of chapters) {
			for (const sub of ch.subsections) {
				const row = sub.rows.find((r) => !solved.isSolved(r.id));
				if (row)
					return { label: `Continue with ${row.title}`, href: rowHref(row, sub.id), theory: false };
			}
		}
		return null;
	});

	const DIFF_ORDER: DifficultyCode[] = ['b', 'i', 'a', 'm'];
	const diffMix = $derived.by(() => {
		if (isPaper) return [];
		const counts: Record<DifficultyCode, number> = { b: 0, i: 0, a: 0, m: 0 };
		for (const r of allRows) {
			const code = toDifficultyCode(r.difficulty);
			if (code) counts[code]++;
		}
		return DIFF_ORDER.filter((code) => counts[code] > 0).map((code) => ({
			code,
			label: DIFFICULTY_LABEL[code],
			count: counts[code]
		}));
	});

	// Filters state (supports ?topic= prefill when redirected from Problemset/IDE)
	let searchInput = $state(browser ? (page.url.searchParams.get('topic') ?? '') : '');
	let diffFilter = $state<DifficultyCode | ''>('');
	let statusFilter = $state<'' | 'todo' | 'attempted' | 'solved'>('');
	let contentFilter = $state<'' | 'theory' | 'problems'>(
		browser && ['theory', 'problems'].includes(page.url.searchParams.get('show') ?? '')
			? (page.url.searchParams.get('show') as 'theory' | 'problems')
			: ''
	);

	const hasTheory = $derived(
		!isPaper &&
			chapters.some(
				(c) =>
					Boolean(c.theory?.length) ||
					c.subsections.some((s) => Boolean(s.theoryHref) || s.rows.length === 0)
			)
	);

	const normalizedQuery = $derived(searchInput.trim().toLowerCase());
	const hasActiveFilters = $derived(
		Boolean(normalizedQuery || diffFilter || statusFilter || contentFilter)
	);
	const panelFilterCount = $derived((statusFilter ? 1 : 0) + (contentFilter ? 1 : 0));

	function rowStatus(id: string): 'solved' | 'attempted' | 'todo' {
		if (solved.isSolved(id)) return 'solved';
		if (attempted.slugs.has(id)) return 'attempted';
		return 'todo';
	}

	function rowVisible(row: ReaderRow, subTitle: string, chTitle: string): boolean {
		const code = toDifficultyCode(row.difficulty);
		if (diffFilter && code !== diffFilter) return false;
		if (statusFilter && rowStatus(row.id) !== statusFilter) return false;
		if (normalizedQuery) {
			const hay = `${row.title} ${row.year ?? ''} ${subTitle} ${chTitle}`.toLowerCase();
			if (!hay.includes(normalizedQuery)) return false;
		}
		return true;
	}

	const visibility = $derived.by(() => {
		let totalShown = 0;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const chMap = new Map<
			string,
			{ visible: boolean; subMap: Map<string, { visible: boolean; rowIds: Set<string> }> }
		>();

		for (const ch of chapters) {
			// eslint-disable-next-line svelte/prefer-svelte-reactivity
			const subMap = new Map<string, { visible: boolean; rowIds: Set<string> }>();
			let chHasVisible = false;
			for (const sub of ch.subsections) {
				// eslint-disable-next-line svelte/prefer-svelte-reactivity
				const rowIds = new Set<string>();
				for (const r of sub.rows) {
					if (contentFilter !== 'theory' && rowVisible(r, sub.title, ch.title)) rowIds.add(r.id);
				}
				const isTheoryOnly = sub.rows.length === 0;
				const subHasTheory = Boolean(sub.theoryHref) || isTheoryOnly;
				const queryMatchesSub =
					!normalizedQuery || `${sub.title} ${ch.title}`.toLowerCase().includes(normalizedQuery);
				const showAsTheory =
					contentFilter === 'theory' &&
					subHasTheory &&
					!diffFilter &&
					!statusFilter &&
					queryMatchesSub;
				const keepTheoryOnly =
					contentFilter === '' && isTheoryOnly && !diffFilter && !statusFilter && queryMatchesSub;
				const subVisible = rowIds.size > 0 || showAsTheory || keepTheoryOnly;
				if (subVisible) chHasVisible = true;
				totalShown += contentFilter === 'theory' ? (showAsTheory ? 1 : 0) : rowIds.size;
				subMap.set(sub.id, { visible: subVisible, rowIds });
			}
			// A chapter's own theory card counts as content in the "Theory" view and in the unfiltered view.
			const chQueryMatches = !normalizedQuery || ch.title.toLowerCase().includes(normalizedQuery);
			if (
				ch.theory?.length &&
				chQueryMatches &&
				!diffFilter &&
				!statusFilter &&
				(contentFilter === 'theory' || (contentFilter === '' && normalizedQuery))
			) {
				chHasVisible = true;
				if (contentFilter === 'theory') totalShown += 1;
			}
			chMap.set(ch.id, { visible: chHasVisible, subMap });
		}
		return { totalShown, chMap, anyChapterVisible: [...chMap.values()].some((c) => c.visible) };
	});

	function countUnit(n: number): string {
		if (isPaper) return `${n.toLocaleString('en-US')} ${n === 1 ? 'paper' : 'papers'}`;
		return `${n.toLocaleString('en-US')} ${n === 1 ? 'problem' : 'problems'}`;
	}

	// A chapter's topics as one line of prose: "A, B, C."
	function topicSentence(topics: string[]): string {
		const text = topics.join(', ');
		return /[.?!]$/.test(text) ? text : `${text}.`;
	}

	function clearAllFilters() {
		searchInput = '';
		diffFilter = '';
		statusFilter = '';
		contentFilter = '';
	}

	// Dropdown state
	let switcherOpen = $state(false);
	let filterPanelOpen = $state(false);
	let switcherEl: HTMLElement | undefined = $state();
	let filterEl: HTMLElement | undefined = $state();
	let searchEl: HTMLInputElement | undefined = $state();
	let figEl: HTMLElement | undefined = $state();

	async function toggleSwitcher() {
		switcherOpen = !switcherOpen;
		filterPanelOpen = false;
		if (switcherOpen) {
			await tick();
			const cur = switcherEl?.querySelector<HTMLElement>('[aria-current], .on');
			cur?.scrollIntoView({ block: 'center' });
		}
	}

	function toggleFilterPanel() {
		filterPanelOpen = !filterPanelOpen;
		switcherOpen = false;
	}

	// Scroll spy for chapters and subsections
	let activeChapterId = $state('');
	let activeSubId = $state('');

	$effect(() => {
		if (!activeChapterId && chapters.length > 0) {
			activeChapterId = chapters[0].id;
		}
	});

	const activeChapter = $derived(
		chapters.find((c) => c.id === activeChapterId) ?? chapters[0] ?? null
	);

	onMount(() => {
		const onDocClick = (e: MouseEvent) => {
			const target = e.target as Node | null;
			if (switcherOpen && switcherEl && target && !switcherEl.contains(target)) {
				switcherOpen = false;
			}
			if (filterPanelOpen && filterEl && target && !filterEl.contains(target)) {
				filterPanelOpen = false;
			}
		};
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				if (switcherOpen) switcherOpen = false;
				if (filterPanelOpen) filterPanelOpen = false;
			} else if (
				e.key === '/' &&
				document.activeElement &&
				!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
			) {
				e.preventDefault();
				searchEl?.focus();
			}
		};
		document.addEventListener('click', onDocClick);
		document.addEventListener('keydown', onKeyDown);

		// Scroll spy: the chapter and subsection list on the left follows what is at the top of the screen.
		const spyTargets = (ids: string[]) =>
			ids
				.map((id) => document.getElementById(id))
				// A section the filters hide has no box; leave it out so it is never picked.
				.filter((el): el is HTMLElement => el !== null && el.getClientRects().length > 0);
		// Where a followed link leaves a section: the page's scroll-padding plus the section's scroll-margin.
		const linkLine = (el: HTMLElement) =>
			(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) +
			(parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
		const activeAmong = (els: HTMLElement[]) =>
			els.length === 0
				? null
				: pickActiveHeading(
						els.map((el) => ({ id: el.id, top: el.getBoundingClientRect().top })),
						linkLine(els[0]),
						{
							atEnd:
								window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
							viewportHeight: window.innerHeight
						}
					);
		const updateSpy = () => {
			const chapter = activeAmong(spyTargets(chapters.map((c) => c.id)));
			if (chapter) activeChapterId = chapter;
			const sub = activeAmong(spyTargets(chapters.flatMap((c) => c.subsections.map((s) => s.id))));
			if (sub) activeSubId = sub;
		};
		let spyFrame = 0;
		const scheduleSpy = () => {
			cancelAnimationFrame(spyFrame);
			spyFrame = requestAnimationFrame(updateSpy);
		};
		window.addEventListener('scroll', scheduleSpy, { passive: true });
		window.addEventListener('resize', scheduleSpy);
		updateSpy();

		// The top figure is a still picture: freeze any SMIL animation on a representative frame.
		const svgEl = figEl?.querySelector('svg') as SVGSVGElement | null | undefined;
		if (svgEl && typeof svgEl.pauseAnimations === 'function') {
			svgEl.setCurrentTime(2.2);
			svgEl.pauseAnimations();
		}

		return () => {
			document.removeEventListener('click', onDocClick);
			document.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('scroll', scheduleSpy);
			window.removeEventListener('resize', scheduleSpy);
			cancelAnimationFrame(spyFrame);
		};
	});
</script>

{#snippet practiceCount(rows: ReaderRow[])}
	{@const n = rows.filter((r) => solved.isSolved(r.id)).length}
	{countUnit(rows.length)}{n > 0 ? `, ${n} solved` : ''}
{/snippet}

<main id="main" class="reader cur">
	<aside class="side mini cur-side" aria-label="Subject and chapters">
		<span class="label"><span class="sq" aria-hidden="true"></span>{trackLabel}</span>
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
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- caller passes resolved href -->
					<a href={switcher.allHref}>All tracks</a>
				</div>
				{#each switcher.groups as group, gi (group.title ?? gi)}
					{#if group.title}
						<p class="dd-sub">{group.title}</p>
					{/if}
					<ol class="dd-list">
						{#each group.items as item (item.href + item.label)}
							<li>
								<!-- eslint-disable svelte/no-navigation-without-resolve -- caller passes resolved href -->
								<a
									class="dd-row"
									href={item.href}
									aria-current={item.current ? 'page' : undefined}
									onclick={gateBehindSignIn}
								>
									<i>{item.code}</i>
									<span>{item.label}</span>
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							</li>
						{/each}
					</ol>
				{/each}
			</div>
		</div>

		<nav class="cur-chs" aria-label="Chapters">
			<ol class="cur-nav">
				{#each chapters as ch (ch.id)}
					{@const chRows = ch.subsections.flatMap((s) => s.rows)}
					{@const chSolved = chRows.filter((r) => solved.isSolved(r.id)).length}
					{@const chVis = visibility.chMap.get(ch.id)?.visible ?? true}
					<li hidden={!chVis}>
						<a href="#{ch.id}" class:on={activeChapterId === ch.id}>
							<i>{ch.num}</i>
							<span>{ch.title}</span>
							<small>
								{#if chSolved > 0}
									{chSolved}/{chRows.length}
								{:else if chRows.length > 0}
									{chRows.length}
								{/if}
							</small>
						</a>
					</li>
				{/each}
			</ol>
		</nav>

		{#if prevLink || nextLink}
			<div class="mini-step">
				{#if prevLink}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- caller passes resolved href -->
					<a href={prevLink.href} onclick={gateBehindSignIn}>
						<b>{prevLink.code}</b>{prevLink.label}
					</a>
				{/if}
				{#if nextLink}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- caller passes resolved href -->
					<a href={nextLink.href} onclick={gateBehindSignIn}>
						<b>{nextLink.code}</b>{nextLink.label}
					</a>
				{/if}
			</div>
		{/if}
	</aside>

	<article>
		<header class="cur-head">
			<span class="label">{headLabel}</span>
			<h1>{title}</h1>
			<dl class="cur-stats">
				<div>
					<dt>Chapters</dt>
					<dd>{chapters.length}</dd>
				</div>
				<div>
					<dt>{isPaper ? 'Papers' : 'Problems'}</dt>
					<dd>{totalItems.toLocaleString('en-US')}</dd>
				</div>
				{#if !isPaper}
					<div>
						<dt>Solved</dt>
						<dd>{solvedItems.toLocaleString('en-US')}</dd>
					</div>
				{/if}
				{#if readingMinutes > 0}
					<div>
						<dt>Reading</dt>
						<dd>{readingLabel}</dd>
					</div>
				{/if}
			</dl>
			{#if startLink}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- caller passes resolved href -->
				<a class="cur-start" href={startLink.href} onclick={gateBehindSignIn}>
					<span class="ico">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
						{@html startLink.theory ? BOOK_SVG : ARROW_SVG}
					</span>
					<span class="txt">{startLink.label}</span>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
					{@html ARROW_SVG}
				</a>
			{/if}
			{#if figureSvg}
				<figure class="cur-fig" class:live={figureLive} class:pen={!figureLive} bind:this={figEl}>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
					{@html figureSvg}
				</figure>
			{/if}
			{#if !isPaper}
				<div class="cur-prog">
					<i><b style="width: {progressPct}%"></b></i>
					<span>
						{#each diffMix as item (item.code)}
							<span class="lv lv-{item.code}">{item.count} {item.label}</span>
						{/each}
					</span>
				</div>
			{/if}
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
				<span class="sr-only">Search this page</span>
				<input
					bind:this={searchEl}
					bind:value={searchInput}
					id="cq"
					type="search"
					placeholder="Search {isPaper ? 'papers' : 'problems'} on this page"
					autocomplete="off"
					spellcheck="false"
				/>
				<kbd>/</kbd>
			</label>

			{#if !isPaper && diffMix.length > 0}
				<div class="seg" role="group" aria-label="Difficulty">
					<button type="button" aria-pressed={diffFilter === ''} onclick={() => (diffFilter = '')}>
						All
					</button>
					{#each diffMix as item (item.code)}
						<button
							type="button"
							aria-pressed={diffFilter === item.code}
							onclick={() => (diffFilter = item.code)}
						>
							<i class="lv-{item.code}"></i>{item.label}
						</button>
					{/each}
				</div>
			{/if}

			{#if hasTheory}
				<div class="seg" role="group" aria-label="Content type">
					<button
						type="button"
						aria-pressed={contentFilter === ''}
						onclick={() => (contentFilter = '')}
					>
						All
					</button>
					<button
						type="button"
						aria-pressed={contentFilter === 'theory'}
						onclick={() => {
							contentFilter = 'theory';
							diffFilter = '';
						}}
					>
						Theory
					</button>
					<button
						type="button"
						aria-pressed={contentFilter === 'problems'}
						onclick={() => (contentFilter = 'problems')}
					>
						Problems
					</button>
				</div>
			{/if}

			<div class="navdd fdd" class:open={filterPanelOpen} bind:this={filterEl}>
				<button
					type="button"
					class="dd-btn fbtn"
					aria-expanded={filterPanelOpen}
					aria-controls="cfPanel"
					onclick={toggleFilterPanel}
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
					{#if panelFilterCount > 0}
						<span class="fcount">{panelFilterCount}</span>
					{/if}
				</button>
				<div class="dd-panel fpanel" id="cfPanel" hidden={!filterPanelOpen}>
					<div class="fsec">
						<span class="flab">Status</span>
						<div class="fchips">
							{#each [{ value: '', label: 'Any' }, { value: 'todo', label: 'Not started' }, { value: 'attempted', label: 'Attempted' }, { value: 'solved', label: 'Solved' }] as st (st.label)}
								<button
									type="button"
									class="fchip"
									aria-pressed={statusFilter === st.value}
									onclick={() => (statusFilter = st.value as typeof statusFilter)}
								>
									{st.label}
								</button>
							{/each}
						</div>
					</div>
					{#if !isPaper}
						<div class="fsec">
							<span class="flab">Content</span>
							<div class="fchips">
								{#each [{ value: '', label: 'All' }, ...(hasTheory ? [{ value: 'theory', label: 'Theory' }] : []), { value: 'problems', label: 'Problems only' }] as ct (ct.label)}
									<button
										type="button"
										class="fchip"
										aria-pressed={contentFilter === ct.value}
										onclick={() => {
											contentFilter = ct.value as typeof contentFilter;
											if (contentFilter === 'theory') diffFilter = '';
										}}
									>
										{ct.label}
									</button>
								{/each}
							</div>
						</div>
					{/if}
					<div class="ffoot">
						<button
							type="button"
							class="btn-txt"
							onclick={() => {
								statusFilter = '';
								contentFilter = '';
							}}
						>
							Reset
						</button>
						<button
							type="button"
							class="btn btn-ink btn-sm"
							onclick={() => (filterPanelOpen = false)}
						>
							Show {visibility.totalShown}
							{visibility.totalShown === 1 ? 'item' : 'items'}
						</button>
					</div>
				</div>
			</div>
		</div>

		{#if hasActiveFilters && !visibility.anyChapterVisible}
			<p class="cur-empty">
				Nothing on this page matches.
				<button type="button" class="btn-txt" onclick={clearAllFilters}>Clear filters</button>
			</p>
		{/if}

		{#each chapters as ch (ch.id)}
			{@const chVisState = visibility.chMap.get(ch.id)}
			{@const chRowTotal = ch.subsections.reduce((sum, s) => sum + s.rows.length, 0)}
			<section
				class="cur-sec"
				id={ch.id}
				aria-labelledby="{ch.id}-h"
				hidden={!(chVisState?.visible ?? true)}
			>
				<header>
					<span class="num">{ch.num}</span>
					<h2 id="{ch.id}-h">{ch.title}</h2>
					<span class="cnt">{chRowTotal > 0 ? countUnit(chRowTotal) : 'Theory'}</span>
				</header>
				{#if ch.description}
					<p class="cur-d">{ch.description}</p>
				{/if}
				{#if ch.theory?.length && contentFilter !== 'problems' && !ch.theory.some((t) => t.title)}
					<!-- One untitled theory page for the whole part (DSA): it leads the part, like a section's lesson. -->
					{#each ch.theory as t (t.href)}
						<div class="cur-lesson cur-lead">
							{#if t.topics?.length}<p>{topicSentence(t.topics)}</p>{/if}
							<p class="cur-go">
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- caller passes resolved href -->
								<a class="cur-read" href={t.href} onclick={gateBehindSignIn}>
									Read the theory<span class="sr-only">: {ch.title}</span>
								</a>
								{#if t.minutes}<span class="cur-min">{t.minutes} min</span>{/if}
							</p>
						</div>
					{/each}
				{:else if ch.theory?.length && contentFilter !== 'problems'}
					<!-- Chapter-level theory: titled lessons set as prose, so they never read as question rows. -->
					<div class="cur-lessons">
						<h3 class="cur-zone">
							Theory
							<small>{ch.theory.length} {ch.theory.length === 1 ? 'chapter' : 'chapters'}</small>
						</h3>
						<ul>
							{#each ch.theory as t (t.href)}
								<li>
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- caller passes resolved href -->
									<a class="cur-read" href={t.href} onclick={gateBehindSignIn}>
										{t.title ?? 'Read the theory'}
									</a>
									{#if t.minutes}<span class="cur-min">{t.minutes} min</span>{/if}
									{#if t.topics?.length}<p>{topicSentence(t.topics)}</p>{/if}
								</li>
							{/each}
						</ul>
					</div>
				{/if}

				{#each ch.subsections as sub, subIdx (sub.id)}
					{@const subVisState = chVisState?.subMap.get(sub.id)}
					{@const showLesson = Boolean(sub.theoryHref) && contentFilter !== 'problems'}
					{@const showRows = sub.rows.length > 0 && contentFilter !== 'theory'}
					<div
						class="cur-sub"
						class:has-lesson={showLesson}
						id={sub.id}
						hidden={!(subVisState?.visible ?? true)}
					>
						<h3>
							<i>{ch.num}.{subIdx + 1}</i>
							<span>{sub.title}</span>
							{#if showRows && !showLesson}
								<small class="cur-meta">{@render practiceCount(sub.rows)}</small>
							{/if}
						</h3>
						{#if showLesson && sub.theoryHref}
							<!-- The lesson leads the section as prose and a text link; the questions follow under "Practice". -->
							<div class="cur-lesson">
								{#if sub.theoryTopics?.length}<p>{topicSentence(sub.theoryTopics)}</p>{/if}
								<p class="cur-go">
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- caller passes resolved href -->
									<a class="cur-read" href={sub.theoryHref} onclick={gateBehindSignIn}>
										Read the theory<span class="sr-only">: {sub.title}</span>
									</a>
									{#if sub.theoryMinutes}<span class="cur-min">{sub.theoryMinutes} min</span>{/if}
								</p>
							</div>
						{/if}
						{#if showRows}
							{#if showLesson}
								<h4 class="cur-zone">Practice <small>{@render practiceCount(sub.rows)}</small></h4>
							{/if}
							<ul class="cur-rows">
								{#each sub.rows as row (row.id)}
									{@const st = rowStatus(row.id)}
									{@const code = toDifficultyCode(row.difficulty)}
									{@const isShown = subVisState?.rowIds.has(row.id) ?? true}
									<li hidden={!isShown}>
										<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
										<a class="cur-row" href={rowHref(row, sub.id)} onclick={gateBehindSignIn}>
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
											<span class="t">{row.title}</span>
											{#if isPaper && row.year}
												<span class="yr">{row.year}</span>
											{:else if code}
												<span class="lv lv-{code}">{DIFFICULTY_LABEL[code]}</span>
											{:else}
												<span></span>
											{/if}
											<span class="go" aria-hidden="true">
												<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
												{@html ARROW_SVG}
											</span>
										</a>
									</li>
								{/each}
							</ul>
						{/if}
					</div>
				{/each}
			</section>
		{/each}

		{#if nextCard}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- caller passes resolved href -->
			<a class="cur-next" href={nextCard.href} onclick={gateBehindSignIn}>
				<span class="label">{nextCard.label}</span>
				<b>{nextCard.title}</b>
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
				{@html ARROW_SVG}
			</a>
		{/if}
	</article>

	<aside class="rail cur-rail">
		<nav class="toc" aria-label="In this chapter">
			<h4 class="label">In this chapter</h4>
			{#if activeChapter}
				<ol>
					{#each activeChapter.subsections as sub (sub.id)}
						<li>
							<a href="#{sub.id}" class:on={activeSubId === sub.id}>{sub.title}</a>
						</li>
					{/each}
				</ol>
			{/if}
		</nav>
	</aside>
</main>

{#if closer}
	<section class="closer" aria-label="A note to keep going">
		<figure>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
			{@html closerSvg}
			<figcaption>
				{closer.quote}
				{#if closer.sub}<span>{closer.sub}</span>{/if}
			</figcaption>
		</figure>
	</section>
{/if}

<style>
	/* A long subject name wraps in the switcher instead of being cut off with an ellipsis. */
	:global(.cur-side .dd-btn .t) {
		overflow: visible;
		text-overflow: clip;
		white-space: normal;
		overflow-wrap: anywhere;
	}
</style>
