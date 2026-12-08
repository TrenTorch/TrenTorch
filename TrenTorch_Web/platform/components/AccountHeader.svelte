<script lang="ts">
	import { Check, LogOut, Share2 } from '@lucide/svelte';
	import * as Avatar from '$components/ui/avatar';
	import { session, signOut } from '$processes/auth/session.svelte';
	import { signInPrompt } from '$processes/auth/sign-in-prompt.svelte';
	import { copyText } from '$processes/profile/copy-text';
	import { loadProfile } from '$processes/profile/profile-store';
	import { profileState } from '$processes/profile/profile-state.svelte';
	import type { ViewedProfile } from '$processes/profile/public-profile';

	// `viewed` makes it read-only for someone else's public profile.
	// `onedit` (own account only) opens the profile form.
	let { viewed, onedit }: { viewed?: ViewedProfile; onedit?: () => void } = $props();

	const profile = $derived(viewed?.profile ?? profileState.data);

	$effect(() => {
		const id = session.user?.id;
		if (viewed || !id || profileState.data) return;
		loadProfile(id).then((loaded) => {
			if (loaded && !profileState.data && session.user?.id === id) profileState.set(loaded);
		});
	});

	const signedIn = $derived(viewed !== undefined || session.user !== null);
	const own = $derived(viewed === undefined && session.user !== null);
	const name = $derived(
		profile?.displayName ||
			(viewed ? `@${profile?.username}` : session.user?.user_metadata?.full_name) ||
			'Student'
	);
	const avatarUrl = $derived(
		viewed ? viewed.avatarUrl : (session.user?.user_metadata?.avatar_url as string | undefined)
	);
	const initials = $derived(
		name
			.split(' ')
			.map((part: string) => part[0])
			.join('')
			.slice(0, 2)
			.toUpperCase()
	);
	const subtitle = $derived(
		[profile?.jobTitle, profile?.organization].filter(Boolean).join(' at ') ||
			profile?.location ||
			''
	);
	const shareUrl = $derived(
		profile?.username && typeof window !== 'undefined'
			? `${window.location.origin}/accounts/@${profile.username}`
			: ''
	);
	let copyState = $state<'idle' | 'copied' | 'failed'>('idle');
	let copyTimer: ReturnType<typeof setTimeout> | undefined;
	async function copyShareLink() {
		clearTimeout(copyTimer);
		copyState = (await copyText(shareUrl)) ? 'copied' : 'failed';
		if (copyState === 'copied') copyTimer = setTimeout(() => (copyState = 'idle'), 2000);
	}

	const links = $derived(
		profile
			? [
					{ label: 'X', href: profile.xUrl },
					{ label: 'LinkedIn', href: profile.linkedinUrl },
					{ label: 'Scholar', href: profile.scholarUrl },
					{ label: 'GitHub', href: profile.githubUrl },
					{ label: 'Website', href: profile.websiteUrl }
				].filter((link) => link.href)
			: []
	);
</script>

{#if signedIn}
	<div class="flex flex-wrap items-center gap-x-5 gap-y-4">
		<Avatar.Root class="size-16 rounded-full after:rounded-full">
			{#if avatarUrl}
				<Avatar.Image src={avatarUrl} alt="" class="rounded-full" />
			{/if}
			<Avatar.Fallback class="rounded-full font-mono text-lg">{initials}</Avatar.Fallback>
		</Avatar.Root>
		<div class="min-w-0 flex-1">
			<p class="truncate font-serif text-3xl leading-tight tracking-tight">{name}</p>
			<p class="mt-1 truncate font-mono text-[12.5px] text-[var(--ink-3)]">
				{#if profile?.username}<span class="text-[var(--ultra-ink)]">@{profile.username}</span>{/if}
				{#if subtitle}{profile?.username ? ' · ' : ''}{subtitle}{/if}
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
			{#if own && onedit}
				<button type="button" class="btn-txt" onclick={onedit}>Edit profile</button>
			{/if}
			{#if profile?.username && profile.isPublic}
				<button
					type="button"
					class="btn-txt inline-flex items-center gap-1.5"
					onclick={copyShareLink}
				>
					{#if copyState === 'copied'}
						<Check class="size-3.5" /> Link copied
					{:else}
						<Share2 class="size-3.5" /> Share
					{/if}
				</button>
			{/if}
		</div>
	</div>
	{#if profile?.bio}
		<p class="mt-4 max-w-[62ch] text-[15.5px] leading-relaxed text-[var(--ink-2)]">{profile.bio}</p>
	{/if}
	{#if copyState === 'failed'}
		<p class="mt-2 text-xs break-all text-[var(--ink-3)]">
			Could not copy automatically. Your link: <span class="select-all">{shareUrl}</span>
		</p>
	{/if}
	{#if links.length > 0}
		<div class="mt-3 flex flex-wrap gap-2">
			{#each links as link (link.label)}
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a class="chip no-underline" href={link.href} target="_blank" rel="noopener noreferrer">
					{link.label}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{/each}
		</div>
	{/if}
	{#if own && session.user}
		<p class="mt-4 flex flex-wrap items-center gap-x-3 text-[13px] text-[var(--ink-3)]">
			<span class="truncate">Signed in as {session.user.email}</span>
			<button type="button" class="btn-txt inline-flex items-center gap-1.5" onclick={signOut}>
				<LogOut class="size-3.5" /> Sign out
			</button>
		</p>
	{/if}
{:else}
	<div class="border-y border-[var(--rule)] py-7">
		<p class="font-serif text-2xl tracking-tight">Sign in to save your progress.</p>
		<p class="mt-2 max-w-[52ch] text-[15px] text-[var(--ink-2)]">
			Sync progress and code across devices, earn a Problem of the Day rating and set up a profile.
		</p>
		<button type="button" class="btn btn-line btn-sm mt-5" onclick={() => signInPrompt.open()}>
			Sign in / Sign up
		</button>
	</div>
{/if}
