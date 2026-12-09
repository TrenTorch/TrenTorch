<script lang="ts">
	import SEO from '$components/SEO.svelte';
	import { withSiteName } from '$processes/seo/with-site-name';

	const LAST_UPDATED = 'September 12, 2026';
</script>

<SEO title={withSiteName('Privacy')} description="Privacy policy for TrenTorch." path="/privacy" />

<main id="main" class="container max-w-3xl px-4 py-12 md:px-6">
	<span class="label mb-3 block"><span class="sq" aria-hidden="true"></span>Legal · Privacy</span>
	<h1
		class="mb-2 font-sans text-[clamp(30px,3.6vw,44px)] leading-none font-semibold tracking-[-0.03em]"
	>
		Privacy
	</h1>
	<p class="mb-8 font-mono text-xs text-[var(--ink-3)] uppercase">Last updated: {LAST_UPDATED}</p>

	<div class="question-prose">
		<h2>Short version</h2>
		<p>
			There are no accounts, no sign-in, and nothing you type is sent to a server. Everything this
			site remembers about you lives in your own browser's local storage and never leaves it.
		</p>

		<h2>What we don't collect</h2>
		<p>
			No accounts. No email address. No payment information. No third-party advertising or tracking
			scripts, and no analytics service watching what you click.
		</p>

		<h2>What's stored in your browser</h2>
		<p>
			The IDE and Module page remember your progress using <code>localStorage</code>, entirely
			client-side:
		</p>
		<ul>
			<li>Which questions you've solved and attempted</li>
			<li>The code you've written for each question, so it's there when you come back</li>
			<li>The IDE's pane layout, and your light/dark theme choice</li>
			<li>Which sections you've collapsed on the Module page</li>
		</ul>
		<p>
			None of this is sent anywhere. It's tied to your specific browser on your specific device:
			clearing your browser's site data for this domain, or using a different browser or device,
			resets it. It's also why progress doesn't yet sync across devices, there's no server-side
			account to sync it through.
		</p>

		<h2>Signup and community statistics</h2>
		<p>
			When you sign up, we store the email address you sign up with. We use the domain part of that
			address (the part after the @) to publish <strong>aggregate</strong> statistics about the community.
			For example, the landing page mentions the kinds of companies and institutions that learners sign
			up from.
		</p>
		<ul>
			<li>
				Only aggregate, organization-level information is shown. We never publish individual names
				or email addresses.
			</li>
			<li>
				Showing an organization does not mean it endorses, sponsors, or is affiliated with
				TrenTorch.
			</li>
			<li>
				Email domains are only an indication of where someone signs up from, not proof of employment
				or enrollment.
			</li>
			<li>We don't sell your email address or share it for advertising.</li>
		</ul>

		<h2>Third parties your browser talks to</h2>
		<p>
			To run Python in your browser, the IDE loads <a href="https://www.jsdelivr.com/">Pyodide</a> from
			jsDelivr's public CDN. That request goes to jsDelivr, not to us, and is subject to jsDelivr's own
			privacy practices. Like any website, the hosting provider serving these pages processes standard
			web server logs (IP address, user agent, request timestamps) as a normal part of serving the site;
			we don't use that data for tracking or advertising.
		</p>
		<p>
			Some Problemset exercises are framed as company-inspired scenarios for learning context only.
			They are not actual interview questions, do not describe a company's internal systems, and do
			not imply that any named company endorses or is affiliated with TrenTorch.
		</p>

		<h2>Cookies</h2>
		<p>
			This site doesn't set tracking or advertising cookies. Anything that looks like a "preference"
			(theme, layout) is <code>localStorage</code>, not a cookie.
		</p>

		<h2>Changes</h2>
		<p>
			If real accounts and server-side progress sync are ever added, this policy will be updated to
			describe exactly what changes and why, before that happens.
		</p>

		<h2>Contact</h2>
		<p>
			Questions about this policy: <a href="https://github.com/TrenTorch/TrenTorch-Web/issues">
				open an issue on GitHub
			</a>.
		</p>
	</div>
</main>
