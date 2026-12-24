<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { ArrowUp } from '@lucide/svelte';
	import { copyText } from '$processes/profile/copy-text';
	import type { TheoryPage } from '$processes/dsa-theory/read-theory';

	export interface TheoryNavGroup {
		id: string;
		title: string;
		open?: boolean;
		items: { code: string; label: string; href: string; current?: boolean }[];
	}

	export interface TheoryPagerLink {
		code: string;
		title: string;
		href: string;
	}

	// Shared by the DSA sheet theory pages and the CUDA course chapters.
	let {
		theory,
		backHref,
		backLabel,
		titlePrefix = 'Theory',
		headMeta = '',
		chips = [],
		navLabel = '',
		navCode = '',
		navTitle = '',
		navHeadTitle = '',
		navHeadMeta = '',
		navGroups = [],
		miniMeta = [],
		prereqCards = [],
		prereqTitle = 'Before this chapter',
		prevLink = null,
		nextLink = null,
		meta = '',
		enhance: enhanceFigures = undefined
	}: {
		theory: TheoryPage;
		backHref: string;
		backLabel: string;
		titlePrefix?: string;
		headMeta?: string;
		chips?: { label: string; accent?: boolean }[];
		navLabel?: string;
		navCode?: string;
		navTitle?: string;
		navHeadTitle?: string;
		navHeadMeta?: string;
		navGroups?: TheoryNavGroup[];
		miniMeta?: string[];
		prereqCards?: { id: string; title: string }[];
		prereqTitle?: string;
		prevLink?: TheoryPagerLink | null;
		nextLink?: TheoryPagerLink | null;
		meta?: string;
		enhance?: (root: HTMLElement) => void | (() => void);
	} = $props();

	let content: HTMLElement | undefined = $state();
	let ddEl: HTMLElement | undefined = $state();
	let ddOpen = $state(false);
	let activeId = $state('');
	let showTop = $state(false);

	const norm = (t: string) => t.trim().toLowerCase();
	// The page header already shows the title, so a body that opens with the same h1 drops it
	// before render: no duplicate heading on first paint and only one h1 in the served page.
	const bodyHtml = $derived.by(() => {
		const m = /^\s*<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(theory.html);
		if (!m) return theory.html;
		const text = m[1].replace(/<[^>]*>/g, '').replace(/&amp;/g, '&');
		return norm(text) === norm(theory.title) ? theory.html.slice(m[0].length) : theory.html;
	});
	// The questions the chapter links to inline, gathered once so the page can end with a way into them.
	const practiceLinks = $derived.by(() => {
		// Chapters that already end with their own Practice section (the CUDA course) need no second list.
		if (/<h2[^>]*id="practice"/.test(bodyHtml)) return [];
		const links: { href: string; title: string }[] = [];
		for (const m of bodyHtml.matchAll(/<a\s+href="(\/ide\/[^"?#]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
			const title = m[2]
				.replace(/<[^>]*>/g, '')
				.replace(/&amp;/g, '&')
				.replace(/\s+/g, ' ')
				.trim();
			if (!title || links.some((l) => l.href === m[1])) continue;
			links.push({ href: m[1], title });
		}
		return links;
	});
	const tocItems = $derived(
		theory.toc
			.flatMap((c) => [
				{ id: c.id, title: c.title, isSub: false },
				...c.sections.map((s) => ({ id: s.id, title: s.title, isSub: true }))
			])
			.filter((item, i) => !(i === 0 && norm(item.title) === norm(theory.title)))
	);

	async function toggleDropdown() {
		ddOpen = !ddOpen;
		if (ddOpen) {
			await tick();
			ddEl?.querySelector<HTMLElement>('[aria-current]')?.scrollIntoView({ block: 'center' });
		}
	}

	function watchHeadings(root: HTMLElement) {
		const headings = [...root.querySelectorAll<HTMLElement>('h1[id], h2[id]')];
		const update = () => {
			let current = headings[0]?.id ?? '';
			for (const heading of headings) {
				if (heading.getBoundingClientRect().top <= 120) current = heading.id;
				else break;
			}
			activeId = current;
			showTop = window.scrollY > 600;
		};
		window.addEventListener('scroll', update, { passive: true });
		update();
		return () => window.removeEventListener('scroll', update);
	}

	const LANGUAGES = [
		{ id: 'python', label: 'Python' },
		{ id: 'cpp', label: 'C++' }
	];
	const STORAGE_KEY = 'trentorch-theory-language';

	function enhance(root: HTMLElement) {
		let language = 'python';
		try {
			language = localStorage.getItem(STORAGE_KEY) === 'cpp' ? 'cpp' : 'python';
		} catch {
			// private window or blocked storage
		}
		const groups = [...root.querySelectorAll<HTMLElement>('.code-tabs')];
		const apply = () => {
			for (const group of groups) {
				for (const pre of group.querySelectorAll<HTMLElement>('pre')) {
					const lang = pre.querySelector('code')?.className.includes('language-cpp')
						? 'cpp'
						: 'python';
					pre.hidden = lang !== language;
					if (pre.parentElement?.classList.contains('code-block'))
						pre.parentElement.hidden = pre.hidden;
				}
				for (const button of group.querySelectorAll<HTMLButtonElement>('.code-tab-bar button')) {
					const active = button.dataset.lang === language;
					button.setAttribute('aria-selected', String(active));
					button.classList.toggle('active', active);
				}
			}
		};
		for (const group of groups) {
			const bar = document.createElement('div');
			bar.className = 'code-tab-bar';
			bar.setAttribute('role', 'tablist');
			for (const { id, label } of LANGUAGES) {
				const button = document.createElement('button');
				button.type = 'button';
				button.textContent = label;
				button.dataset.lang = id;
				button.setAttribute('role', 'tab');
				button.addEventListener('click', () => {
					language = id;
					try {
						localStorage.setItem(STORAGE_KEY, id);
					} catch {
						// not persisted
					}
					apply();
				});
				bar.append(button);
			}
			group.prepend(bar);
		}
		apply();
	}

	// The page header already carries the title: drop the body's own leading h1,
	// and mark the "Rule of thumb" paragraph as a pull-quote.
	function tidyBody(root: HTMLElement) {
		const first = root.querySelector('h1');
		if (first && norm(first.textContent ?? '') === norm(theory.title)) first.remove();
		for (const h of root.querySelectorAll<HTMLElement>('h2')) {
			if (norm(h.textContent ?? '') !== 'rule of thumb') continue;
			const next = h.nextElementSibling;
			if (next?.tagName === 'P') next.classList.add('rule-pull');
		}
	}

	function addCopyButtons(root: HTMLElement) {
		for (const pre of root.querySelectorAll<HTMLElement>('pre')) {
			const wrapper = document.createElement('div');
			wrapper.className = 'code-block';
			pre.replaceWith(wrapper);
			wrapper.append(pre);
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'code-copy';
			button.textContent = 'Copy';
			button.setAttribute('aria-label', 'Copy code');
			let timer: ReturnType<typeof setTimeout> | undefined;
			button.addEventListener('click', async () => {
				const ok = await copyText(pre.textContent ?? '');
				button.textContent = ok ? 'Copied' : 'Press Ctrl+C';
				clearTimeout(timer);
				timer = setTimeout(() => (button.textContent = 'Copy'), 2000);
			});
			wrapper.append(button);
		}
	}

	function heatTables(el: HTMLElement) {
		for (const table of el.querySelectorAll('table')) {
			const rows = [...table.querySelectorAll('tbody tr')];
			const vals = rows.map((r) => {
				const last = r.lastElementChild?.textContent ?? '';
				const m = /^[~\s]*([\d.]+)\s*%/.exec(last);
				return m ? parseFloat(m[1]) : NaN;
			});
			if (rows.length < 2 || vals.some(Number.isNaN)) continue;
			const max = Math.max(...vals) || 1;
			rows.forEach((r, i) => {
				for (const td of [...r.children].slice(1)) {
					(td as HTMLElement).dataset.heat = '';
					(td as HTMLElement).style.setProperty('--heat', String(vals[i] / max));
				}
			});
		}
	}

	// The chapter body is swapped in place when you move between chapters, so the figures, code tabs and
	// copy buttons are set up again for each body, not just on the first page load.
	let firstBody = true;
	$effect(() => {
		void bodyHtml;
		const root = content;
		if (!root) return;
		return untrack(() => {
			tidyBody(root);
			heatTables(root);
			addCopyButtons(root);
			enhance(root);
			const stopEnhance = enhanceFigures?.(root);
			const stopWatching = watchHeadings(root);
			if (firstBody && location.hash)
				document.getElementById(location.hash.slice(1))?.scrollIntoView();
			firstBody = false;
			return () => {
				if (typeof stopEnhance === 'function') stopEnhance();
				stopWatching();
			};
		});
	});

	onMount(() => {
		const root = document.documentElement;
		const previousBehavior = root.style.scrollBehavior;
		root.style.scrollBehavior = 'smooth';

		const onDocClick = (e: MouseEvent) => {
			if (ddOpen && ddEl && !ddEl.contains(e.target as Node)) ddOpen = false;
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && ddOpen) ddOpen = false;
		};
		document.addEventListener('click', onDocClick);
		document.addEventListener('keydown', onKey);

		return () => {
			document.removeEventListener('click', onDocClick);
			document.removeEventListener('keydown', onKey);
			root.style.scrollBehavior = previousBehavior;
		};
	});
</script>

<svelte:head>
	<title>{titlePrefix}: {theory.title} · {backLabel} · TrenTorch</title>
</svelte:head>

<main id="main" class="reader theory-reader">
	<aside class="side mini" aria-label="Chapters">
		<span class="label">
			<span class="sq" aria-hidden="true"></span>{navLabel || `Theory · ${backLabel}`}
		</span>

		{#if navGroups.length > 0}
			<div class="navdd" class:open={ddOpen} bind:this={ddEl}>
				<button
					type="button"
					class="dd-btn"
					aria-expanded={ddOpen}
					aria-controls="chList"
					onclick={toggleDropdown}
				>
					<span class="k">{navCode || titlePrefix}</span>
					<span class="t">{navTitle || theory.title}</span>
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
				<div class="dd-panel" id="chList" hidden={!ddOpen}>
					<div class="dd-head">
						<b>{navHeadTitle || backLabel}</b>
						{#if navHeadMeta}<span>{navHeadMeta}</span>{/if}
					</div>
					{#each navGroups as group (group.id)}
						<details class="dd-g" open={group.open}>
							<summary>{group.title}<i>{group.items.length}</i></summary>
							<ol>
								{#each group.items as item (item.href + item.code)}
									<li>
										{#if item.current}
											<span class="dd-row" aria-current="page">
												<i>{item.code}</i><span>{item.label}</span>
											</span>
										{:else}
											<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by caller -->
											<a class="dd-row" href={item.href}>
												<i>{item.code}</i><span>{item.label}</span>
											</a>
										{/if}
									</li>
								{/each}
							</ol>
						</details>
					{/each}
				</div>
			</div>
		{:else}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by caller -->
			<a class="dd-btn" href={backHref} style="text-decoration:none">
				<span class="k">←</span>
				<span class="t">{backLabel}</span>
			</a>
		{/if}

		{#if miniMeta.length > 0}
			<div class="mini-meta">
				{#each miniMeta as m, i (i)}
					<span>{m}</span>
				{/each}
			</div>
		{/if}

		{#if prevLink || nextLink}
			<div class="mini-step">
				{#if prevLink}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by caller -->
					<a href={prevLink.href}><b>← {prevLink.code}</b>{prevLink.title}</a>
				{/if}
				{#if nextLink}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by caller -->
					<a href={nextLink.href}><b>{nextLink.code} →</b>{nextLink.title}</a>
				{/if}
			</div>
		{/if}
	</aside>

	<article>
		<header class="doc-head">
			<span class="label">
				<b>{titlePrefix}</b>{#if headMeta}
					· {headMeta}{:else if meta}
					· {meta}{/if}
			</span>
			<h1>{theory.title}</h1>
			{#if chips.length > 0}
				<div class="doc-meta">
					{#each chips as chip (chip.label)}
						<span class="chip" class:acc={chip.accent}>{chip.label}</span>
					{/each}
				</div>
			{/if}
		</header>

		<div class="theory-body prose" bind:this={content}>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitised with DOMPurify at build time -->
			{@html bodyHtml}
		</div>

		{#if practiceLinks.length > 0}
			<section class="tprac" aria-labelledby="theory-practice-h">
				<h2 id="theory-practice-h">
					Practice
					<small>
						{practiceLinks.length}
						{practiceLinks.length === 1 ? 'problem' : 'problems'}
					</small>
				</h2>
				<ul>
					{#each practiceLinks as link (link.href)}
						<li>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- ide link from the chapter text -->
							<a href={link.href}>
								{link.title}
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if theory.sources.length > 0}
			<section class="sources" aria-labelledby="theory-sources-h">
				<h2 id="theory-sources-h" class="label">Sources</h2>
				<ol>
					{#each theory.sources as src (src.url)}
						<li>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external reference -->
							<a href={src.url} target="_blank" rel="noopener noreferrer">{src.title}</a>
							{#if src.note}<span class="src-note"> {src.note}</span>{/if}
						</li>
					{/each}
				</ol>
			</section>
		{/if}

		{#if prevLink || nextLink}
			<nav class="th-pager" aria-label="Chapters">
				{#if prevLink}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by caller -->
					<a href={prevLink.href}>
						<small>Previous · {prevLink.code}</small>
						<b>{prevLink.title}</b>
					</a>
				{:else}
					<span></span>
				{/if}
				{#if nextLink}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by caller -->
					<a href={nextLink.href}>
						<small>Next · {nextLink.code}</small>
						<b>{nextLink.title}</b>
					</a>
				{/if}
			</nav>
		{/if}
	</article>

	<aside class="rail">
		{#if tocItems.length > 0}
			<nav class="toc" aria-label="On this page">
				<h4 class="label">On this page</h4>
				<ol>
					{#each tocItems as item (item.id)}
						<li class:d2={item.isSub}>
							<a href="#{item.id}" class:on={activeId === item.id}>{item.title}</a>
						</li>
					{/each}
				</ol>
			</nav>
		{/if}
		{#if prereqCards.length > 0}
			<div class="meta-card">
				<span class="label">{prereqTitle}</span>
				<dl>
					{#each prereqCards as p (p.id)}
						<dt>{p.id}</dt>
						<dd>{p.title}</dd>
					{/each}
				</dl>
			</div>
		{/if}
	</aside>
</main>

{#if showTop}
	<button
		type="button"
		class="fixed right-6 bottom-6 z-40 flex size-10 items-center justify-center rounded-full border border-rule-2 bg-paper text-ink shadow-md hover:border-ink"
		aria-label="Go to top"
		onclick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
	>
		<ArrowUp class="size-5" />
	</button>
{/if}

<style>
	.theory-body {
		--tok-keyword: #b3261e;
		--tok-string: #8a5a00;
		--tok-number: #b4501f;
		--tok-comment: #7a7b85;
		--tok-type: #1f7a6d;
		--tok-name: var(--ink);
		--tok-operator: var(--ink-3);
		--tw-prose-body: var(--ink-2);
		--tw-prose-headings: var(--ink);
		--tw-prose-lead: var(--ink-2);
		--tw-prose-links: var(--ink);
		--tw-prose-bold: var(--ink);
		--tw-prose-counters: var(--ink-3);
		--tw-prose-bullets: var(--ink-3);
		--tw-prose-hr: var(--rule);
		--tw-prose-quotes: var(--ink);
		--tw-prose-quote-borders: var(--ultra);
		--tw-prose-captions: var(--ink-3);
		--tw-prose-code: var(--ink);
		--tw-prose-pre-code: var(--code-ink);
		--tw-prose-pre-bg: var(--code-bg);
		--tw-prose-th-borders: var(--ink);
		--tw-prose-td-borders: var(--rule);
		--code-bg: var(--stone);
		--code-ink: var(--ink);
		--code-btn: var(--paper);
	}
	:global(html[data-theme='dark']) .theory-body {
		--tok-keyword: #f1c3c3;
		--tok-string: #e6c07b;
		--tok-number: #f0a58a;
		--tok-comment: #8b8d9e;
		--tok-type: #8fd3c8;
		--tok-name: #ffffff;
		--tok-operator: #a3a2a8;
		--code-bg: var(--night);
		--code-ink: var(--night-ink);
		--code-btn: var(--night-2);
	}
	/* prototype layout: rail at the page padding, article centred, rail right */
	:global(.theory-reader) {
		grid-template-columns: 214px minmax(0, 1fr) 260px;
		gap: clamp(28px, 3.4vw, 48px);
		max-width: none;
		margin-inline: 0;
		padding-inline: var(--pad);
		justify-content: stretch;
	}
	:global(.theory-reader > article) {
		min-width: 0;
		max-width: 740px;
		width: 100%;
		margin-inline: auto;
	}
	:global(.theory-reader > .side),
	:global(.theory-reader > .rail) {
		min-width: 0;
	}
	:global(.theory-reader > .rail) {
		display: flex;
		max-height: calc(100vh - 110px);
		overflow-y: auto;
	}
	@media (max-width: 1279px) {
		:global(.theory-reader) {
			grid-template-columns: 214px minmax(0, 1fr);
		}
		:global(.theory-reader > .rail) {
			display: none;
		}
	}
	@media (max-width: 1100px) {
		:global(.theory-reader) {
			grid-template-columns: minmax(0, 1fr);
			gap: 20px;
		}
		:global(.theory-reader > .side) {
			position: static;
			max-height: none;
		}
	}
	:global(.theory-body :is(pre, table, figure, img, svg, .code-block)) {
		max-width: 100%;
	}

	:global(.theory-body td[data-heat]) {
		background: color-mix(in srgb, var(--ultra) calc(var(--heat) * 17%), transparent);
	}
	:global(html[data-theme='dark'] .theory-body td[data-heat]) {
		background: color-mix(in srgb, var(--ultra) calc(var(--heat) * 7%), transparent);
	}
	.theory-body :global(.rule-pull) {
		margin: 6px 0 26px;
		padding: 20px 26px;
		border-left: 3px solid var(--ultra);
		background: var(--paper);
		border-radius: 0 10px 10px 0;
		font: italic 400 26px/1.25 var(--serif);
		color: var(--ink);
		max-width: none;
	}
	.theory-body :global(.rule-pull strong) {
		font-weight: 400;
	}
	.theory-body :global(.rule-pull code) {
		font-style: normal;
	}
	.theory-body :global(h1) {
		font-size: clamp(28px, 3vw, 38px);
		letter-spacing: -0.03em;
		line-height: 1.1;
		margin: 40px 0 14px;
	}
	.theory-body :global(code::before),
	.theory-body :global(code::after) {
		content: none;
	}
	.theory-body :global(h2) {
		letter-spacing: -0.02em;
	}
	.theory-body :global(img),
	.theory-body :global(svg) {
		max-width: 100%;
	}
	.theory-body :global(.tok-keyword),
	.theory-body :global(.tok-controlKeyword),
	.theory-body :global(.tok-definitionKeyword),
	.theory-body :global(.tok-moduleKeyword),
	.theory-body :global(.tok-operatorKeyword) {
		color: var(--tok-keyword);
	}
	.theory-body :global(.tok-string),
	.theory-body :global(.tok-string2) {
		color: var(--tok-string);
	}
	.theory-body :global(.tok-number),
	.theory-body :global(.tok-bool),
	.theory-body :global(.tok-atom) {
		color: var(--tok-number);
	}
	.theory-body :global(.tok-comment),
	.theory-body :global(.tok-lineComment),
	.theory-body :global(.tok-blockComment) {
		color: var(--tok-comment);
		font-style: italic;
	}
	.theory-body :global(.tok-typeName),
	.theory-body :global(.tok-type),
	.theory-body :global(.tok-className),
	.theory-body :global(.tok-namespace) {
		color: var(--tok-type);
	}
	.theory-body :global(.tok-definition),
	.theory-body :global(.tok-variableName.tok-function),
	.theory-body :global(.tok-propertyName),
	.theory-body :global(.tok-macroName) {
		color: var(--tok-name);
	}
	.theory-body :global(.tok-operator),
	.theory-body :global(.tok-punctuation) {
		color: var(--tok-operator);
	}

	.theory-body :global(pre),
	.theory-body :global(code) {
		font-family: var(--mono);
	}
	.theory-body :global(.code-block) {
		position: relative;
		margin: 16px 0 22px;
		border-radius: 10px;
		background: var(--code-bg);
		color: var(--code-ink);
		border: 1px solid var(--rule);
		overflow: hidden;
	}
	.theory-body :global(.code-block pre) {
		margin: 0;
		padding: 18px 20px;
		overflow-x: auto;
		font: 400 14px/1.65 var(--mono);
		background: transparent;
	}
	.theory-body :global(.code-block pre code) {
		background: transparent;
		padding: 0;
		border: 0;
		color: inherit;
	}
	.theory-body :global(.code-copy) {
		position: absolute;
		top: 8px;
		right: 8px;
		padding: 5px 10px;
		border-radius: 6px;
		font: 500 11px/1 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
		background: var(--code-btn);
		border: 1px solid var(--rule);
		cursor: pointer;
	}
	.theory-body :global(.code-copy:hover),
	.theory-body :global(.code-copy:focus-visible) {
		color: var(--ink);
	}
	.theory-body :global(.code-tab-bar) {
		display: inline-flex;
		gap: 4px;
		padding: 4px;
		margin-bottom: 6px;
		background: var(--stone);
		border-radius: 999px;
	}
	.theory-body :global(.code-tab-bar button) {
		padding: 4px 12px;
		border-radius: 999px;
		font: 500 12px/1 var(--mono);
		color: var(--ink-2);
		border: 0;
		background: transparent;
		cursor: pointer;
	}
	.theory-body :global(.code-tab-bar button.active) {
		background: var(--paper);
		color: var(--ink);
		box-shadow: 0 0 0 1px var(--rule);
	}
	.theory-body :global(h1),
	.theory-body :global(h2),
	.theory-body :global(h3) {
		scroll-margin-top: 84px;
	}
	.theory-body :global(.katex-display) {
		overflow-x: auto;
		overflow-y: hidden;
		margin: 18px 0 22px;
		padding: 20px 22px;
		border: 1px solid var(--rule);
		border-radius: 10px;
		background: var(--paper);
	}
	.theory-body :global(table) {
		width: 100%;
		display: block;
		max-width: 100%;
		overflow-x: auto;
		border-collapse: collapse;
		margin: 12px 0 22px;
		font-size: 15px;
		line-height: 1.45;
	}
	.theory-body :global(th) {
		font: 500 11px/1.3 var(--mono);
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: var(--ink-3);
		text-align: left;
		padding: 10px 14px 10px 0;
		border-bottom: 1px solid var(--ink);
	}
	.theory-body :global(td) {
		padding: 11px 14px 11px 0;
		border-bottom: 1px solid var(--rule);
		vertical-align: top;
	}
	.theory-body :global(.coming-soon) {
		margin: 18px 0;
		padding: 14px 18px;
		border: 1px dashed var(--rule-2);
		border-radius: 10px;
		background: var(--paper);
	}
	.theory-body :global(.coming-soon .cs-head) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.theory-body :global(.coming-soon .cs-badge) {
		font: 500 11px/1 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		padding: 4px 8px;
		border: 1px solid var(--rule);
		border-radius: 999px;
		color: var(--ink-3);
	}
	.theory-body :global(.coming-soon p) {
		margin: 6px 0 0;
		color: var(--ink-2);
		font-size: 14.5px;
	}
	.theory-body :global(details.answers) {
		margin: 16px 0;
		padding: 10px 16px;
		border: 1px solid var(--rule);
		border-radius: 10px;
		background: var(--paper);
	}
	.theory-body :global(details.answers > summary) {
		cursor: pointer;
		font-weight: 600;
	}
	.theory-body :global(details.answers[open] > summary) {
		margin-bottom: 8px;
	}
	.theory-body :global(.cuda-fig) {
		margin: 22px 0 26px;
		border: 1px solid var(--rule);
		border-radius: 12px;
		background: var(--paper);
		overflow: hidden;
	}
	.theory-body :global(.cuda-fig svg) {
		display: block;
		width: 100%;
		height: auto;
	}
	.theory-body :global(.cuda-fig figcaption) {
		margin: 0;
		padding: 10px 16px;
		border-top: 1px solid var(--rule);
		font-size: 13.5px;
		color: var(--ink-3);
	}
	.theory-body :global(.cuda-viz) {
		margin: 22px 0 26px;
		border: 1px solid var(--rule-2);
		border-radius: 14px;
		background: var(--paper);
		overflow: hidden;
		min-height: 3rem;
		max-width: 100%;
	}
	.theory-body :global(.cuda-viz .viz-pending) {
		padding: 16px 18px;
		font-size: 14px;
		color: var(--ink-3);
	}
	.theory-body :global(.g1-card) {
		margin: 16px 0;
		padding: 14px 18px;
		border: 1px solid var(--rule);
		border-radius: 10px;
		background: var(--paper);
	}
	.theory-body :global(.g1-card > p:first-child) {
		margin-top: 4px;
	}
</style>
