<script lang="ts">
	import * as Dialog from '$components/ui/dialog';
	import AuthPanel from './AuthPanel.svelte';
	import { signInPrompt } from '$processes/auth/sign-in-prompt.svelte';
	import { session } from '$processes/auth/session.svelte';
	import { clearAfterSignInDestination } from '$processes/auth/after-sign-in-destination';

	// Signing in (any method) fires onAuthStateChange, which updates
	// session.user -- close the prompt the moment that happens instead of
	// making the student close it themselves after it already did its job.
	$effect(() => {
		if (session.user && signInPrompt.isOpen) {
			signInPrompt.close();
		}
	});

	const copy = {
		run: {
			title: 'Sign in to run your code',
			description:
				'Running and submitting solutions needs an account, so your progress can actually be saved.'
		},
		browse: {
			title: 'Sign in to continue',
			description:
				'Module and the Problem of the Day need a free account, so your progress can actually be saved.'
		},
		header: {
			title: 'Sign in to TrenTorch',
			description: 'A free account saves your progress, so you can pick up where you left off.'
		}
	};
	const text = $derived(copy[signInPrompt.reason]);

	// Dismissed without signing in: forget where they were headed, so a
	// later, unrelated sign-in does not jump them to an old destination.
	function onOpenChange(open: boolean) {
		if (!open && !session.user) clearAfterSignInDestination();
	}
</script>

<Dialog.Root bind:open={signInPrompt.isOpen} {onOpenChange}>
	<Dialog.Content class="max-w-[26rem] gap-0 rounded-2xl p-8 shadow-2xl sm:p-9">
		<div
			class="mb-5 flex items-center gap-2 text-[11px] font-medium tracking-widest text-muted-foreground uppercase"
		>
			<span class="size-1.5 bg-[var(--ultra,#d11f1f)]" aria-hidden="true"></span>
			TrenTorch
		</div>
		<Dialog.Title class="text-2xl leading-tight font-semibold tracking-tight text-balance">
			{text.title}
		</Dialog.Title>
		<Dialog.Description class="mt-2 mb-7 text-sm leading-relaxed text-pretty">
			{text.description}
		</Dialog.Description>
		<AuthPanel />
		<p class="mt-6 text-center text-xs text-muted-foreground">Free, no card needed.</p>
	</Dialog.Content>
</Dialog.Root>
