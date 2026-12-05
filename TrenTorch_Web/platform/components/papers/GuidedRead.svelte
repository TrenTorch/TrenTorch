<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { ChevronRight, PanelLeftClose, PanelLeftOpen } from '@lucide/svelte';
	import type { RenderedGuide } from '$processes/papers/render-guide';
	import type { Paper, PaperGuide } from '$processes/papers/types';
	import GuideBlocks from './GuideBlocks.svelte';

	interface Props {
		paper: Paper;
		guide: PaperGuide;
		rendered: RenderedGuide;
		hints: boolean;
		onhints: (value: boolean) => void;
	}

	let { paper, guide, rendered, hints, onhints }: Props = $props();

	let active = $state('');
	const current = $derived(active || rendered.sections[0]?.id);

	const STORAGE_KEY = 'trentorch:paper-outline:v1';
	let collapsed = $state(false);
	let manual = $state<Record<string, 'open' | 'closed'>>({});

	// Each depth-2 section belongs to the depth-1 section before it.
	const parentOf = $derived.by(() => {
		const map: Record<string, string> = {};
		let top = '';
		for (const s of rendered.sections) {
			if (s.depth === 2) map[s.id] = top;
			else top = s.id;
		}
		return map;
	});
	const childIds = $derived(Object.values(parentOf));
	const activeGroup = $derived(parentOf[current ?? ''] ?? current ?? '');

	function isOpen(id: string) {
		const m = manual[id];
		return m ? m === 'open' : id === activeGroup;
	}
	function toggleGroup(id: string) {
		manual[id] = isOpen(id) ? 'closed' : 'open';
	}
	function setCollapsed(value: boolean) {
		collapsed = value;
		try {
			localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
		} catch {
			/* storage unavailable */
		}
	}

	// When scroll moves into another group, forget manual closes so the new group can open.
	$effect(() => {
		void activeGroup;
		untrack(() => {
			for (const id of Object.keys(manual)) if (manual[id] === 'closed') delete manual[id];
		});
	});

	onMount(() => {
		try {
			collapsed = localStorage.getItem(STORAGE_KEY) === '1';
		} catch {
			/* storage unavailable */
		}
		const observer = new IntersectionObserver(
			(entries) => {
				for (const e of entries) if (e.isIntersecting) active = e.target.id.replace(/^s-/, '');
			},
			{ rootMargin: '-20% 0px -65% 0px' }
		);
		for (const el of document.querySelectorAll('[data-section]')) observer.observe(el);
		return () => observer.disconnect();
	});
</script>

<div class="guide-wrap" class:outline-open={!collapsed}>
	{#if collapsed}
		<button
			type="button"
			onclick={() => setCollapsed(false)}
			aria-label="Show outline"
			aria-expanded="false"
			aria-controls="paper-outline"
			class="bg-card fixed top-32 left-6 z-30 hidden size-9 place-items-center rounded-md border border-border text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none min-[900px]:grid"
		>
			<PanelLeftOpen class="size-4" aria-hidden="true" />
		</button>
	{:else}
		<aside
			id="paper-outline"
			class="fixed top-32 left-6 z-30 hidden max-h-[calc(100vh-9rem)] w-52 overflow-y-auto outline min-[900px]:block min-[1100px]:w-60"
			aria-label="On this page"
		>
			<div class="mb-2 flex items-center justify-between">
				<p class="font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
					On this page
				</p>
				<button
					type="button"
					onclick={() => setCollapsed(true)}
					aria-label="Hide outline"
					aria-expanded="true"
					aria-controls="paper-outline"
					class="grid size-7 place-items-center rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
				>
					<PanelLeftClose class="size-4" aria-hidden="true" />
				</button>
			</div>
			<nav class="flex flex-col text-sm">
				{#each rendered.sections as section (section.id)}
					{#if section.depth === 1 || isOpen(parentOf[section.id])}
						{@const isCurrent = current === section.id}
						<div class="flex items-stretch">
							{#if section.depth === 1}
								{#if childIds.includes(section.id)}
									<button
										type="button"
										onclick={() => toggleGroup(section.id)}
										aria-expanded={isOpen(section.id)}
										aria-controls="outline-sub-{section.id}"
										aria-label="Show subsections of {section.title}"
										class="grid w-5 shrink-0 place-items-center text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
									>
										<ChevronRight
											class="size-3.5 motion-safe:transition-transform {isOpen(section.id)
												? 'rotate-90'
												: ''}"
											aria-hidden="true"
										/>
									</button>
								{:else}
									<span class="w-5 shrink-0"></span>
								{/if}
							{:else}
								<span class="w-9 shrink-0" id="outline-sub-{section.id}"></span>
							{/if}
							<a
								href="#s-{section.id}"
								aria-current={isCurrent ? 'location' : undefined}
								class="min-w-0 flex-1 border-l-2 py-1 pl-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {section.depth ===
								2
									? 'text-xs'
									: ''} {isCurrent
									? 'border-primary text-foreground'
									: 'border-transparent text-muted-foreground hover:text-foreground'}"
							>
								{section.number}. {section.title}
							</a>
						</div>
					{/if}
				{/each}
			</nav>
			<label class="mt-5 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
				<button
					type="button"
					role="switch"
					aria-checked={hints}
					aria-label="Underline hard terms"
					onclick={() => onhints(!hints)}
					class="relative h-4 w-7 shrink-0 rounded-full border border-border transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {hints
						? 'bg-primary'
						: 'bg-secondary'}"
				>
					<span
						class="absolute top-0.5 left-0.5 size-2.5 rounded-full bg-white transition-transform {hints
							? 'translate-x-3'
							: ''}"
					></span>
				</button>
				Term hints
			</label>
		</aside>
	{/if}

	<article
		class="guide mx-auto max-w-[680px] min-w-0 text-base leading-[1.8]"
		class:nohint={!hints}
	>
		<header class="mb-8">
			<h1 class="font-mono text-2xl leading-tight font-bold tracking-tight sm:text-3xl">
				{paper.title}
			</h1>
		</header>

		{#each rendered.sections as section (section.id)}
			<section
				id="s-{section.id}"
				data-section
				class="scroll-mt-32 {section.depth === 2
					? 'pt-2 pb-5'
					: 'border-t border-border py-6 first:border-t-0'}"
			>
				<svelte:element
					this={section.depth === 2 ? 'h3' : 'h2'}
					class="mb-3 flex flex-wrap items-baseline gap-x-3 font-mono font-semibold tracking-tight {section.depth ===
					2
						? 'text-lg'
						: 'text-xl'}"
				>
					<span class="text-primary tabular-nums">{section.number}</span>
					<span>{section.title}</span>
					{#if section.ref}
						<span class="text-xs font-normal text-muted-foreground">{section.ref}</span>
					{/if}
				</svelte:element>
				{#if section.simple}
					<p class="mb-5 text-[1.0625rem] leading-[1.7] text-muted-foreground">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- escaped at build time by render-guide.ts -->
						{@html section.simple}
					</p>
				{/if}
				<GuideBlocks
					blocks={section.blocks}
					{guide}
					equations={rendered.equations}
					symbols={rendered.symbols}
				/>
				{#if section.terms.length}
					<details class="disclosure mt-3">
						<summary>Terms in this section ({section.terms.length})</summary>
						<dl class="mt-2 space-y-1.5 text-sm">
							{#each section.terms as id (id)}
								<div>
									<dt class="inline font-semibold">{guide.glossary[id].term}</dt>
									<dd class="inline text-muted-foreground">
										{guide.glossary[id].definition}
									</dd>
								</div>
							{/each}
						</dl>
					</details>
				{/if}
			</section>
		{/each}
	</article>
</div>

<style>
	/* Keep the article centred, but nudge it right just enough to clear the fixed outline. */
	@media (min-width: 900px) {
		.guide-wrap.outline-open {
			padding-left: max(0px, calc(14.5rem - (100vw - 680px) / 2));
		}
	}
	@media (min-width: 1100px) {
		.guide-wrap.outline-open {
			padding-left: max(0px, calc(16.5rem - (100vw - 680px) / 2));
		}
	}
	.guide :global(.g) {
		cursor: help;
		text-decoration: underline dotted;
		text-decoration-color: var(--muted-foreground);
		text-underline-offset: 4px;
	}
	.guide.nohint :global(.g) {
		text-decoration: none;
	}
	.guide :global(.g:focus-visible),
	.guide :global([class*='s-']:focus-visible) {
		outline: 2px solid var(--primary);
		outline-offset: 2px;
		border-radius: 3px;
	}
	.guide :global(.katex [class*='s-']) {
		cursor: help;
	}
	.disclosure > summary {
		cursor: pointer;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--muted-foreground);
	}
	.disclosure > summary:hover {
		color: var(--foreground);
	}
	.disclosure > summary:focus-visible {
		outline: 2px solid var(--primary);
		outline-offset: 2px;
	}
</style>
