<script lang="ts">
	import { onMount } from 'svelte';
	import { sectionNumbers } from '$processes/papers/numbering';
	import type { GuidePrerequisite, GuideSection } from '$processes/papers/types';

	interface Props {
		slug: string;
		prerequisites: GuidePrerequisite[];
		sections: GuideSection[];
		onstart: () => void;
		onlearn: (sectionId: string | null) => void;
	}

	let { slug, prerequisites, sections, onstart, onlearn }: Props = $props();

	type Choice = 'rev' | 'ctx';
	const OPTIONS: { value: Choice; label: string }[] = [
		{ value: 'rev', label: 'quick revision' },
		{ value: 'ctx', label: 'learn in context' }
	];

	let marks = $state<Record<string, Choice>>({});
	const key = $derived(`trentorch:paper-prereq:v1:${slug}`);
	const marked = $derived(prerequisites.filter((p) => marks[p.id]).length);

	const numbers = $derived(sectionNumbers(sections));
	const sectionInfo = (sectionId: string | null) => {
		if (!sectionId) return null;
		const index = sections.findIndex((s) => s.id === sectionId);
		return index >= 0 ? { index: numbers[index], section: sections[index] } : null;
	};

	onMount(() => {
		try {
			const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
			if (raw && typeof raw === 'object') {
				const next: Record<string, Choice> = {};
				for (const [id, v] of Object.entries(raw)) {
					if (OPTIONS.some((o) => o.value === v)) next[id] = v as Choice;
				}
				marks = next;
			}
		} catch {
			// unreadable saved marks: start fresh
		}
	});

	function choose(id: string, value: Choice) {
		const next = { ...marks };
		if (next[id] === value) delete next[id];
		else next[id] = value;
		marks = next;
		try {
			localStorage.setItem(key, JSON.stringify(next));
		} catch {
			// storage blocked: the marks last for this visit only
		}
	}
</script>

<div class="mx-auto max-w-[640px]">
	<h1 class="mb-2 font-mono text-2xl font-bold tracking-tight sm:text-3xl">
		Before you <i class="font-medium">read</i>
	</h1>
	<p class="mb-6 text-muted-foreground">
		Expand a quick revision or jump into how each concept is used in the paper.
		<span class="font-mono text-sm tabular-nums">{marked} of {prerequisites.length} open</span>
	</p>
	<ul class="space-y-3">
		{#each prerequisites as pre (pre.id)}
			{@const target = sectionInfo(pre.sectionId)}
			<li class="rounded-md border border-border bg-muted p-4">
				<h2 class="mb-3 font-semibold">{pre.title}</h2>
				<div
					class="inline-flex flex-wrap gap-1 rounded-full border border-border p-1"
					role="group"
					aria-label="{pre.title}: review options"
				>
					{#each OPTIONS as opt (opt.value)}
						<button
							type="button"
							aria-pressed={marks[pre.id] === opt.value}
							onclick={() => choose(pre.id, opt.value)}
							class="rounded-full px-3 py-1 font-mono text-xs transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {marks[
								pre.id
							] === opt.value
								? 'bg-primary text-primary-foreground'
								: 'text-muted-foreground hover:text-foreground'}"
						>
							{opt.label}
						</button>
					{/each}
				</div>
				{#if marks[pre.id] === 'rev'}
					<p
						class="mt-3 rounded-md border border-border bg-muted px-3 py-2 text-sm leading-relaxed"
					>
						{pre.revision}
					</p>
				{:else if marks[pre.id] === 'ctx'}
					<div
						class="mt-3 space-y-2.5 rounded-md border border-border bg-muted px-3 py-2.5 text-sm leading-relaxed"
					>
						<p>
							{pre.context ??
								`See how ${pre.title} is derived and applied inside this paper's guided walkthrough.`}
						</p>
						<button
							type="button"
							onclick={() => onlearn(pre.sectionId)}
							class="inline-flex items-center gap-1 font-mono text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
						>
							{#if target}
								Jump to section {target.index}: {target.section.title} →
							{:else}
								Read in Guided read →
							{/if}
						</button>
					</div>
				{/if}
			</li>
		{/each}
	</ul>
	<p class="mt-6">
		<button
			type="button"
			onclick={onstart}
			class="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
		>
			Start reading →
		</button>
	</p>
</div>
