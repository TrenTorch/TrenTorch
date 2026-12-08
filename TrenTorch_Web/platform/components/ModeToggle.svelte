<script lang="ts">
	import { onMount } from 'svelte';

	let dark = $state(false);

	function applyTheme(nextDark: boolean) {
		dark = nextDark;
		const root = document.documentElement;
		root.classList.toggle('dark', nextDark);
		root.dataset.theme = nextDark ? 'dark' : 'light';
		root.style.colorScheme = nextDark ? 'dark' : 'light';
	}

	function readTheme(): boolean {
		const root = document.documentElement;
		if (root.dataset.theme === 'dark' || root.classList.contains('dark')) return true;
		try {
			return localStorage.getItem('theme') === 'dark';
		} catch {
			return false;
		}
	}

	// app.html sets the theme before first paint; read it back on mount so
	// aria-pressed matches. Production keys the theme on the `dark` class and
	// localStorage `theme`; the design CSS keys on html[data-theme], so both
	// are always set together.
	onMount(() => {
		applyTheme(readTheme());
		const onStorage = (event: StorageEvent) => {
			if (event.key !== 'theme') return;
			applyTheme(event.newValue === 'dark');
		};
		window.addEventListener('storage', onStorage);
		return () => window.removeEventListener('storage', onStorage);
	});

	// Colours ease between themes instead of snapping; the class is removed once the fade is over.
	let fadeTimer: ReturnType<typeof setTimeout> | undefined;
	function fadeThemeChange() {
		const root = document.documentElement;
		root.classList.add('theme-fade');
		clearTimeout(fadeTimer);
		fadeTimer = setTimeout(() => root.classList.remove('theme-fade'), 450);
	}

	function toggle() {
		fadeThemeChange();
		const nextDark = !(
			document.documentElement.dataset.theme === 'dark' ||
			document.documentElement.classList.contains('dark')
		);
		applyTheme(nextDark);
		try {
			localStorage.setItem('theme', nextDark ? 'dark' : 'light');
		} catch {
			// localStorage unavailable: theme just won't persist across visits.
		}
	}
</script>

<button
	type="button"
	class="theme-t"
	aria-pressed={dark}
	aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
	title={dark ? 'Light mode' : 'Dark mode'}
	onclick={toggle}
>
	<svg class="sun" viewBox="0 0 20 20" aria-hidden="true">
		<circle cx="10" cy="10" r="3.6" fill="none" stroke="currentColor" stroke-width="1.5" /><path
			d="M10 1.8v2.2M10 16v2.2M1.8 10H4M16 10h2.2M4.2 4.2l1.6 1.6M14.2 14.2l1.6 1.6M4.2 15.8l1.6-1.6M14.2 5.8l1.6-1.6"
			stroke="currentColor"
			stroke-width="1.5"
			stroke-linecap="round"
		/>
	</svg><svg class="moon" viewBox="0 0 20 20" aria-hidden="true">
		<path
			d="M16.5 12.4A7 7 0 0 1 7.6 3.5a7 7 0 1 0 8.9 8.9z"
			fill="none"
			stroke="currentColor"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
	</svg>
</button>
