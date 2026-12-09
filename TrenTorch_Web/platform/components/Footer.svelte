<script lang="ts">
	import { resolve } from '$app/paths';
	import { gateBehindSignIn } from '$processes/auth/gate-behind-sign-in';

	const GITHUB_URL = 'https://github.com/TrenTorch/TrenTorch';
	const X_GROUP_URL = 'https://x.com/i/chat/group_join/g2101356566318608713/x8UvYPX4v3';

	const internal = [
		{ label: 'Problem of the day', href: resolve('/potd'), gated: true },
		{ label: 'Contact', href: resolve('/contact'), gated: false },
		{ label: 'Terms', href: resolve('/terms'), gated: false },
		{ label: 'Privacy', href: resolve('/privacy'), gated: false }
	];
	const external = [
		{ label: 'GitHub', href: GITHUB_URL },
		{ label: 'X', href: X_GROUP_URL },
		{ label: 'engineering@trentorch.com', href: 'mailto:engineering@trentorch.com' }
	];
</script>

<!-- The landing stage replaces this with the big animated dot-wave footer. -->
<footer class="foot">
	<span>TrenTorch · free forever · PolyForm Noncommercial 1.0.0</span>
	<nav class="foot-links" aria-label="Footer">
		{#each internal as link (link.label)}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- already passed through resolve() above -->
			<a href={link.href} onclick={(event) => link.gated && gateBehindSignIn(event)}>
				{link.label}
			</a>
		{/each}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- external URLs, not app routes -->
		{#each external as link (link.label)}
			<a
				href={link.href}
				target={link.href.startsWith('mailto:') ? undefined : '_blank'}
				rel="noopener noreferrer"
			>
				{link.label}
			</a>
		{/each}
		<a href="{GITHUB_URL}/blob/TrenTorch-Dev/CODE_OF_CONDUCT.md" rel="noopener noreferrer">
			Code of Conduct
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</nav>
	<span class="credit">
		Designed by
		<a
			class="credit-link"
			href="https://x.com/aadityansha_06"
			target="_blank"
			rel="noopener noreferrer"
		>
			<b>Aadityansha</b>
		</a><i aria-hidden="true"></i>
	</span>
	<!-- Disclaimer for the "Learners signing up from" strip on the landing page -->
	<p class="foot-note">
		"Learners signing up from" is based on the email domains people used to sign up, counted in
		aggregate; no individual is named. It does not mean these organizations endorse, sponsor, or are
		affiliated with TrenTorch. All names and trademarks belong to their respective owners.
	</p>
</footer>

<style>
	.foot-links {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 18px;
	}
	.foot-links a {
		color: inherit;
		text-decoration: none;
	}
	.foot-links a:hover {
		color: var(--ink);
	}
	.foot-note {
		flex-basis: 100%;
		margin: 0;
		font-size: 12px;
		line-height: 1.5;
		max-width: 80ch;
	}
	.credit-link {
		color: inherit;
		text-decoration: none;
	}
	.credit-link:hover {
		color: var(--ultra-ink);
	}
	.credit-link:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 3px;
	}
</style>
