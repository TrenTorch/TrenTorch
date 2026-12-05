<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { ArrowLeft, BookOpen, PenLine, Search } from '@lucide/svelte';
	import 'katex/dist/katex.min.css';
	import SEO from '$components/SEO.svelte';
	import PaperReader from '$components/PaperReader.svelte';
	import PaperNotes from '$components/PaperNotes.svelte';
	import { recent } from '$processes/progress-tracking/recent.svelte';
	import { withSiteName } from '$processes/seo/with-site-name';
	import type { RenderedGuide } from '$processes/papers/render-guide';
	import type { Paper } from '$processes/papers/types';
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

	type Tab = 'read' | 'prereq' | 'pdf' | 'code';
	type DrawerName = 'gloss' | 'notes';

	const guide = $derived(paper.guide);
	const pdfUrl = $derived(`https://arxiv.org/pdf/${paper.arxivId}`);
	const tabs = $derived<{ id: Exclude<Tab, 'code'>; label: string }[]>(
		guide
			? [
					{ id: 'read', label: 'Guided read' },
					{ id: 'prereq', label: 'Prerequisites' },
					{ id: 'pdf', label: 'Original PDF' }
				]
			: [{ id: 'pdf', label: 'Original PDF' }]
	);

	// Remembered for the green dot on the Papers page.
	$effect(() => recent.note('paper', paper.slug));

	let tab = $state<Tab>(untrack(() => (paper.guide ? 'read' : 'pdf')));
	// The PDF viewer mounts the first time it is shown, then stays mounted so its state survives.
	let pdfMounted = $state(untrack(() => !paper.guide));
	$effect(() => {
		if (tab === 'pdf') pdfMounted = true;
	});

	function setTab(next: Tab, scroll = true) {
		if (next === tab) return;
		tab = next;
		closeDrawer(false);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- only the query string changes
		replaceState(`?tab=${next}`, {});
		if (scroll) window.scrollTo({ top: 0 });
	}

	async function learnInContext(sectionId: string | null) {
		setTab('read', !sectionId);
		if (!sectionId) return;
		await tick();
		document
			.getElementById(`s-${sectionId}`)
			?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	// The tab lives in the URL; /papers/[slug] is prerendered, so it is read after mount.
	onMount(() => {
		const wanted = new URLSearchParams(window.location.search).get('tab');
		if (wanted === 'code' || tabs.some((t) => t.id === wanted)) tab = wanted as Tab;
		try {
			hints = JSON.parse(localStorage.getItem('trentorch:paper-hints:v1') ?? 'true') !== false;
		} catch {
			// keep the default
		}
	});

	let hints = $state(true);
	function setHints(value: boolean) {
		hints = value;
		try {
			localStorage.setItem('trentorch:paper-hints:v1', JSON.stringify(value));
		} catch {
			// storage blocked: the choice lasts for this visit only
		}
	}

	// Drawers: one at a time.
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
		if (drawer) closeDrawer();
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

	const showTitle = $derived(tab !== 'read');
	const pill =
		'inline-flex h-8 items-center gap-1.5 rounded-full border border-primary px-3 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none';
</script>

<svelte:window onkeydown={onKeydown} />

<SEO
	title={withSiteName(paper.title)}
	description={guide?.summary ?? paper.summary}
	path={`/papers/${paper.slug}`}
	type="article"
/>

<nav
	class="sticky top-14 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/70"
	aria-label="Paper sections"
>
	<div class="mx-auto flex max-w-[1180px] items-center gap-3 px-4 py-2 md:px-6">
		<a
			href={resolve('/papers/[slug]', { slug: topic.slug })}
			aria-label="Back to {topic.title}"
			class="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
		>
			<ArrowLeft class="size-4" aria-hidden="true" />
		</a>
		<div role="tablist" aria-label="Paper views" class="flex min-w-0 gap-1 overflow-x-auto">
			{#each tabs as t (t.id)}
				<button
					type="button"
					role="tab"
					aria-selected={tab === t.id}
					onclick={() => setTab(t.id)}
					class="shrink-0 rounded-full px-3 py-1.5 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {tab ===
					t.id
						? 'bg-secondary text-foreground'
						: 'text-muted-foreground hover:text-foreground'}"
				>
					{t.label}
				</button>
			{/each}
		</div>
		{#if showTitle}
			<span class="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground min-[900px]:block">
				{paper.title}
			</span>
		{/if}
		<div class="ml-auto flex shrink-0 items-center gap-2">
			{#if guide}
				<button
					bind:this={glossButton}
					type="button"
					aria-pressed={drawer === 'gloss'}
					aria-label="Glossary"
					onclick={() => toggleDrawer('gloss')}
					class="{pill} {drawer === 'gloss'
						? 'bg-primary text-primary-foreground'
						: 'text-primary'}"
				>
					<BookOpen class="size-4" aria-hidden="true" />
					<span class="hidden min-[600px]:inline">Glossary</span>
				</button>
			{/if}
			<button
				bind:this={notesButton}
				type="button"
				aria-pressed={drawer === 'notes'}
				aria-label="Notes"
				onclick={() => toggleDrawer('notes')}
				class="{pill} {drawer === 'notes' ? 'bg-primary text-primary-foreground' : 'text-primary'}"
			>
				<PenLine class="size-4" aria-hidden="true" />
				<span class="hidden min-[600px]:inline">Notes</span>
			</button>
			<button
				type="button"
				onclick={() => setTab('code')}
				class="{pill} bg-primary text-primary-foreground hover:opacity-90"
			>
				Code the paper
			</button>
		</div>
	</div>
</nav>

<main class="mx-auto w-full max-w-[1180px] px-4 py-8 pb-20 md:px-6">
	{#if guide && rendered && tab === 'read'}
		<GuidedRead {paper} {guide} {rendered} {hints} onhints={setHints} />
	{:else if guide && tab === 'prereq'}
		<Prerequisites
			slug={paper.slug}
			prerequisites={guide.prerequisites}
			sections={guide.sections}
			onstart={() => setTab('read')}
			onlearn={learnInContext}
		/>
	{:else if tab === 'code'}
		<section class="mx-auto max-w-2xl">
			<p class="mb-6 text-center text-sm text-muted-foreground">
				The core ideas of this paper, split into {paper.implementations.length} implementation exercises.
			</p>
			<ol class="flex flex-col gap-3">
				{#each paper.implementations as impl, index (impl.slug)}
					<li>
						<a
							href={resolve('/ide/[id]', { id: impl.slug })}
							class="bg-card flex items-center gap-4 rounded-xl border border-border p-4 transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
						>
							<span class="font-mono text-sm text-muted-foreground">{index + 1}</span>
							<span class="flex-1 font-medium">{impl.title}</span>
							<span class="font-mono text-xs text-muted-foreground">{impl.difficulty}</span>
						</a>
					</li>
				{/each}
			</ol>
		</section>
	{/if}

	{#if pdfMounted}
		<div hidden={tab !== 'pdf'}>
			{#if !guide}
				<header class="mb-6">
					<h1 class="mb-1 text-2xl font-bold tracking-tight">{paper.title}</h1>
					<p class="text-sm text-muted-foreground">{paper.authors} · {paper.year}</p>
					<p class="mt-2 text-muted-foreground">{paper.summary}</p>
				</header>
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
					class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
					aria-hidden="true"
				/>
				<input
					type="search"
					bind:value={query}
					placeholder="Search terms"
					class="w-full rounded-full border border-border bg-background py-2 pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
				/>
			</label>
			<dl class="space-y-3 text-sm">
				{#each shownTerms as t (t.id)}
					<div>
						<dt class="font-mono font-semibold">
							{t.term}{#if t.abbr}<span class="font-normal text-muted-foreground">
									· {t.abbr}</span
								>{/if}
						</dt>
						<dd class="text-muted-foreground">{t.definition}</dd>
					</div>
				{:else}
					<p class="text-muted-foreground">No terms match.</p>
				{/each}
			</dl>
		</div>
	</PaperDrawer>
	<TermTooltip bind:this={tooltip} {guide} />
{/if}
