<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Logo from './Logo.svelte';
	import ModeToggle from './ModeToggle.svelte';
	import AccountButton from './AccountButton.svelte';
	import { githubStars, formatStars } from '../lib/github-stars.svelte';
	import { potdEntries } from '$data/potd';
	import { istDateString } from '$processes/potd/ist-date-string';

	export interface Crumb {
		label: string;
		href?: string;
	}

	// `crumbs` is the breadcrumb slot; pages can also supply `page.data.crumbs`
	// or rely on path-based breadcrumbs on inner routes.
	let { crumbs }: { crumbs?: Snippet } = $props();

	const GITHUB_URL = 'https://github.com/TrenTorch/TrenTorch';

	// Each section owns every route under its prefix.
	const links = [
		{ href: resolve('/modules'), label: 'Curriculum', prefix: '/modules' },
		{ href: resolve('/problemset'), label: 'Problemset', prefix: '/problemset' },
		{ href: resolve('/papers'), label: 'Research', prefix: '/papers' }
	];

	// Today's problem opens straight in the editor. IST day, decided in the browser; until then
	// (and on days with no entry) the link goes to the Problem of the Day list.
	let today = $state<string | null>(null);
	const potdHref = $derived.by(() => {
		const entry = today ? potdEntries.find((e) => e.date === today) : undefined;
		return entry ? resolve('/ide/[id]', { id: entry.questionId }) + '?src=potd' : resolve('/potd');
	});

	// Scroll progress for the torch-red line under the bar.
	let progress = $state(0);
	let scrolled = $state(false);

	const isCurrent = (prefix: string) =>
		page.url.pathname === prefix || page.url.pathname.startsWith(`${prefix}/`);

	let menuOpen = $state(false);
	$effect(() => {
		void page.url.pathname;
		menuOpen = false;
	});

	const defaultCrumbs = $derived.by((): Crumb[] | null => {
		const dataCrumbs = (page.data as { crumbs?: Crumb[] } | undefined)?.crumbs;
		if (dataCrumbs && dataCrumbs.length) return dataCrumbs;

		const path = page.url.pathname;
		if (path === '/' || path === '') return null;
		const home: Crumb = { label: 'TrenTorch', href: resolve('/') };
		if (path === '/modules') return [home, { label: 'Curriculum' }];
		if (path === '/modules/aisys')
			return [home, { label: 'Curriculum', href: resolve('/modules') }, { label: 'ML' }];
		if (path === '/modules/inference')
			return [home, { label: 'Curriculum', href: resolve('/modules') }, { label: 'Inference' }];
		if (path === '/modules/gpu')
			return [
				home,
				{ label: 'Curriculum', href: resolve('/modules') },
				{ label: 'GPU Programming' }
			];
		if (path.startsWith('/modules/gpu/'))
			return [
				home,
				{ label: 'Curriculum', href: resolve('/modules') },
				{ label: 'GPU Programming', href: resolve('/modules/gpu') },
				{ label: path.includes('/theory') ? 'Theory' : (path.split('/').pop() ?? 'GPU') }
			];
		if (path === '/modules/software')
			return [home, { label: 'Curriculum', href: resolve('/modules') }, { label: 'DSA Sheet' }];
		if (path.startsWith('/modules/software/'))
			return [
				home,
				{ label: 'Curriculum', href: resolve('/modules') },
				{ label: 'DSA Sheet', href: resolve('/modules/software') },
				{ label: 'Theory' }
			];
		if (path === '/problemset') return [home, { label: 'Practice' }, { label: 'Problemset' }];
		if (path === '/papers') return [home, { label: 'Research papers' }];
		if (path.startsWith('/papers/'))
			return [home, { label: 'Research papers', href: resolve('/papers') }];
		if (path === '/potd') return [home, { label: 'Problem of the Day' }];
		if (path === '/blogs') return [home, { label: 'Blog' }];
		if (path.startsWith('/blogs/')) return [home, { label: 'Blog', href: resolve('/blogs') }];
		if (path === '/account' || path.startsWith('/accounts/')) return [home, { label: 'Account' }];
		if (path === '/contact') return [home, { label: 'Contact' }];
		if (path === '/privacy') return [home, { label: 'Privacy' }];
		if (path === '/terms') return [home, { label: 'Terms' }];
		return null;
	});

	onMount(() => {
		githubStars.load();
		today = istDateString(new Date());
		let frame = 0;
		const update = () => {
			frame = 0;
			const max = document.documentElement.scrollHeight - window.innerHeight;
			progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
			scrolled = window.scrollY > 8;
		};
		const onScroll = () => {
			if (!frame) frame = requestAnimationFrame(update);
		};
		update();
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll, { passive: true });
		return () => {
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
			if (frame) cancelAnimationFrame(frame);
		};
	});
</script>

<header class="bar" class:scrolled style:--scroll={progress}>
	<a class="brand" href={resolve('/')} aria-label="TrenTorch home"><Logo /></a>
	{#if crumbs}
		<div class="crumbs">{@render crumbs()}</div>
	{:else if defaultCrumbs}
		<div class="crumbs" aria-label="Breadcrumb">
			{#each defaultCrumbs as item, idx (item.label + idx)}
				{#if idx > 0}<i aria-hidden="true"></i>{/if}
				{#if item.href}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- already resolved -->
					<a href={item.href}>{item.label}</a>
				{:else}
					<span>{item.label}</span>
				{/if}
			{/each}
		</div>
	{/if}
	<nav aria-label="Primary">
		{#each links as link (link.href)}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- already passed through resolve() above -->
			<a href={link.href} aria-current={isCurrent(link.prefix) ? 'page' : undefined}>
				{link.label}
			</a>
		{/each}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved in potdHref -->
		<a href={potdHref} aria-current={isCurrent('/potd') ? 'page' : undefined}>Problem of the Day</a>
	</nav>
	<ModeToggle />
	<a
		class="gh"
		href={GITHUB_URL}
		target="_blank"
		rel="noopener noreferrer"
		aria-label="TrenTorch on GitHub, {githubStars.count.toLocaleString('en')} stars"
	>
		<svg viewBox="0 0 16 16" aria-hidden="true">
			<path
				fill="currentColor"
				d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
			/>
		</svg>
		<span class="star">
			<svg viewBox="0 0 16 16" aria-hidden="true">
				<path
					fill="#E3B341"
					d="M8 .75l2.2 4.6 5.05.66-3.7 3.5.94 5L8 12.1l-4.5 2.4.95-5L.75 6l5.05-.66z"
				/>
			</svg><span>{formatStars(githubStars.count)}</span>
		</span>
	</a>
	<AccountButton />
	<button
		type="button"
		class="nav-menu-btn"
		aria-expanded={menuOpen}
		aria-controls="mobile-nav-drawer"
		aria-label="Toggle navigation menu"
		onclick={() => (menuOpen = !menuOpen)}
	>
		<svg viewBox="0 0 16 16" aria-hidden="true">
			{#if menuOpen}
				<path
					d="M3 3l10 10M13 3L3 13"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
				/>
			{:else}
				<path d="M2 5h12M2 11h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
			{/if}
		</svg>
	</button>
</header>

{#if menuOpen}
	<nav id="mobile-nav-drawer" class="mobile-drawer" aria-label="Mobile navigation">
		{#each links as link (link.href)}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
			<a href={link.href} aria-current={isCurrent(link.prefix) ? 'page' : undefined}>
				{link.label}
			</a>
		{/each}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved in potdHref -->
		<a href={potdHref} aria-current={isCurrent('/potd') ? 'page' : undefined}>
			Problem of the Day
		</a>
	</nav>
{/if}
