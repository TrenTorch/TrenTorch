<script lang="ts">
	import { X } from '@lucide/svelte';
	import type { Snippet } from 'svelte';

	interface Props {
		open: boolean;
		title: string;
		onclose: () => void;
		children: Snippet;
	}

	let { open, title, onclose, children }: Props = $props();
	let closeButton: HTMLButtonElement | undefined;

	// Focus moves in when the drawer opens; the owner returns it to the trigger on close.
	$effect(() => {
		if (open) closeButton?.focus();
	});
</script>

<aside
	class="fixed top-0 right-0 bottom-0 z-[60] flex w-[340px] max-w-[92vw] flex-col border-l border-[var(--rule)] bg-[var(--ivory)] text-[var(--ink)] shadow-xl transition-transform duration-200 motion-reduce:transition-none {open
		? 'translate-x-0'
		: 'translate-x-full'}"
	aria-label={title}
	aria-hidden={!open}
	inert={!open}
>
	<div class="flex items-center justify-between border-b border-[var(--rule)] px-4 py-3">
		<h2 class="font-mono text-sm font-semibold">{title}</h2>
		<button
			bind:this={closeButton}
			type="button"
			onclick={onclose}
			aria-label="Close {title}"
			class="grid size-8 place-items-center rounded-full text-[var(--ink-3)] hover:text-[var(--ink)] focus-visible:ring-2 focus-visible:ring-[var(--ultra)] focus-visible:outline-none"
		>
			<X class="size-4" aria-hidden="true" />
		</button>
	</div>
	<div class="min-h-0 flex-1 overflow-y-auto">
		{@render children()}
	</div>
</aside>
