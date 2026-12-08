<script lang="ts">
	import { Bug, Mail } from '@lucide/svelte';
	import GithubIcon from '$components/GithubIcon.svelte';
	import LinkedInIcon from '$components/LinkedInIcon.svelte';
	import XIcon from '$components/XIcon.svelte';
	import Button from '$components/Button.svelte';
	import ReportBugDialog from '$components/ide/ReportBugDialog.svelte';
	import SEO from '$components/SEO.svelte';
	import { withSiteName } from '$processes/seo/with-site-name';

	const TEAM_MAIL = 'engineering@trentorch.com';
	const BRAND_X = { handle: '@TrenTorch', url: 'https://x.com/TrenTorch' };
	const BRAND_GITHUB = { handle: 'TrenTorch', url: 'https://github.com/TrenTorch' };
	const BRAND_LINKEDIN = { handle: 'TrenTorch', url: 'https://linkedin.com/company/trentorch' };

	const TEAM = [
		{
			name: 'Rocky',
			role: 'Principal Maintainer & Infrastructure Architect',
			github: 'Shashank-Tripathi-07',
			x: 'rockyt07',
			linkedin: 'in/rocky0714'
		},
		{
			name: 'Shivtej Gaikwad',
			role: 'Maintainer & Head of EngOps',
			github: 'ShivtejG236',
			x: 'ShivtejG236',
			linkedin: 'in/shivtej-gaikwad'
		},
		{
			name: 'Maanas Tyagi',
			role: 'Maintainer & Core Engineer',
			github: 'maanas1234',
			x: 'maanas_tyagi',
			linkedin: 'in/maanas-tyagi-1b955b23b'
		},
		{
			name: 'Aadityansha Verma',
			role: 'Maintainer & Growth Lead',
			github: 'aadityansha06',
			x: 'aadityansha_06',
			linkedin: 'in/aadityansha-verma-a4a35a213'
		}
	];

	let reportBugOpen = $state(false);

	const cardClass =
		'flex items-center gap-3 rounded-md border border-border p-4 transition-colors hover:border-foreground/30 hover:bg-secondary';
	const headingClass =
		'mb-3 font-mono text-xs font-semibold tracking-wider text-muted-foreground uppercase';
</script>

<SEO
	title={withSiteName('Contact')}
	description="Get in touch with the TrenTorch team."
	path="/contact"
/>

<main id="main" class="container max-w-3xl px-4 py-12 md:px-6">
	<span class="label mb-3 block"><span class="sq" aria-hidden="true"></span>Project · Contact</span>
	<h1
		class="mb-3 font-sans text-[clamp(30px,3.6vw,44px)] leading-none font-semibold tracking-[-0.03em]"
	>
		Contact
	</h1>
	<p class="mb-8 text-base text-[var(--ink-2)]">Reach the team, report a bug, or share an idea</p>

	<h2 class={headingClass}>Found a bug?</h2>
	<div
		class="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-4"
	>
		<p class="text-sm text-muted-foreground">
			Tell us what is broken and we will look into it. It opens the same report form as the "Report
			a bug" button on every question
		</p>
		<Button variant="outline" size="sm" onclick={() => (reportBugOpen = true)}>
			<Bug class="size-4" aria-hidden="true" /> Report a bug
		</Button>
	</div>
	<ReportBugDialog
		bind:open={reportBugOpen}
		questionId="contact"
		questionTitle="Contact page"
		description="Tell us what is wrong and we will take a look"
	/>

	<h2 class={headingClass}>Have feedback or want to suggest a new feature?</h2>
	<div class="mb-8 grid gap-3 sm:grid-cols-2">
		<a href="mailto:{TEAM_MAIL}" class={cardClass}>
			<span
				class="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary"
			>
				<Mail class="size-4 text-foreground/80" aria-hidden="true" />
			</span>
			<span class="min-w-0">
				<span class="block text-xs text-muted-foreground">Email us at:</span>
				<span class="block truncate font-medium">{TEAM_MAIL}</span>
			</span>
		</a>
		<a href={BRAND_X.url} target="_blank" rel="noopener noreferrer external" class={cardClass}>
			<span
				class="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary"
			>
				<XIcon class="size-4 text-foreground/80" aria-hidden="true" />
			</span>
			<span class="min-w-0">
				<span class="block text-xs text-muted-foreground">Follow and message us on X:</span>
				<span class="block font-medium">{BRAND_X.handle}</span>
			</span>
		</a>
		<a href={BRAND_GITHUB.url} target="_blank" rel="noopener noreferrer external" class={cardClass}>
			<span
				class="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary"
			>
				<GithubIcon class="size-4 text-foreground/80" />
			</span>
			<span class="min-w-0">
				<span class="block text-xs text-muted-foreground">Issues and ideas on GitHub:</span>
				<span class="block font-medium">{BRAND_GITHUB.handle}</span>
			</span>
		</a>
		<a
			href={BRAND_LINKEDIN.url}
			target="_blank"
			rel="noopener noreferrer external"
			class={cardClass}
		>
			<span
				class="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary"
			>
				<LinkedInIcon class="size-4 text-foreground/80" />
			</span>
			<span class="min-w-0">
				<span class="block text-xs text-muted-foreground">Follow us on LinkedIn:</span>
				<span class="block font-medium">{BRAND_LINKEDIN.handle}</span>
			</span>
		</a>
	</div>

	<h2 class={headingClass}>Reach out to the team</h2>
	<div class="grid gap-3 sm:grid-cols-2">
		{#each TEAM as member (member.github)}
			<div class="flex items-center gap-4 rounded-md border border-border p-4">
				<img
					src="https://github.com/{member.github}.png?size=160"
					alt={member.name}
					width="56"
					height="56"
					loading="lazy"
					class="size-14 shrink-0 rounded-full border border-border bg-secondary object-cover"
				/>
				<div class="min-w-0">
					<p class="font-medium">{member.name}</p>
					<p class="mb-2 text-xs text-muted-foreground">{member.role}</p>
					<div class="flex items-center gap-1.5">
						{#each [{ label: 'X', href: `https://x.com/${member.x}`, icon: XIcon }, { label: 'GitHub', href: `https://github.com/${member.github}`, icon: GithubIcon }, { label: 'LinkedIn', href: `https://linkedin.com/${member.linkedin}`, icon: LinkedInIcon }] as link (link.label)}
							<a
								href={link.href}
								target="_blank"
								rel="noopener noreferrer external"
								aria-label="{member.name} on {link.label}"
								class="flex size-8 items-center justify-center rounded-md border border-border text-foreground/80 transition-colors hover:border-foreground/30 hover:bg-secondary"
							>
								<link.icon class="size-4" />
							</a>
						{/each}
					</div>
				</div>
			</div>
		{/each}
	</div>
</main>
