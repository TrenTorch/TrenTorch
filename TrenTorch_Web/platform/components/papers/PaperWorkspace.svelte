<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { BookOpen, PenLine, Search } from '@lucide/svelte';
	import 'katex/dist/katex.min.css';
	import SEO from '$components/SEO.svelte';
	import PaperReader from '$components/PaperReader.svelte';
	import PaperNotes from '$components/PaperNotes.svelte';
	import { recent } from '$processes/progress-tracking/recent.svelte';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { RenderedGuide } from '$processes/papers/render-guide';
	import type { Paper } from '$processes/papers/types';
	import { lib } from '../../lib/illustrations';
	import { heroFigure } from '../../lib/illustrations/papers/figures';
	import { pfLive } from '../../lib/illustrations/papers/live';
	import GuidedRead from './GuidedRead.svelte';
	import Prerequisites from './Prerequisites.svelte';
	import PaperDrawer from './PaperDrawer.svelte';
	import TermTooltip from './TermTooltip.svelte';

	interface Props {
		paper: Paper;
		topic: { slug: string; title: string };
		rendered: RenderedGuide | null;
	}

	let { paper, topic, rendered }: Props = $props();

	type View = 'read' | 'pdf';
	type DrawerName = 'gloss' | 'notes';
	type Dd = '' | 'solve' | 'pre' | 'sec';

	const guide = $derived(paper.guide);
	const pdfUrl = $derived(`https://arxiv.org/pdf/${paper.arxivId}`);
	const absUrl = $derived(`https://arxiv.org/abs/${paper.arxivId}`);
	const kindLabel = { foundational: 'Foundational', breakthrough: 'Breakthrough' } as const;
	const words = $derived(paper.title.split(' '));

	// Remembered for the green dot on the Papers page.
	$effect(() => recent.note('paper', paper.slug));

	let view = $state<View>(untrack(() => (paper.guide ? 'read' : 'pdf')));
	// The PDF viewer mounts the first time it is shown, then stays mounted so its state survives.
	let pdfMounted = $state(untrack(() => !paper.guide));
	$effect(() => {
		if (view === 'pdf') pdfMounted = true;
	});

	function setView(next: View, scroll = true) {
		if (next === view) return;
		view = next;
		closeDrawer(false);
		dd = '';
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- only the query string changes
		replaceState(next === 'pdf' ? '?tab=pdf' : '?', {});
		if (scroll) window.scrollTo({ top: 0 });
	}

	async function jumpTo(id: string, smooth = true) {
		if (view !== 'read') {
			setView('read', false);
			await tick();
		}
		dd = '';
		document
			.getElementById(id)
			?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
	}
	const learnInContext = (sectionId: string | null) =>
		sectionId ? jumpTo(`s-${sectionId}`) : jumpTo('paperBody');

	let hints = $state(true);
	function setHints(value: boolean) {
		hints = value;
		try {
			localStorage.setItem('trentorch:paper-hints:v1', JSON.stringify(value));
		} catch {
			// storage blocked: the choice lasts for this visit only
		}
	}

	// Wide enough for the symbol card in the right rail; below that, symbols use the tooltip.
	let railVisible = $state(true);

	// The view lives in the URL; /papers/[slug] is prerendered, so it is read after mount.
	onMount(() => {
		const wanted = new URLSearchParams(window.location.search).get('tab');
		if (wanted === 'pdf') view = 'pdf';
		else if (wanted === 'prereq' && guide?.prerequisites.length) dd = 'pre';
		else if (wanted === 'code') requestAnimationFrame(() => jumpTo('code-it', false));
		try {
			hints = JSON.parse(localStorage.getItem('trentorch:paper-hints:v1') ?? 'true') !== false;
		} catch {
			// keep the default
		}
		const mq = window.matchMedia('(min-width: 1101px)');
		const sync = () => (railVisible = mq.matches);
		sync();
		mq.addEventListener('change', sync);
		return () => mq.removeEventListener('change', sync);
	});

	/* ---- dropdowns ---- */
	let dd = $state<Dd>('');
	const toggleDd = (name: Exclude<Dd, ''>) => (dd = dd === name ? '' : name);
	function onDocClick(e: MouseEvent) {
		if (dd && !(e.target as Element).closest('.navdd')) dd = '';
	}

	/* ---- drawers: one at a time ---- */
	let drawer = $state<DrawerName | null>(null);
	let glossButton = $state<HTMLButtonElement>();
	let notesButton = $state<HTMLButtonElement>();
	let query = $state('');
	let tooltip = $state<TermTooltip>();

	function toggleDrawer(name: DrawerName) {
		if (drawer === name) closeDrawer();
		else drawer = name;
	}
	async function closeDrawer(restoreFocus = true) {
		const was = drawer;
		drawer = null;
		if (restoreFocus && was) {
			await tick();
			(was === 'gloss' ? glossButton : notesButton)?.focus();
		}
	}
	function onKeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape') return;
		if (tooltip?.dismiss()) return;
		if (dd) dd = '';
		else if (drawer) closeDrawer();
	}

	const terms = $derived(
		guide
			? Object.entries(guide.glossary)
					.map(([id, t]) => ({ id, ...t }))
					.sort((a, b) => a.term.localeCompare(b.term))
			: []
	);
	const shownTerms = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return terms;
		return terms.filter((t) =>
			[t.term, t.abbr ?? '', t.definition].some((s) => s.toLowerCase().includes(q))
		);
	});

	/* ---- the section menu and reading progress ---- */
	let active = $state('');
	let pct = $state(0);
	const sections = $derived(rendered?.sections ?? []);
	const current = $derived(sections.find((s) => s.id === active) ?? sections[0]);
	const refOf = (s: { ref: string | null; number: string }) =>
		s.ref && s.ref.startsWith('§') ? s.ref : s.number.padStart(2, '0');

	/* ---- the symbol card ---- */
	let sym = $state<string | null>(null);
	let lit: Element[] = [];
	const symbol = $derived(sym && guide ? guide.symbols[sym] : null);
	function showSym(key: string, scope: Element | null) {
		if (!guide?.symbols[key]) return;
		for (const n of lit) n.classList.remove('sym-on');
		lit = scope ? [...scope.querySelectorAll(`.s-${key}`)] : [];
		for (const n of lit) n.classList.add('sym-on');
		sym = key;
	}
	const symOf = (el: Element) => {
		const c = [...el.classList].find((c) => /^s-[a-z0-9]+$/i.test(c));
		return c ? c.slice(2) : null;
	};
	function onSymOver(e: Event) {
		if (!(e.target instanceof Element) || !guide) return;
		const chip = e.target.closest<HTMLElement>('[data-sym]');
		if (chip?.dataset.sym) return showSym(chip.dataset.sym, chip.closest('.eq'));
		const n = e.target.closest('.eq .katex [class*="s-"]');
		const key = n ? symOf(n) : null;
		if (n && key) showSym(key, n.closest('.eq'));
	}

	/* ---- the hero figure ---- */
	const isAttention = $derived(paper.slug.includes('attention-is-all-you-need'));
	const heroSvg = $derived(
		isAttention ? (lib['attention-matrix']?.() ?? '') : heroFigure(topic.slug, paper.slug)
	);
	// The attention plate keeps the prototype's motion: cells fill in row by row, then a query
	// row sweeps down the matrix.
	function attentionMotion(node: HTMLElement) {
		const svg = node.querySelector('svg');
		if (!svg || !isAttention) return;
		for (const r of svg.querySelectorAll('rect')) {
			const x = +(r.getAttribute('x') ?? 0);
			const y = +(r.getAttribute('y') ?? 0);
			const fill = r.getAttribute('fill') ?? '';
			if (!(x >= 150 && y >= 96 && r.getAttribute('width') === '44')) continue;
			const col = Math.round((x - 150) / 44);
			const row = Math.round((y - 96) / 44);
			if (fill === '#D11F1F') {
				r.classList.add('cell');
				r.style.setProperty('--r', String(row));
				r.style.setProperty('--c', String(col));
			} else if (fill.startsWith('url(#h-')) r.classList.add('mask');
		}
		if (!matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
		const q = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
		const attrs = {
			x: 148,
			y: 94,
			width: 268,
			height: 48,
			rx: 4,
			fill: 'none',
			stroke: '#D11F1F',
			'stroke-width': 2,
			class: 'qrow',
			opacity: 0
		};
		for (const [k, v] of Object.entries(attrs)) q.setAttribute(k, String(v));
		svg.append(q);
		let row = 0;
		let timer: ReturnType<typeof setInterval> | undefined;
		const start = setTimeout(() => {
			q.setAttribute('opacity', '1');
			timer = setInterval(() => {
				row = (row + 1) % 6;
				q.style.transform = `translateY(${row * 44}px)`;
			}, 1500);
		}, 1700);
		return () => {
			clearTimeout(start);
			clearInterval(timer);
			q.remove();
		};
	}
	const figAttach = (node: HTMLElement) => {
		const a = attentionMotion(node);
		const b = isAttention ? undefined : pfLive(node);
		return () => {
			a?.();
			b?.();
		};
	};

	const description = $derived(guide?.summary ?? paper.summary);
</script>

<svelte:window onkeydown={onKeydown} />
<svelte:document onclick={onDocClick} onpointerover={onSymOver} onfocusin={onSymOver} />

<SEO
	title={withSiteName(paper.title)}
	{description}
	path={`/papers/${paper.slug}`}
	cover="papers"
	type="article"
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Research Papers', path: '/papers' },
			{ name: topic.title, path: `/papers/${topic.slug}` },
			{ name: paper.title, path: `/papers/${paper.slug}` }
		])
	]}
/>

<main id="main">
	<header class="ph">
		<div class="min-w-0">
			<span class="label">
				<b>{paper.year}</b> · {kindLabel[paper.kind]} ·
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external -->
				<a class="pp-arx" href={absUrl} target="_blank" rel="noopener">arXiv {paper.arxivId}</a>
				·
				<a class="pp-arx" href={resolve('/papers/[slug]', { slug: topic.slug })}>{topic.title}</a>
			</span>
			<h1 id="ptitle">
				{#each words as w, i (i)}<span class="w" style="--i:{i}">{w}</span>
				{/each}
			</h1>
			<p class="by">{paper.authors}</p>
			<div class="ph-act">
				<div class="navdd inline" class:open={dd === 'solve'}>
					<button
						type="button"
						class="btn btn-ink dd-btn dd-solve"
						aria-expanded={dd === 'solve'}
						aria-controls="exList"
						onclick={() => toggleDd('solve')}
					>
						Solve this paper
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
					<div class="dd-panel" id="exList" hidden={dd !== 'solve'}>
						<div class="dd-head">
							<b>Code the core idea</b><span>
								{paper.implementations.length}
								{paper.implementations.length === 1 ? 'exercise' : 'exercises'}
							</span>
						</div>
						{#each paper.implementations as impl, i (impl.slug)}
							<a class="dd-row" href={resolve('/ide/[id]', { id: impl.slug })}>
								<i>{String(i + 1).padStart(2, '0')}</i>
								<span>{impl.title}<small class="pp-sm">{impl.difficulty}</small></span>
							</a>
						{/each}
					</div>
				</div>

				{#if guide}
					<button
						type="button"
						class="btn btn-line"
						onclick={() => setView(view === 'pdf' ? 'read' : 'pdf')}
					>
						{view === 'pdf' ? 'Guided read' : 'Original PDF'}
						{#if view !== 'pdf'}<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
								<path
									d="M5 11l6-6M6 5h5v5"
									fill="none"
									stroke="currentColor"
									stroke-width="1.5"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>{/if}
					</button>
				{/if}

				{#if guide && guide.prerequisites.length}
					<div class="navdd inline" class:open={dd === 'pre'}>
						<button
							type="button"
							class="btn btn-line dd-btn dd-solve"
							aria-expanded={dd === 'pre'}
							aria-controls="preList"
							onclick={() => toggleDd('pre')}
						>
							Know these first · {guide.prerequisites.length}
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
						<div class="dd-panel" id="preList" hidden={dd !== 'pre'}>
							<div class="dd-head"><b>Prerequisites</b><span>quick revision</span></div>
							<Prerequisites
								slug={paper.slug}
								prerequisites={guide.prerequisites}
								sections={guide.sections}
								onlearn={learnInContext}
							/>
						</div>
					</div>
				{/if}
			</div>
		</div>
		<div class="ph-ill" aria-hidden="true" {@attach figAttach}>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
			{@html heroSvg}
		</div>
	</header>

	{#if guide && rendered && view === 'read'}
		<div class="reader pp-reader">
			<aside class="side mini" aria-label="Sections">
				<span class="label">
					<span class="sq" aria-hidden="true"></span>Reading · {sections.length} sections
				</span>
				<div class="navdd" class:open={dd === 'sec'}>
					<button
						type="button"
						class="dd-btn"
						aria-expanded={dd === 'sec'}
						aria-controls="secList"
						onclick={() => toggleDd('sec')}
					>
						<span class="k">{current ? refOf(current) : '§'}</span>
						<span class="t">{current?.title.split(':')[0] ?? ''}</span>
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
					<div class="dd-panel" id="secList" hidden={dd !== 'sec'}>
						<div class="dd-head"><b>Sections</b><span>jump to</span></div>
						<ol class="dd-list">
							{#each sections as s, i (s.id)}
								<li>
									<a
										class="dd-row"
										class:d2={s.depth > 1}
										href="#s-{s.id}"
										aria-current={current?.id === s.id ? 'location' : undefined}
										onclick={() => (dd = '')}
									>
										<i>{String(i + 1).padStart(2, '0')}</i><span>{s.title.split(':')[0]}</span>
									</a>
								</li>
							{/each}
							<li>
								<a class="dd-row" href="#code-it" onclick={() => (dd = '')}>
									<i>→</i><span>Code the core idea</span>
								</a>
							</li>
						</ol>
					</div>
				</div>
				<div class="mini-meta">
					<span>{pct}% read</span>{#if guide.readMinutes}<span>{guide.readMinutes} min</span>{/if}
				</div>
				<div class="rd-prog" aria-hidden="true"><i style="width:{pct}%"></i></div>
			</aside>

			<article>
				<div class="pp-tools">
					<label class="pp-switch">
						<button
							type="button"
							role="switch"
							aria-checked={hints}
							aria-label="Underline hard terms"
							onclick={() => setHints(!hints)}
						>
							<i></i>
						</button>
						Term hints
					</label>
					<button
						bind:this={glossButton}
						type="button"
						aria-pressed={drawer === 'gloss'}
						onclick={() => toggleDrawer('gloss')}
						class="pp-pill"
					>
						<BookOpen class="size-3.5" aria-hidden="true" /> Glossary
					</button>
					<button
						bind:this={notesButton}
						type="button"
						aria-pressed={drawer === 'notes'}
						onclick={() => toggleDrawer('notes')}
						class="pp-pill"
					>
						<PenLine class="size-3.5" aria-hidden="true" /> Notes
					</button>
				</div>

				<GuidedRead {guide} {rendered} {hints} bind:active bind:pct />

				<section class="prose" id="code-it" style="padding-top:48px">
					<h2>Code the core idea</h2>
					<p>
						{paper.implementations.length === 1
							? 'One exercise turns'
							: `${paper.implementations.length} exercises turn`} the paper into code you write and test.
					</p>
					<div class="exer">
						{#each paper.implementations as impl, i (impl.slug)}
							<a class="pcard" href={resolve('/ide/[id]', { id: impl.slug })}>
								<span class="label">Exercise {i + 1}</span>
								<b>{impl.title}</b>
								<em>
									Open in the workspace · {impl.difficulty}
									<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
										<path
											d="M2 8h11M9 4l4 4-4 4"
											fill="none"
											stroke="currentColor"
											stroke-width="1.6"
											stroke-linecap="round"
											stroke-linejoin="round"
										/>
									</svg>
								</em>
							</a>
						{/each}
					</div>
				</section>
			</article>

			<aside class="rail">
				<div class="symcard" aria-live="polite">
					<span class="label">Symbol</span>
					<div class="big">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- build-time KaTeX output -->
						{#if sym && rendered.symbols[sym]}{@html rendered.symbols[sym]}{/if}
					</div>
					<b>{symbol ? symbol.name : 'Hover a symbol'}</b>
					<p>
						{symbol
							? symbol.meaning
							: 'Point at any letter in an equation, or a chip under it, to see what it means and its shape.'}
					</p>
					{#if symbol?.shape}<div class="shape">Shape · {symbol.shape}</div>{/if}
					{#if symbol?.analogy}<div class="ana">{symbol.analogy}</div>{/if}
				</div>
			</aside>
		</div>
	{/if}

	{#if pdfMounted}
		<div class="pp-pdf" hidden={view !== 'pdf'}>
			{#if !guide}
				<p class="pp-sum">{paper.summary}</p>
			{/if}
			<PaperReader url={pdfUrl} title={paper.title} fallbackHref={pdfUrl} />
		</div>
	{/if}
</main>

<PaperDrawer open={drawer === 'notes'} title="Notes" onclose={() => closeDrawer()}>
	<div class="flex h-full flex-col p-3 [&>aside]:flex-1">
		<PaperNotes storageId={pdfUrl} title={paper.title} />
	</div>
</PaperDrawer>

{#if guide}
	<PaperDrawer open={drawer === 'gloss'} title="Glossary" onclose={() => closeDrawer()}>
		<div class="p-4">
			<label class="relative mb-4 block">
				<span class="sr-only">Search the glossary</span>
				<Search
					class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--ink-3)]"
					aria-hidden="true"
				/>
				<input
					type="search"
					bind:value={query}
					placeholder="Search terms"
					class="w-full rounded-full border border-[var(--rule-2)] bg-[var(--paper)] py-2 pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:ring-[var(--ultra)] focus-visible:outline-none"
				/>
			</label>
			<dl class="space-y-3 text-sm">
				{#each shownTerms as t (t.id)}
					<div>
						<dt class="font-mono font-semibold">
							{t.term}{#if t.abbr}<span class="font-normal text-[var(--ink-3)]">
									· {t.abbr}
								</span>{/if}
						</dt>
						<dd class="text-[var(--ink-2)]">{t.definition}</dd>
					</div>
				{:else}
					<p class="text-[var(--ink-3)]">No terms match.</p>
				{/each}
			</dl>
		</div>
	</PaperDrawer>
	<TermTooltip bind:this={tooltip} {guide} skipSymbols={railVisible && view === 'read'} />
{/if}

<style>
	.pp-arx {
		color: inherit;
		text-decoration: none;
		border-bottom: 1px solid var(--rule-2);
	}
	.pp-arx:hover {
		color: var(--ink);
		border-bottom-color: var(--ink);
	}
	.pp-sm {
		display: block;
		font-size: 12px;
		color: var(--ink-3);
	}
	/* prototype layout: rail at the page padding, article centred, rail right */
	:global(.pp-reader) {
		grid-template-columns: 214px minmax(0, 1fr) 260px;
		gap: clamp(28px, 3.4vw, 48px);
		max-width: none;
		margin-inline: 0;
		padding-inline: var(--pad);
		justify-content: stretch;
	}
	:global(.pp-reader > article) {
		min-width: 0;
		max-width: 740px;
		width: 100%;
		margin-inline: auto;
	}
	:global(.pp-reader > .side),
	:global(.pp-reader > .rail) {
		min-width: 0;
	}
	:global(.pp-reader > .rail) {
		display: flex;
		max-height: calc(100vh - 110px);
		overflow-y: auto;
	}
	@media (max-width: 1279px) {
		:global(.pp-reader) {
			grid-template-columns: 214px minmax(0, 1fr);
		}
		:global(.pp-reader > .rail) {
			display: none;
		}
	}
	@media (max-width: 1100px) {
		:global(.pp-reader) {
			grid-template-columns: minmax(0, 1fr);
			gap: 20px;
		}
		:global(.pp-reader > .side) {
			position: static;
			max-height: none;
		}
	}
	:global(.pp-reader .guide :is(pre, table, figure, img, svg, .code-block)) {
		max-width: 100%;
	}
	.pp-reader :global(.dd-row.d2) {
		padding-left: 22px;
	}
	.pp-reader :global(.dd-row[aria-current]) {
		background: var(--peri);
		color: var(--ink);
	}
	.pp-tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
		padding-bottom: 6px;
		font: 400 12px/1 var(--mono);
		color: var(--ink-3);
	}
	.pp-switch {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		cursor: pointer;
	}
	.pp-switch button {
		all: unset;
		box-sizing: border-box;
		position: relative;
		width: 28px;
		height: 16px;
		border-radius: 99px;
		border: 1px solid var(--rule-2);
		background: var(--stone);
		cursor: pointer;
		transition: background-color 0.2s;
	}
	.pp-switch button[aria-checked='true'] {
		background: var(--ink);
		border-color: var(--ink);
	}
	.pp-switch button i {
		position: absolute;
		top: 2px;
		left: 2px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--paper);
		transition: transform 0.2s;
	}
	.pp-switch button[aria-checked='true'] i {
		transform: translateX(12px);
		background: var(--ivory);
	}
	.pp-switch button:focus-visible,
	.pp-pill:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
	}
	.pp-pill {
		all: unset;
		box-sizing: border-box;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 30px;
		padding: 0 12px;
		border: 1px solid var(--rule-2);
		border-radius: 999px;
		background: var(--paper);
		color: var(--ink);
		font: 500 12px/1 var(--mono);
		cursor: pointer;
	}
	.pp-pill:hover,
	.pp-pill[aria-pressed='true'] {
		border-color: var(--ink);
	}
	/* Tailwind's typography plugin also owns .prose; keep the prototype's ink colours. */
	.pp-reader :global(.prose),
	.pp-reader :global(.prose :is(h1, h2, h3, h4, strong, b, dt, th)) {
		color: var(--ink);
	}
	.pp-reader :global(.prose :is(p, li, td)) {
		color: var(--ink);
	}
	.pp-reader :global(.prose :is(a)) {
		color: inherit;
	}
	.ph-ill :global(svg) {
		overflow: visible;
	}
	.pp-pdf {
		max-width: 1180px;
		margin: 0 auto;
		padding: 32px clamp(20px, 3vw, 48px) 80px;
	}
	.pp-sum {
		margin: 0 0 20px;
		color: var(--ink-2);
	}
	.ph :global(.pp-sm) {
		margin-top: 2px;
	}
</style>
