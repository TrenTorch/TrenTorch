<script lang="ts">
	import './layout.css';
	import 'katex/dist/katex.min.css';
	import { page } from '$app/state';
	import { onNavigate } from '$app/navigation';
	import Navbar from '$components/Navbar.svelte';
	import Footer from '$components/Footer.svelte';
	import SignInDialog from '$components/SignInDialog.svelte';
	import ProgressSync from '$components/ProgressSync.svelte';
	import RatingSettle from '$components/RatingSettle.svelte';
	import AfterSignInRedirect from '$components/AfterSignInRedirect.svelte';

	let { children } = $props();

	// The full footer (links, licence, signup-domain disclaimer) lives only on
	// the landing page, which renders its own; other pages end with the content.
	let showFooter = $derived(false);

	// The IDE has its own single top bar (logo, back, Run, Submit, account), so the
	// site navbar steps aside there and the workspace gets its height back.
	let showNavbar = $derived(!page.url.pathname.startsWith('/ide'));

	// Page changes crossfade (and the navbar stays put) in browsers that support view transitions.
	// Skipped for reduced motion and when the browser cannot do it: navigation then works as before.
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

<svelte:head>
	<link rel="icon" type="image/png" sizes="32x32" href="/icon-32.png" />
	<link rel="apple-touch-icon" href="/icon-180.png" />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;600&display=swap"
	/>
</svelte:head>

<!-- No max-width here: the navbar and footer bars go full-bleed edge to
     edge on any screen size, and each page's own sections cap their
     content at a readable width via the shared .container class instead. -->
<div class="relative flex min-h-screen flex-col">
	{#if showNavbar}
		<a class="skip" href="#main">Skip to content</a>
		<Navbar />
	{/if}
	<div class="w-full flex-1">
		{@render children()}
	</div>
	{#if showFooter}
		<Footer />
	{/if}
</div>
<SignInDialog />
<ProgressSync />
<RatingSettle />
<AfterSignInRedirect />
