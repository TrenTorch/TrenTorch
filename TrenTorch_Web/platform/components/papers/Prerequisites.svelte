<script lang="ts">
	import { onMount } from 'svelte';
	import { sectionNumbers } from '$processes/papers/numbering';
	import type { GuidePrerequisite, GuideSection } from '$processes/papers/types';

	interface Props {
		slug: string;
		prerequisites: GuidePrerequisite[];
		sections: GuideSection[];
		onlearn: (sectionId: string | null) => void;
	}

	let { slug, prerequisites, sections, onlearn }: Props = $props();

	// "Learn in context" marks a prerequisite you want to meet inside the paper; "got it" marks one
	// you already know. Same storage the old Prerequisites tab used, so saved marks carry over.
	type Choice = 'rev' | 'ctx';
	let marks = $state<Record<string, Choice>>({});
	const key = $derived(`trentorch:paper-prereq:v1:${slug}`);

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
				for (const [id, v] of Object.entries(raw)) if (v === 'rev' || v === 'ctx') next[id] = v;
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

{#each prerequisites as pre (pre.id)}
	{@const target = sectionInfo(pre.sectionId)}
	<div class="pre-row">
		<b>{pre.title}</b>
		<p>{pre.revision}</p>
		<div class="pre-act">
			<button
				type="button"
				class="pre-b"
				aria-pressed={marks[pre.id] === 'rev'}
				onclick={() => choose(pre.id, 'rev')}
			>
				Got it
			</button>
			<button
				type="button"
				class="pre-b"
				aria-pressed={marks[pre.id] === 'ctx'}
				onclick={() => {
					if (marks[pre.id] !== 'ctx') choose(pre.id, 'ctx');
					onlearn(pre.sectionId);
				}}
			>
				{target ? `Learn in context · §${target.index}` : 'Learn in context'} →
			</button>
		</div>
	</div>
{/each}

<style>
	.pre-row p {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.5;
		color: var(--ink-2);
	}
	.pre-act {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 8px;
	}
	.pre-b {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
		padding: 5px 10px;
		border: 1px solid var(--rule-2);
		border-radius: 999px;
		font: 500 11.5px/1.2 var(--mono);
		color: var(--ink-2);
	}
	.pre-b:hover {
		border-color: var(--ink);
		color: var(--ink);
	}
	.pre-b[aria-pressed='true'] {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--ivory);
	}
	.pre-b:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
	}
</style>
