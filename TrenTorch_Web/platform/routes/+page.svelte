<script lang="ts">
	import { browser } from '$app/env';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import SEO from '$components/SEO.svelte';
	import { buildSiteJsonLd } from '$processes/seo/build-site-json-ld';
	import { buildFaqJsonLd, landingFaq } from '$processes/seo/landing-faq';
	import { getPillPotd } from '$processes/potd/get-todays-potd';
	import { createPotdCountdown } from '$processes/potd/potd-countdown.svelte';
	import { SUBJECT_BY_PART_ID } from '../lib/curriculum';
	import { githubStars, formatStars } from '../lib/github-stars.svelte';
	import { dotMark, lib } from '../lib/illustrations';
	import HeroNetwork from './HeroNetwork.svelte';
	import HeroTerrain from './HeroTerrain.svelte';
	import LandingMarginalia from '$components/LandingMarginalia.svelte';
	import { gateBehindSignIn } from '$processes/auth/gate-behind-sign-in';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();

	const GITHUB_URL = 'https://github.com/TrenTorch/TrenTorch';
	const SUPPORT_URL = 'https://github.com/sponsors/Shashank-Tripathi-07';

	const faq = $derived(landingFaq(data.allProblemsTotal));

	// Fresh-visit loader & scroll reveals: skip in reduced motion, automated tests, and intra-site arrivals.
	let introActive = $state(false);
	let loaderWithCurtain = $state(false);
	let loaderVisible = $state(false);
	let loaderOut = $state(false);
	let loaderNum = $state('000');

	// Speed-run POTD pill synced to the visitor's IST day.
	let day = $state<string | null>(null);
	const todaysPotd = $derived(day ? getPillPotd(data.potdSummaries) : undefined);
	const countdown = createPotdCountdown((d) => (day = d));

	// Simple Icons path data & brand colors for case studies and rotating company headline.
	const LOGOS: Record<string, string> = {
		netflix:
			'm5.398 0 8.348 23.602c2.346.059 4.856.398 4.856.398L10.113 0H5.398zm8.489 0v9.172l4.715 13.33V0h-4.715zM5.398 1.5V24c1.873-.225 2.81-.312 4.715-.398V14.83L5.398 1.5z',
		uber: 'M0 7.97v4.958c0 1.867 1.302 3.101 3 3.101.826 0 1.562-.316 2.094-.87v.736H6.27V7.97H5.082v4.888c0 1.257-.85 2.106-1.947 2.106-1.11 0-1.946-.827-1.946-2.106V7.971H0zm7.44 0v7.925h1.13v-.725c.521.532 1.257.86 2.06.86a3.006 3.006 0 0 0 3.034-3.01 3.01 3.01 0 0 0-3.033-3.024 2.86 2.86 0 0 0-2.049.861V7.971H7.439zm9.869 2.038c-1.687 0-2.965 1.37-2.965 3 0 1.72 1.334 3.01 3.066 3.01 1.053 0 1.913-.463 2.49-1.233l-.826-.611c-.43.577-.996.847-1.664.847-.973 0-1.753-.7-1.912-1.64h4.697v-.373c0-1.72-1.222-3-2.886-3zm6.295.068c-.634 0-1.098.294-1.381.758v-.713h-1.131v5.774h1.142V12.61c0-.894.544-1.47 1.291-1.47H24v-1.065h-.396zm-6.319.928c.85 0 1.564.588 1.756 1.47H15.52c.203-.882.916-1.47 1.765-1.47zm-6.732.012c1.086 0 1.98.883 1.98 2.004a1.993 1.993 0 0 1-1.98 2.001A1.989 1.989 0 0 1 8.56 13.02a1.99 1.99 0 0 1 1.992-2.004z',
		google:
			'M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z',
		anthropic:
			'M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z',
		meta: 'M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z',
		nvidia:
			'M8.948 8.798v-1.43a6.7 6.7 0 0 1 .424-.018c3.922-.124 6.493 3.374 6.493 3.374s-2.774 3.851-5.75 3.851c-.398 0-.787-.062-1.158-.185v-4.346c1.528.185 1.837.857 2.747 2.385l2.04-1.714s-1.492-1.952-4-1.952a6.016 6.016 0 0 0-.796.035m0-4.735v2.138l.424-.027c5.45-.185 9.01 4.47 9.01 4.47s-4.08 4.964-8.33 4.964c-.37 0-.733-.035-1.095-.097v1.325c.3.035.61.062.91.062 3.957 0 6.82-2.023 9.593-4.408.459.371 2.34 1.263 2.73 1.652-2.633 2.208-8.772 3.984-12.253 3.984-.335 0-.653-.018-.971-.053v1.864H24V4.063zm0 10.326v1.131c-3.657-.654-4.673-4.46-4.673-4.46s1.758-1.944 4.673-2.262v1.237H8.94c-1.528-.186-2.73 1.245-2.73 1.245s.68 2.412 2.739 3.11M2.456 10.9s2.164-3.197 6.5-3.533V6.201C4.153 6.59 0 10.653 0 10.653s2.35 6.802 8.948 7.42v-1.237c-4.84-.6-6.492-5.936-6.492-5.936z',
		x: 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z'
	};
	const BRAND: Record<string, string> = {
		netflix: '#E50914',
		uber: 'currentColor',
		anthropic: 'currentColor',
		meta: '#0467DF',
		nvidia: '#76B900',
		x: 'currentColor'
	};
	const GOOGLE_G =
		'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>';
	const LINKEDIN_ICON =
		'<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="4" fill="#0A66C2"/><path fill="#fff" d="M5.2 9.2h3v9.6h-3zM6.7 4.6a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5zM10.1 9.2h2.9v1.3c.4-.8 1.4-1.6 2.9-1.6 3.1 0 3.6 2 3.6 4.6v5.3h-3v-4.7c0-1.1 0-2.6-1.6-2.6s-1.8 1.2-1.8 2.5v4.8h-3z"/></svg>';

	function brandLogoSvg(k: string, useBrandColor = true): string {
		if (k === 'google') return GOOGLE_G;
		if (k === 'linkedin') return LINKEDIN_ICON;
		const fill = useBrandColor ? BRAND[k] || 'currentColor' : 'currentColor';
		return `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${fill}" d="${LOGOS[k] ?? ''}"/></svg>`;
	}

	// Hero rotating subject.
	const SUBJ = [
		'machine learning',
		'CUDA kernels',
		'inference',
		'transformers',
		'system design',
		'GPU programming',
		'AI agents'
	];
	let subjIdx = $state(0);
	let prevSubjIdx = $state<number | null>(null);

	function splitSubjectWords(phrase: string) {
		let ci = 0;
		return phrase.split(' ').map((word) => ({
			word,
			chars: [...word].map((ch) => ({ ch, ci: ci++ }))
		}));
	}

	// Learner counter + marquee + testimonials.
	let learnerCount = $state(8000);
	let qTypeFull = '“Leetcode of ML.”';
	let qTyped = $state('“Leetcode of ML.”');

	interface LearnerOrg {
		name: string;
		logo?: string;
		w?: number;
		h?: number;
		withName?: boolean;
	}
	const LEARNER_ORGS: LearnerOrg[] = [
		{ name: 'xAI', logo: '/logos/xai.svg', w: 25, h: 28, withName: true },
		{ name: 'SpaceX', logo: '/logos/spacex.svg', w: 28, h: 28, withName: true },
		{ name: 'OpenAI', logo: '/logos/openai.svg', w: 89, h: 24 },
		{ name: 'Anthropic', logo: '/logos/anthropic.svg', w: 214, h: 24 },
		{ name: 'Harvard', logo: '/logos/harvard.png', w: 87, h: 24 },
		{ name: 'Stanford', logo: '/logos/stanford.svg', w: 115, h: 24 },
		{ name: 'IIT Bombay', logo: '/logos/iit-bombay.svg', w: 33, h: 32, withName: true },
		{ name: 'BITS Pilani', logo: '/logos/bits-pilani.png', w: 32, h: 32, withName: true },
		{ name: 'IISc', logo: '/logos/iisc.svg', w: 36, h: 32, withName: true },
		{ name: 'Waterloo', logo: '/logos/uwaterloo.svg', w: 32, h: 32, withName: true }
	];

	interface TestimonialCard {
		url: string;
		text: string;
		img: string;
		name: string;
		handle: string;
		verified?: boolean;
	}
	const ROW_ONE_QUOTES: TestimonialCard[] = [
		{
			url: 'https://x.com/athrix_codes/status/2099409710579642664',
			text: "Let's goo 🥂 Noice man it would help new forks",
			img: '/testimonials/athrix.png',
			name: 'Athrix',
			handle: '@athrix_codes',
			verified: true
		},
		{
			url: 'https://x.com/avrldotdev/status/2099199587550711993',
			text: 'Well, just what I needed to start learning inference engineering. Check this out guys!',
			img: '/testimonials/avrl.png',
			name: 'avrl',
			handle: '@avrldotdev',
			verified: true
		},
		{
			url: 'https://x.com/Divyansh91565/status/2099221515028042231',
			text: 'will follow this resource ache se. will try to complete 1-2 modules daily by any means. hence, will sleep only after completing this today :D',
			img: '/testimonials/divyansh.png',
			name: 'divyansh',
			handle: '@Divyansh91565',
			verified: true
		},
		{
			url: 'https://x.com/ascorbichelix/status/2099468952573460564',
			text: 'Amazing Man 🚀',
			img: '/testimonials/unmesh.png',
			name: 'Unmesh Kumar',
			handle: '@ascorbichelix',
			verified: true
		},
		{
			url: 'https://x.com/simm_designs/status/2099362178814140800',
			text: 'SAVED, even if i had no plan of learnjng or doing ML right now, but I will definitely do this and keep updating u guys 🤝',
			img: '/testimonials/simran.png',
			name: 'Simran',
			handle: '@simm_designs',
			verified: true
		},
		{
			url: 'https://x.com/AdityaPat_/status/2099571984078368861',
			text: 'Damnnn ,this would be helpful',
			img: '/testimonials/aditya.png',
			name: 'Aditya Pattanayak',
			handle: '@AdityaPat_',
			verified: true
		}
	];
	const ROW_TWO_QUOTES: TestimonialCard[] = [
		{
			url: 'https://x.com/harshbhatt7585/status/2099897450945446316',
			text: 'This is the very high resourceful platform for anyone to start learning CUDA, ML and inference engineering.',
			img: '/testimonials/harsh.png',
			name: 'Harsh Bhatt',
			handle: '@harshbhatt7585',
			verified: true
		},
		{
			url: 'https://x.com/Vaibhav_14ry/status/2099358103343165813',
			text: 'Love this.... This make my process of learning ML easier. I will solve a module a day and try to come out of the video lecture loop.',
			img: '/testimonials/vaibhav.png',
			name: 'Vaibhav Chaudhary',
			handle: '@Vaibhav_14ry',
			verified: true
		},
		{
			url: 'https://x.com/syuggupta/status/2099199455081926796',
			text: 'super cool stufff !!!',
			img: '/testimonials/yug.png',
			name: 'Yug',
			handle: '@syuggupta',
			verified: true
		},
		{
			url: 'https://x.com/serotoninwave/status/2099366590798262537',
			text: "Codeforces for ML and infernce with theory and explanations. do sign up it's free opensource",
			img: '/testimonials/tanu.png',
			name: 'Tanu',
			handle: '@serotoninwave',
			verified: true
		},
		{
			url: 'https://x.com/AnushkaDesign/status/2100885885604831604',
			text: 'damn banger',
			img: '/testimonials/anushka.png',
			name: 'Anushka',
			handle: '@AnushkaDesign',
			verified: true
		},
		{
			url: 'https://x.com/Harry_The_Nerd/status/2099426912422736170',
			text: 'Niceyyyy!',
			img: '/testimonials/harshit.png',
			name: 'Harshit Khosla',
			handle: '@Harry_The_Nerd',
			verified: true
		},
		{
			url: 'https://x.com/kayleecodez/status/2099207156272927108',
			text: 'oh wow 🗿',
			img: '/testimonials/mitali.png',
			name: 'mitali',
			handle: '@kayleecodez',
			verified: true
		}
	];

	// Section 01: Curriculum headline rotation + module glyphs mapped from real curriculum parts.
	const ROT = [
		{ a: 'an', k: 'anthropic', n: 'Anthropic', r: 'research engineer' },
		{ a: 'a', k: 'google', n: 'Google', r: 'L6 engineer' },
		{ a: 'a', k: 'meta', n: 'Meta', r: 'E7' },
		{ a: 'an', k: 'nvidia', n: 'NVIDIA', r: 'CUDA engineer' },
		{ a: 'a', k: 'netflix', n: 'Netflix', r: 'ML engineer' }
	] as const;
	let rotIdx = $state(0);
	let rotSwapping = $state(false);
	const currentRot = $derived(ROT[rotIdx]);

	const MODULE_GLYPHS: Record<string, string> = {
		python:
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M22 10c-8 0-8 6-8 12s-4 10-8 10c4 0 8 4 8 10s0 12 8 12M42 10c8 0 8 6 8 12s4 10 8 10c-4 0-8 4-8 10s0 12-8 12"/><circle cx="32" cy="32" r="4" fill="#D11F1F" stroke="none"/></svg>',
		mathematics:
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M6 54C20 54 22 10 32 10s12 44 26 44"/><path d="M6 58h52M32 6v52" stroke-dasharray="2 3"/><circle cx="32" cy="10" r="3.5" fill="#D11F1F" stroke="none"/></svg>',
		'data-science':
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M8 6v50h52"/><path d="M12 50L58 14" stroke="#D11F1F"/><g fill="currentColor" stroke="none"><circle cx="16" cy="44" r="2"/><circle cx="22" cy="46" r="2"/><circle cx="26" cy="36" r="2"/><circle cx="33" cy="34" r="2"/><circle cx="38" cy="26" r="2"/><circle cx="44" cy="30" r="2"/><circle cx="50" cy="18" r="2"/><circle cx="54" cy="22" r="2"/></g></svg>',
		'classical-ml':
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="26" y="4" width="12" height="10"/><path d="M32 14v8M14 22h36M14 22v8M50 22v8M8 30h12v10H8zM14 40v8M8 48h12v10H8z"/><rect x="44" y="30" width="12" height="10" fill="#D11F1F" stroke="#D11F1F"/></svg>',
		'deep-learning':
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.1"><path d="M8 14L32 10M8 14L32 32M8 14L32 54M8 32L32 10M8 32L32 32M8 32L32 54M8 50L32 10M8 50L32 32M8 50L32 54M32 10L56 32M32 32L56 32M32 54L56 32"/><g fill="#FBF9F5" stroke-width="1.4"><circle cx="8" cy="14" r="4"/><circle cx="8" cy="32" r="4"/><circle cx="8" cy="50" r="4"/><circle cx="32" cy="10" r="4"/><circle cx="32" cy="54" r="4"/><circle cx="56" cy="32" r="4"/></g><circle cx="32" cy="32" r="4" fill="#D11F1F" stroke="#D11F1F"/></svg>',
		'modern-nlp':
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="8" y="8" width="16" height="16" fill="#D11F1F" stroke="none"/><rect x="8" y="24" width="16" height="16" fill="#D11F1F" fill-opacity=".5" stroke="none"/><rect x="24" y="24" width="16" height="16" fill="#D11F1F" stroke="none"/><rect x="8" y="40" width="16" height="16" fill="#D11F1F" fill-opacity=".25" stroke="none"/><rect x="24" y="40" width="16" height="16" fill="#D11F1F" fill-opacity=".5" stroke="none"/><rect x="40" y="40" width="16" height="16" fill="#D11F1F" stroke="none"/><path d="M8 8h48v48H8zM24 8v48M40 8v48M8 24h48M8 40h48"/></svg>',
		'reinforcement-learning':
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="6" y="22" width="16" height="20"/><rect x="42" y="22" width="16" height="20" fill="#D11F1F" stroke="#D11F1F"/><path d="M22 26C30 10 36 10 42 26M42 38C36 54 30 54 22 38"/><path d="M37 20l5 6 1-7M27 44l-5-6-1 7"/></svg>',
		'computer-vision':
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.1"><path d="M6 6h52v52H6zM6 19h52M6 32h52M6 45h52M19 6v52M32 6v52M45 6v52" stroke-opacity=".4"/><rect x="17" y="15" width="30" height="26" stroke="#D11F1F" stroke-width="2"/><path d="M17 15V9h18" stroke="#D11F1F" stroke-width="1.4"/></svg>',
		'agentic-genai':
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="32" cy="32" r="9" fill="#D11F1F" stroke="#D11F1F"/><path d="M32 23V12M41 32h10M32 41v10M23 32H13"/><rect x="26" y="4" width="12" height="8"/><rect x="51" y="27" width="10" height="10"/><circle cx="32" cy="56" r="5"/><path d="M3 27h10v10H3z"/></svg>',
		'distributed-systems':
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="6" y="6" width="18" height="18"/><rect x="40" y="6" width="18" height="18" fill="#D11F1F" stroke="#D11F1F"/><rect x="40" y="40" width="18" height="18"/><rect x="6" y="40" width="18" height="18"/><path d="M24 15h16M49 24v16M40 49H24M15 40V24"/><path d="M36 12l4 3-4 3M46 36l3 4 3-4M28 46l-4 3 4 3M12 28l3-4 3 4"/></svg>',
		'production-reliability':
			'<svg class="glyph" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M8 46a24 24 0 0 1 48 0"/><path d="M32 46L46 28" stroke="#D11F1F" stroke-width="2"/><circle cx="32" cy="46" r="3.5" fill="#D11F1F" stroke="none"/><path d="M8 54h48M32 22v6M15 29l4 4M49 29l-4 4"/></svg>'
	};

	const curriculumCards = $derived(
		data.curriculumParts.map((part, idx) => {
			const meta = SUBJECT_BY_PART_ID.get(part.id);
			const slug = meta?.slug ?? 'python';
			const tier = meta?.tier ?? 'Core';
			return {
				num: String(idx + 1).padStart(2, '0'),
				slug,
				title: part.title,
				tier,
				tierClass:
					tier === 'Frontier'
						? 't-frontier'
						: tier === 'Systems'
							? 't-systems'
							: tier === 'Core'
								? 't-core'
								: 't-foundations',
				tracks: part.tracks,
				glyph: MODULE_GLYPHS[slug] ?? MODULE_GLYPHS.python,
				cta: idx === 0 ? 'Start here' : 'Open module',
				href: resolve('/modules/aisys/[subject]', { subject: slug })
			};
		})
	);

	// Section 02: Case studies with live links into the IDE.
	interface CaseStudy {
		logo: string;
		co: string;
		label: string;
		area: string;
		title: string;
		st: string;
		ill: string;
		ioPrefix: string;
		ioResult: string;
		hint: string;
		slug: string;
	}
	const CASES: CaseStudy[] = [
		{
			logo: 'netflix',
			co: 'Netflix',
			label: 'Stable softmax logits',
			area: 'ranking',
			title: 'Stable softmax for ranking scores',
			st: 'Turn model logits into probabilities without overflowing when the logits are large.',
			ill: 'stable-softmax',
			ioPrefix: 'solve([1000.0, 1001.0]) → ',
			ioResult: '[0.268941, 0.731059]',
			hint: 'Hint: subtract the max logit first',
			slug: 'stable-softmax-logits-company-201'
		},
		{
			logo: 'uber',
			co: 'Uber',
			label: 'Distance-normalized features',
			area: 'similarity',
			title: 'Unit-norm features for similarity',
			st: 'Scale each feature vector to length one before it enters a similarity model.',
			ill: 'unit-norm',
			ioPrefix: 'solve([3.0, 4.0]) → ',
			ioResult: '[0.6, 0.8]',
			hint: 'Hint: a zero vector stays zeros',
			slug: 'distance-normalized-features-company-202'
		},
		{
			logo: 'google',
			co: 'Google',
			label: 'Entropy of clicks',
			area: 'search',
			title: 'Entropy of click outcomes',
			st: 'Measure, in bits, how uncertain users are about where they will click.',
			ill: 'entropy-clicks',
			ioPrefix: 'solve([0.9, 0.1]) → ',
			ioResult: '0.468996',
			hint: 'Hint: drop zeros, then −Σ p·log₂p',
			slug: 'entropy-of-clicks-company-203'
		}
	];
	let curCase = $state(0);
	let casePaused = $state(false);
	const CASE_MS = 2500;
	let caseSwapping = $state(false);
	let swapTimer: number | undefined;
	const activeCase = $derived(CASES[curCase]);
	const caseFigureSvg = $derived(lib[activeCase.ill]?.() ?? '');

	function pickCase(i: number) {
		if (i === curCase) return;
		if (!introActive) {
			curCase = i;
			return;
		}
		if (swapTimer) window.clearTimeout(swapTimer);
		caseSwapping = true;
		swapTimer = window.setTimeout(() => {
			curCase = i;
			caseSwapping = false;
			if (browser && cplFigEl) {
				requestAnimationFrame(() => {
					cplFigEl?.querySelectorAll('.draw').forEach((p, k) => drawStroke(p, k));
				});
			}
		}, 220);
	}

	// Section 03: CUDA live figures + guided tour.
	type GpuFigKey = 'hier' | 'tile' | 'coal' | 'bank' | 'ring';
	const GPU_FIG_META: { key: GpuFigKey; title: string; listLabel: string; cap: string }[] = [
		{
			key: 'hier',
			listLabel: 'Host to thread',
			title: 'Host to thread',
			cap: 'Every thread finds its own element from three numbers the hardware hands it.'
		},
		{
			key: 'tile',
			listLabel: 'Tiled matmul',
			title: 'Tiled matrix multiply',
			cap: 'Stage one tile of A and one of B in shared memory, multiply, slide to the next tile. Global reads drop by the tile width.'
		},
		{
			key: 'coal',
			listLabel: 'Memory coalescing',
			title: 'Memory coalescing',
			cap: 'Neighbouring threads reading neighbouring addresses share one 128-byte transaction.'
		},
		{
			key: 'bank',
			listLabel: 'Bank conflicts',
			title: 'Shared-memory bank conflicts',
			cap: 'Two threads in one bank wait in line. Padding the stride to 33 makes the conflict vanish.'
		},
		{
			key: 'ring',
			listLabel: 'Ring AllReduce',
			title: 'Ring AllReduce',
			cap: 'Reduce-scatter, then all-gather: each GPU only ever talks to its neighbour.'
		}
	];
	const TILE_VALS = [0, 1, 2, 3];
	const COAL_STRIDES = [1, 2, 8, 32];
	const BANK_STRIDES = [1, 2, 4, 32, 33];

	let gpuFig = $state<GpuFigKey>('hier');
	let tileK = $state(1);
	let coalStride = $state(1);
	let bankStride = $state(2);
	let ringStep = $state(0);
	let ringPlaying = $state(false);
	let tourStatus = $state('touring');
	let tourBarKey = $state(0);
	let tourActive = $state(false);
	let tourStopped = $state(false);
	let figReadout = $state('');

	const activeGpuMeta = $derived(GPU_FIG_META.find((m) => m.key === gpuFig) ?? GPU_FIG_META[0]);
	const activeGpuSvg = $derived.by(() => {
		if (gpuFig === 'hier') return lib['gpu-hierarchy']();
		if (gpuFig === 'tile') return lib['tiled-matmul']({ k: tileK });
		if (gpuFig === 'coal') return lib['memory-coalescing']({ stride: coalStride });
		if (gpuFig === 'bank') return lib['bank-conflicts']({ stride: bankStride });
		return lib['ring-allreduce']({ step: ringStep });
	});

	let figBoxEl = $state<HTMLElement>();
	let figAssembleEnabled = false;
	let ringTimer: number | undefined;
	let tourTimer: number | undefined;
	const TOUR_MS = 5200;

	function syncGpuFigEffects(animateShapes: boolean) {
		if (!browser || !figBoxEl) return;
		const svgEl = figBoxEl.querySelector('svg');
		if (gpuFig === 'tile') figReadout = `tile ${tileK + 1} of 4`;
		else if (gpuFig === 'coal') {
			const tx = Number(svgEl?.getAttribute('data-tx') || '1');
			figReadout = `${tx} transaction${tx > 1 ? 's' : ''}`;
		} else if (gpuFig === 'bank') {
			const deg = Number(svgEl?.getAttribute('data-deg') || '1');
			figReadout = deg > 1 ? `${deg}-way conflict` : 'conflict-free';
		} else if (gpuFig === 'ring') {
			figReadout = `step ${ringStep} / 6`;
		} else {
			figReadout = '';
		}

		if (
			introActive &&
			figAssembleEnabled &&
			animateShapes &&
			svgEl &&
			typeof svgEl.animate === 'function'
		) {
			[...svgEl.querySelectorAll('rect,circle')].slice(1).forEach((el, i) => {
				if (typeof el.animate === 'function') {
					el.animate(
						[
							{ opacity: 0, transform: 'translateY(6px)' },
							{ opacity: 1, transform: 'none' }
						],
						{
							duration: 420,
							delay: Math.min(i * 6, 700),
							easing: 'cubic-bezier(.16,1,.3,1)',
							fill: 'backwards'
						}
					);
				}
			});
			svgEl.querySelectorAll('path').forEach((el, i) => {
				if (el.closest('defs') || typeof el.animate !== 'function') return;
				el.animate([{ opacity: 0 }, { opacity: 1 }], {
					duration: 600,
					delay: 200 + Math.min(i * 8, 700),
					fill: 'backwards'
				});
			});
			svgEl.querySelectorAll('text').forEach((el, i) => {
				if (typeof el.animate !== 'function') return;
				el.animate([{ opacity: 0 }, { opacity: 1 }], {
					duration: 500,
					delay: 500 + i * 30,
					fill: 'backwards'
				});
			});
		}
		if (introActive && gpuFig === 'hier') {
			figBoxEl.querySelectorAll('rect[fill="#F8DADA"], rect[fill="#D11F1F"]').forEach((r, i) => {
				r.classList.add('lane-run');
				(r as HTMLElement).style.animationDelay = `${(i % 32) * 40}ms`;
			});
		}
	}

	function stopRingTimer() {
		if (ringTimer) window.clearInterval(ringTimer);
		ringTimer = undefined;
		ringPlaying = false;
	}

	function selectGpuFig(key: GpuFigKey, fromUser = false) {
		if (fromUser) stopGpuTour();
		stopRingTimer();
		gpuFig = key;
		if (key === 'ring') ringStep = 0;
		requestAnimationFrame(() => syncGpuFigEffects(true));
	}

	function stopGpuTour() {
		if (tourTimer) window.clearInterval(tourTimer);
		tourTimer = undefined;
		tourActive = false;
		tourStopped = true;
		tourStatus = 'live figures';
	}

	// Off screen the tour just pauses, so it costs nothing and picks up again when the section returns.
	// Unlike stopGpuTour, this does not count as the visitor taking over.
	function pauseGpuTour() {
		if (tourTimer) window.clearInterval(tourTimer);
		tourTimer = undefined;
		tourActive = false;
	}

	function startGpuTour() {
		if (!introActive || tourActive || tourStopped) return;
		tourActive = true;
		let idx = 0;
		const advance = () => {
			selectGpuFig(GPU_FIG_META[idx].key, false);
			tourBarKey += 1;
			idx = (idx + 1) % GPU_FIG_META.length;
		};
		advance();
		tourTimer = window.setInterval(advance, TOUR_MS);
	}

	function toggleRingPlay() {
		stopGpuTour();
		if (ringTimer) {
			stopRingTimer();
		} else {
			ringPlaying = true;
			ringTimer = window.setInterval(() => {
				ringStep = (ringStep + 1) % 7;
				requestAnimationFrame(() => syncGpuFigEffects(false));
			}, 1100);
		}
	}

	function stepRing() {
		stopGpuTour();
		stopRingTimer();
		ringStep = (ringStep + 1) % 7;
		requestAnimationFrame(() => syncGpuFigEffects(false));
	}

	function resetRing() {
		stopGpuTour();
		stopRingTimer();
		ringStep = 0;
		requestAnimationFrame(() => syncGpuFigEffects(false));
	}

	// Section 05: Inference timeline + interactive KV cache calculator.
	let infStep = $state(7);
	let infPlaying = $state(false);
	let infHeld = false;
	let infTimer: number | undefined;
	let infLoop: number | undefined;
	const infSvg = $derived(lib['inference']({ step: infStep }));

	// Off screen the timeline stops; it plays again from the start each time it comes back into view.
	function pauseInf() {
		if (infLoop) window.clearTimeout(infLoop);
		stopInf();
	}

	function stopInf() {
		if (infTimer) window.clearInterval(infTimer);
		infTimer = undefined;
		infPlaying = false;
	}

	function playInf() {
		stopInf();
		infStep = 0;
		infPlaying = true;
		infTimer = window.setInterval(() => {
			infStep += 1;
			if (infStep >= 7) {
				stopInf();
				if (infLoop) window.clearTimeout(infLoop);
				infLoop = window.setTimeout(() => {
					if (!infHeld && !document.hidden) playInf();
				}, 2600);
			}
		}, 650);
	}

	function onInfPlayClick() {
		if (infPlaying) {
			infHeld = true;
			if (infLoop) window.clearTimeout(infLoop);
			stopInf();
		} else {
			infHeld = false;
			playInf();
		}
	}

	function onInfStepClick() {
		infHeld = true;
		if (infLoop) window.clearTimeout(infLoop);
		stopInf();
		infStep = infStep >= 7 ? 0 : infStep + 1;
	}

	function onInfResetClick() {
		infHeld = true;
		if (infLoop) window.clearTimeout(infLoop);
		stopInf();
		infStep = 0;
	}

	const KV_T = [1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072];
	const KV_B = [1, 2, 4, 8, 16, 32, 64];
	let kvHeads = $state(32);
	let kvTIdx = $state(3);
	let kvBIdx = $state(3);
	const kvTokens = $derived(KV_T[kvTIdx]);
	const kvBatch = $derived(KV_B[kvBIdx]);
	const kvGb = $derived((2 * kvBatch * 32 * kvTokens * kvHeads * 128 * 2) / 1e9);
	const kvOutText = $derived(
		kvGb < 10
			? kvGb.toFixed(2)
			: kvGb < 100
				? kvGb.toFixed(1)
				: Math.round(kvGb).toLocaleString('en-US')
	);
	const kvMeterPct = $derived(Math.min(100, (kvGb / 80) * 100));
	const kvOver = $derived(kvGb > 80);
	const kvFitText = $derived(
		kvOver
			? `${(kvGb / 80).toFixed(1)}× an 80 GB accelerator, before the weights`
			: `${Math.round((kvGb / 80) * 100)}% of an 80 GB accelerator, before the weights`
	);

	// Interactive SVG & animation refs.
	let gdPlateEl = $state<HTMLElement>();
	let cplFigEl = $state<HTMLElement>();
	let bigmarkEl = $state<HTMLElement>();
	let infBoxEl = $state<HTMLElement>();
	let gpuSectionEl = $state<HTMLElement>();
	let quotesEl = $state<HTMLElement>();
	let trustNumEl = $state<HTMLElement>();

	// Section 06 word split for scroll ink animation.
	const WHY_LINE_1 = "The goal isn't just to teach you how to write the code.".split(' ');
	const WHY_LINE_2 =
		"It's to help you understand what your code is actually doing underneath.".split(' ');

	// Static/live SVGs rendered via illustrations library.
	const graphSvg = lib['computational-graph']();
	const gdSvg = lib['loss-landscape']();
	const insideGpuSvg = lib['memory-coalescing']({ stride: 2 });
	const insideProblemSvg = lib['stable-softmax']();
	const insidePaperSvg = lib['paper-stack']();
	const closingSvg = lib['attention-matrix']();
	const dotMarkSvg = dotMark({ grid: true });

	function drawStroke(p: Element, i: number) {
		if (typeof p.animate !== 'function') return;
		if (p.getAttribute('stroke-dasharray')) {
			p.animate([{ opacity: 0 }, { opacity: 1 }], {
				duration: 470,
				delay: 200 + i * 60,
				fill: 'backwards'
			});
		} else {
			p.animate(
				[
					{ strokeDasharray: '1', strokeDashoffset: 1 },
					{ strokeDasharray: '1', strokeDashoffset: 0 }
				],
				{
					duration: 730,
					delay: i * 60,
					easing: 'cubic-bezier(.4,0,.2,1)',
					fill: 'backwards'
				}
			);
		}
	}

	function attachRollingBall() {
		if (!gdPlateEl) return;
		const svgEl = gdPlateEl.querySelector('svg');
		const path = svgEl?.querySelector('path.draw');
		if (!svgEl || !path || svgEl.querySelector('#gdBallGroup')) return;
		path.id = 'gdPath';
		const NS = 'http://www.w3.org/2000/svg';
		const g = document.createElementNS(NS, 'g');
		g.id = 'gdBallGroup';
		g.innerHTML =
			'<circle r="13" fill="var(--ultra)" opacity=".18"><animateMotion dur="5.5s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;.82;1" calcMode="spline" keySplines=".3 0 .2 1;0 0 1 1"><mpath href="#gdPath"/></animateMotion></circle><circle r="7" fill="var(--ultra)" stroke="#FBF9F5" stroke-width="2"><animateMotion dur="5.5s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;.82;1" calcMode="spline" keySplines=".3 0 .2 1;0 0 1 1"><mpath href="#gdPath"/></animateMotion></circle>';
		svgEl.append(g);
	}

	let typingTimer: number | undefined;
	function triggerQuoteTyping() {
		if (typingTimer) window.clearInterval(typingTimer);
		qTyped = '';
		let i = 0;
		typingTimer = window.setInterval(() => {
			qTyped = qTypeFull.slice(0, ++i);
			if (i >= qTypeFull.length && typingTimer) {
				window.clearInterval(typingTimer);
				typingTimer = undefined;
			}
		}, 75);
	}

	onMount(() => {
		const cleanups: (() => void)[] = [];
		day = countdown.day || null;
		cleanups.push(countdown.start());
		githubStars.load();

		const reduceMotion =
			typeof window.matchMedia === 'function'
				? !window.matchMedia('(prefers-reduced-motion: no-preference)').matches
				: true;
		const still = Boolean(navigator.webdriver) || reduceMotion;
		introActive = !still;
		// Start the headline quote blank so it types in when the section arrives.
		if (!still) qTyped = '';

		// Loader on fresh landing and page refreshes when motion is allowed.
		let seen: boolean;
		try {
			const nav = performance.getEntriesByType('navigation')[0] as
				PerformanceNavigationTiming | undefined;
			const navType = nav?.type ?? 'navigate';
			const internal = Boolean(
				document.referrer && new URL(document.referrer).origin === location.origin
			);
			seen = navType === 'back_forward' || (navType === 'navigate' && internal);
		} catch {
			seen = false;
		}
		if (!still && !seen) {
			loaderWithCurtain = true;
			loaderVisible = true;
			const t0 = performance.now();
			const D = 880;
			let rafId = 0;
			const tickLoader = (now: number) => {
				const p = Math.min(1, Math.max(0, (now - t0) / D));
				loaderNum = String(Math.round(p * 100)).padStart(3, '0');
				if (p < 1) rafId = requestAnimationFrame(tickLoader);
			};
			rafId = requestAnimationFrame(tickLoader);
			const lift = () => {
				loaderOut = true;
				window.setTimeout(() => {
					loaderVisible = false;
				}, 730);
			};
			const tOut = window.setTimeout(lift, D + 140);
			cleanups.push(() => {
				cancelAnimationFrame(rafId);
				window.clearTimeout(tOut);
			});
		}

		// Sync initial GPU figure readout & assemble flag.
		syncGpuFigEffects(false);
		figAssembleEnabled = true;

		// Hero subject rotation.
		if (!still) {
			const subjInterval = window.setTimeout(() => {
				const id = window.setInterval(() => {
					prevSubjIdx = subjIdx;
					subjIdx = (subjIdx + 1) % SUBJ.length;
					window.setTimeout(() => {
						prevSubjIdx = null;
					}, 700);
				}, 2600);
				cleanups.push(() => window.clearInterval(id));
			}, 2400);
			cleanups.push(() => window.clearTimeout(subjInterval));

			// Case studies auto-advance; paused while the pointer or focus is inside the section.
			const caseId = window.setInterval(() => {
				if (!casePaused && !document.hidden) pickCase((curCase + 1) % CASES.length);
			}, CASE_MS);
			cleanups.push(() => window.clearInterval(caseId));

			// Curriculum rotating company.
			const rotId = window.setInterval(() => {
				rotSwapping = true;
				window.setTimeout(() => {
					rotIdx = (rotIdx + 1) % ROT.length;
					rotSwapping = false;
				}, 200);
			}, 1300);
			cleanups.push(() => window.clearInterval(rotId));
		}

		// IntersectionObserver reveals & plate choreography.
		if (!still && 'IntersectionObserver' in window) {
			// eslint-disable-next-line svelte/prefer-svelte-reactivity
			const started = new Set<string>();
			let bigmarkLiveTimer: number | undefined;
			let trustLoop: number | undefined;
			let trustVisible = false;
			let countRaf = 0;
			const runLearnerCount = (from: number) => {
				cancelAnimationFrame(countRaf);
				const t0 = performance.now();
				const dur = from > 0 ? 900 : 1070;
				const step = (now: number) => {
					const p = Math.min(1, Math.max(0, (now - t0) / dur));
					const eased = 1 - Math.pow(1 - p, 4);
					learnerCount = Math.round(from + (8000 - from) * eased);
					if (p < 1) countRaf = requestAnimationFrame(step);
				};
				countRaf = requestAnimationFrame(step);
			};

			document.querySelectorAll<HTMLElement>('.quotes [data-r]').forEach((el, i) => {
				el.style.setProperty('--rd', `${i * 0.06}s`);
			});

			if (bigmarkEl) bigmarkEl.classList.add('armed');

			const io = new IntersectionObserver(
				(entries) => {
					for (const entry of entries) {
						const t = entry.target as HTMLElement;
						if (!entry.isIntersecting) {
							if (t === trustNumEl) trustVisible = false;
							if (t === infBoxEl) pauseInf();
							if (t === gpuSectionEl) pauseGpuTour();
							if (t.hasAttribute('data-r')) t.classList.remove('in');
							continue;
						}
						if (t.hasAttribute('data-r')) t.classList.add('in');

						if (t === bigmarkEl && bigmarkEl) {
							bigmarkEl.classList.remove('lit', 'live');
							requestAnimationFrame(() => bigmarkEl?.classList.add('lit'));
							if (bigmarkLiveTimer) window.clearTimeout(bigmarkLiveTimer);
							bigmarkLiveTimer = window.setTimeout(() => bigmarkEl?.classList.add('live'), 1600);
							continue;
						}
						if (t === trustNumEl) {
							// Full count-up on first view, then a short re-roll into 8,000
							// every few seconds while the number stays on screen.
							trustVisible = true;
							runLearnerCount(started.has('trustNum') ? 7900 : 0);
							started.add('trustNum');
							if (!trustLoop) {
								trustLoop = window.setInterval(() => {
									if (trustVisible && !document.hidden) runLearnerCount(7900);
								}, 4200);
							}
							continue;
						}
						if (t === infBoxEl) {
							if (!infHeld) playInf();
							continue;
						}
						if (t === gpuSectionEl) {
							startGpuTour();
							continue;
						}
						if (t === gdPlateEl) {
							t.querySelectorAll('.draw').forEach((p, i) => drawStroke(p, i));
							window.setTimeout(attachRollingBall, 930);
							continue;
						}
						t.querySelectorAll('.draw').forEach((p, i) => drawStroke(p, i));
					}
				},
				{ threshold: 0.18 }
			);

			document.querySelectorAll('[data-r]').forEach((el) => io.observe(el));
			document.querySelectorAll('.ill').forEach((s) => {
				if (s.querySelector('.draw') && !s.closest('#heroPlate,#gdPlate')) io.observe(s);
			});
			if (bigmarkEl) io.observe(bigmarkEl);
			if (infBoxEl) io.observe(infBoxEl);
			if (gpuSectionEl) io.observe(gpuSectionEl);
			if (gdPlateEl) io.observe(gdPlateEl);
			// The headline quote types itself as soon as the testimonial section
			// starts entering the viewport, then retypes every 9 s.
			if (quotesEl) {
				const qio = new IntersectionObserver(
					(entries) => {
						if (!entries.some((e) => e.isIntersecting)) return;
						qio.disconnect();
						triggerQuoteTyping();
						const qInterval = window.setInterval(() => {
							if (!document.hidden) triggerQuoteTyping();
						}, 9000);
						cleanups.push(() => window.clearInterval(qInterval));
					},
					{ rootMargin: '0px 0px -10% 0px' }
				);
				qio.observe(quotesEl);
				cleanups.push(() => qio.disconnect());
			}
			if (trustNumEl) io.observe(trustNumEl);

			cleanups.push(() => {
				io.disconnect();
				if (bigmarkLiveTimer) window.clearTimeout(bigmarkLiveTimer);
				if (trustLoop) window.clearInterval(trustLoop);
				cancelAnimationFrame(countRaf);
			});
		}

		// Footer bigmark cursor proximity glow.
		if (bigmarkEl) {
			const bm = bigmarkEl;
			const svgEl = bm.querySelector('svg');
			if (svgEl) {
				const dots = [...svgEl.querySelectorAll('circle')].map((c) => ({
					c,
					x: Number(c.getAttribute('cx')),
					y: Number(c.getAttribute('cy'))
				}));
				let raf = 0;
				const onMove = (e: PointerEvent) => {
					cancelAnimationFrame(raf);
					raf = requestAnimationFrame(() => {
						const m = svgEl.getScreenCTM?.();
						if (!m || typeof DOMPoint === 'undefined') return;
						const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
						for (const d of dots) {
							d.c.classList.toggle('hot', Math.hypot(d.x - pt.x, d.y - pt.y) < 16);
						}
					});
				};
				const onLeave = () => {
					for (const d of dots) d.c.classList.remove('hot');
				};
				bm.addEventListener('pointermove', onMove);
				bm.addEventListener('pointerleave', onLeave);
				cleanups.push(() => {
					cancelAnimationFrame(raf);
					bm.removeEventListener('pointermove', onMove);
					bm.removeEventListener('pointerleave', onLeave);
				});
			}
		}

		// Pen drawings redraw on pointer hover.
		if (!still) {
			document.querySelectorAll<HTMLElement>('.ill').forEach((s) => {
				if (!s.querySelector('.draw') || s.closest('#heroPlate,#gdPlate')) return;
				let last = 0;
				const onEnter = () => {
					const n = Date.now();
					if (n - last < 2500) return;
					last = n;
					s.querySelectorAll('.draw').forEach((p, i) => drawStroke(p, i));
				};
				s.addEventListener('pointerenter', onEnter);
				cleanups.push(() => s.removeEventListener('pointerenter', onEnter));
			});
		}

		return () => {
			stopRingTimer();
			stopGpuTour();
			stopInf();
			if (infLoop) window.clearTimeout(infLoop);
			if (swapTimer) window.clearTimeout(swapTimer);
			if (typingTimer) window.clearInterval(typingTimer);
			for (const fn of cleanups) fn();
		};
	});
</script>

<SEO
	title="TrenTorch: The Open-Source LeetCode for ML, CUDA and Inference"
	description={`The open-source LeetCode for ML: become the top 1% of engineers. ${data.allProblemsTotal.toLocaleString('en-US')}+ free problems in ML, inference, CUDA kernels and DSA run in your browser. No paywalls.`}
	path="/"
	jsonLd={[...buildSiteJsonLd(), buildFaqJsonLd(faq)]}
/>

<!-- eslint-disable svelte/no-at-html-tags -- all SVG/brand markup comes from internal static illustration helpers -->
<div class="tt-landing" class:intro={introActive} class:curtain={loaderWithCurtain}>
	<LandingMarginalia />

	{#if loaderVisible}
		<div
			class="loader"
			class:out={loaderOut}
			id="loader"
			aria-hidden="true"
			onclick={() => {
				loaderOut = true;
				window.setTimeout(() => {
					loaderVisible = false;
				}, 730);
			}}
		>
			<div class="ld-in">
				<img class="ld-torch" src="/logo-mark.png" alt="" width="64" height="100" />
				{@html dotMarkSvg}
				<div class="ld-meta">
					<span>The engineering of intelligence</span><b>{loaderNum}</b>
				</div>
			</div>
		</div>
	{/if}

	<!-- Speed-run / Daily POTD pill -->
	<aside class="sr" aria-label={todaysPotd ? todaysPotd.question.title : 'Problem of the Day'}>
		<div class="wrap">
			{#if todaysPotd}
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					class="sr-p"
					href={resolve('/ide/[id]', { id: todaysPotd.question.slug }) + '?src=potd'}
					title={`${todaysPotd.question.title} · ${todaysPotd.question.difficulty}`}
					onclick={gateBehindSignIn}
				>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
					<span class="sr-tag">
						<i></i><span class="sr-title">{todaysPotd.question.title}</span>
					</span>
					<span class="sr-clock" aria-label="Time left today">{countdown.time || '--:--:--'}</span>
					<span class="sr-go">
						Try now<svg viewBox="0 0 16 16" aria-hidden="true">
							<path
								d="M3 8h10M9 4l4 4-4 4"
								fill="none"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</span>
				</a>
			{:else}
				<a
					class="sr-p"
					href={resolve('/potd')}
					title="Today's Problem of the Day"
					onclick={gateBehindSignIn}
				>
					<span class="sr-tag"><i></i><span class="sr-title">Problem of the Day</span></span>
					<span class="sr-clock" aria-label="Time left today">{countdown.time || '--:--:--'}</span>
					<span class="sr-go">
						Try now<svg viewBox="0 0 16 16" aria-hidden="true">
							<path
								d="M3 8h10M9 4l4 4-4 4"
								fill="none"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</span>
				</a>
			{/if}
		</div>
	</aside>

	<main id="main">
		<!-- HERO -->
		<section class="hero" aria-labelledby="h1">
			<div class="wrap g12">
				<div class="hero-copy">
					<div class="label" style="--i:0">
						<span class="sq" aria-hidden="true"></span>The engineering of intelligence <b>/ 001</b>
					</div>
					<h1 id="h1" aria-label="Learn machine learning by building it.">
						<span class="w" style="--i:1" aria-hidden="true">Learn</span>
						<span class="w hrot" style="--i:2" aria-hidden="true">
							{#each SUBJ as phrase, idx (phrase)}
								<span
									class="it"
									class:on={idx === subjIdx}
									class:out={idx === prevSubjIdx}
									aria-hidden={idx !== subjIdx}
								>
									{#each splitSubjectWords(phrase) as wd, wi (wd.word + wi)}
										{wi > 0 ? ' ' : ''}<span class="wd">
											{#each wd.chars as c (c.ci)}<span class="ch" style={`--ci:${c.ci}`}>
													{c.ch}
												</span>{/each}
										</span>
									{/each}
								</span>
							{/each}
						</span>
						<span class="w" style="--i:4" aria-hidden="true">by</span>
						<span class="w" style="--i:5" aria-hidden="true">building</span>
						<span class="w" style="--i:6" aria-hidden="true">it<span class="stop">.</span></span>
					</h1>
					<p class="lede" style="--i:7">
						The open-source platform to become the top 1% of engineers. Learn ML, inference, CUDA
						kernels, and DSA from scratch — free, no paywalls.
					</p>
					<div class="stats" style="--i:8">
						<div><b>Stay ahead</b><span>of the top 1% of engineers</span></div>
						<div><b>Go deeper</b><span>from the math to the kernel</span></div>
						<div><b>Pay nothing</b><span>free and open source, forever</span></div>
					</div>
					<div class="ctas" style="--i:9">
						<a class="btn btn-ink" href={resolve('/problemset')} onclick={gateBehindSignIn}>
							Explore TrenTorch <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
								<path
									d="M2 8h11M9 4l4 4-4 4"
									fill="none"
									stroke="currentColor"
									stroke-width="1.6"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</a>
						<a class="tlink" href={resolve('/modules')}>Browse curriculum</a>
					</div>
				</div>
				<div class="hero-plate" id="heroPlate" style="--i:4">
					<HeroNetwork />
				</div>
			</div>
			<HeroTerrain />
		</section>

		<!-- LEARNERS -->
		<section class="trust" id="trust" aria-labelledby="h2trust">
			<div class="wrap trust-hero" data-r>
				<div class="label">
					<span class="sq" aria-hidden="true"></span>A community learning in public
				</div>
				<h2 id="h2trust">
					<b class="big" bind:this={trustNumEl}>{learnerCount.toLocaleString('en-US')}+</b>
					<span class="big-sub">builders, already learning by building.</span>
				</h2>
				<div class="trust-pills">
					<a class="trust-gh" href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
						<svg viewBox="0 0 16 16" aria-hidden="true">
							<path
								fill="#E3B341"
								d="M8 .75l2.2 4.6 5.05.66-3.7 3.5.94 5L8 12.1l-4.5 2.4.95-5L.75 6l5.05-.66z"
							/>
						</svg>
						<b>{formatStars(githubStars.count)}</b> stars on GitHub, all of it open source
					</a>
					<a
						class="trust-gh"
						href="https://vercel.com/oss"
						target="_blank"
						rel="noopener noreferrer"
					>
						<svg viewBox="0 0 16 16" aria-hidden="true">
							<path fill="currentColor" d="M8 1.5l7 12.5H1z" />
						</svg>
						Selected for the <b>Vercel OSS Program</b>
					</a>
				</div>
			</div>

			<div class="wrap trust-top narrow">
				<div class="label">Signing up from</div>
				<div class="r"><span>Signup email domains. Not endorsements.</span></div>
			</div>

			<div class="marq wrap">
				<div class="marq-track">
					<ul>
						{#each LEARNER_ORGS as org (org.name)}
							<li class="lg">
								{#if org.logo}
									<img
										src={org.logo}
										alt={org.withName ? '' : org.name}
										width={org.w}
										height={org.h}
										loading="lazy"
									/>
								{/if}
								{#if !org.logo || org.withName}
									<span>{org.name}</span>
								{/if}
							</li>
						{/each}
					</ul>
					<ul aria-hidden="true">
						{#each LEARNER_ORGS as org (`dup-${org.name}`)}
							<li class="lg">
								{#if org.logo}
									<img src={org.logo} alt="" width={org.w} height={org.h} loading="lazy" />
								{/if}
								{#if !org.logo || org.withName}
									<span>{org.name}</span>
								{/if}
							</li>
						{/each}
					</ul>
				</div>
			</div>

			<div class="wrap q-head" data-r>
				<div class="label"><span class="sq" aria-hidden="true"></span>In their words</div>
				<h3>What engineers say after learning with it.</h3>
			</div>

			<div class="quotes q-bleed" aria-label="What learners say" bind:this={quotesEl}>
				<figure
					class="q q-lead"
					data-r
					onpointerenter={() => {
						if (introActive) triggerQuoteTyping();
					}}
				>
					<a
						class="q-link"
						href="https://lnkd.in/p/dUNc5pqD"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Read Harsh Jain's post on LinkedIn"
					></a>
					<span class="q-src">{@html brandLogoSvg('linkedin')}</span>
					<blockquote>
						<p class="q-big" aria-label="“Leetcode of ML.”">
							<span aria-hidden="true">
								{qTyped}<i class="caret"></i><span class="q-rest">
									{qTypeFull.slice(qTyped.length)}
								</span>
							</span>
						</p>
						<p>
							A completely free and open-source platform to learn ML, inference, and CUDA and
							actually practice what you learn through coding problems with ratings and POTDs.
							Inspired from things like Harvard CS249r and made the concepts easier to understand
							and more practical to implement.
						</p>
					</blockquote>
					<figcaption>
						<img src="/testimonials/harsh-jain.png" alt="" width="40" height="40" loading="lazy" />
						<span>
							<b>
								Harsh Jain
								<svg class="tick gold" viewBox="0 0 22 22" aria-label="Verified">
									<path
										fill="#D4A11E"
										d="M20.4 11c0-1.3-.8-2.4-1.9-2.9.4-1.2.2-2.6-.7-3.5s-2.3-1.1-3.5-.7C13.8 2.8 12.6 2 11.3 2S8.8 2.8 8.3 3.9c-1.2-.4-2.6-.2-3.5.7s-1.1 2.3-.7 3.5C3 8.6 2.2 9.7 2.2 11s.8 2.4 1.9 2.9c-.4 1.2-.2 2.6.7 3.5s2.3 1.1 3.5.7c.5 1.1 1.7 1.9 3 1.9s2.4-.8 2.9-1.9c1.2.4 2.6.2 3.5-.7s1.1-2.3.7-3.5c1.2-.5 2-1.6 2-2.9z"
									/><path fill="#fff" d="M9.8 14.6 6.9 11.7l1.2-1.2 1.7 1.7 4.2-4.2 1.2 1.2z" />
								</svg>
							</b>
							NSUT ’29, CSE
						</span>
					</figcaption>
				</figure>

				<div class="qwall" role="region" aria-label="Posts from learners. Hover to pause.">
					<div class="qrow">
						<div class="qtrack">
							<div class="qset">
								{#each ROW_ONE_QUOTES as item (item.url)}
									<a class="qc" href={item.url} target="_blank" rel="noopener noreferrer">
										<span class="q-src">{@html brandLogoSvg('x')}</span>
										<p>{item.text}</p>
										<span class="qc-by">
											<img src={item.img} alt="" width="34" height="34" loading="lazy" />
											<span>
												<b>
													{item.name}
													{#if item.verified}
														<svg class="tick" viewBox="0 0 22 22" aria-label="Verified">
															<path
																fill="#1D9BF0"
																d="M20.4 11c0-1.3-.8-2.4-1.9-2.9.4-1.2.2-2.6-.7-3.5s-2.3-1.1-3.5-.7C13.8 2.8 12.6 2 11.3 2S8.8 2.8 8.3 3.9c-1.2-.4-2.6-.2-3.5.7s-1.1 2.3-.7 3.5C3 8.6 2.2 9.7 2.2 11s.8 2.4 1.9 2.9c-.4 1.2-.2 2.6.7 3.5s2.3 1.1 3.5.7c.5 1.1 1.7 1.9 3 1.9s2.4-.8 2.9-1.9c1.2.4 2.6.2 3.5-.7s1.1-2.3.7-3.5c1.2-.5 2-1.6 2-2.9z"
															/><path
																fill="#fff"
																d="M9.8 14.6 6.9 11.7l1.2-1.2 1.7 1.7 4.2-4.2 1.2 1.2z"
															/>
														</svg>
													{/if}
												</b>
												{item.handle}
											</span>
										</span>
									</a>
								{/each}
							</div>
							<div class="qset" aria-hidden="true">
								{#each ROW_ONE_QUOTES as item (`dup1-${item.url}`)}
									<a
										class="qc"
										href={item.url}
										target="_blank"
										rel="noopener noreferrer"
										tabindex="-1"
									>
										<span class="q-src">{@html brandLogoSvg('x')}</span>
										<p>{item.text}</p>
										<span class="qc-by">
											<img src={item.img} alt="" width="34" height="34" loading="lazy" />
											<span>
												<b>
													{item.name}
													{#if item.verified}
														<svg class="tick" viewBox="0 0 22 22" aria-label="Verified">
															<path
																fill="#1D9BF0"
																d="M20.4 11c0-1.3-.8-2.4-1.9-2.9.4-1.2.2-2.6-.7-3.5s-2.3-1.1-3.5-.7C13.8 2.8 12.6 2 11.3 2S8.8 2.8 8.3 3.9c-1.2-.4-2.6-.2-3.5.7s-1.1 2.3-.7 3.5C3 8.6 2.2 9.7 2.2 11s.8 2.4 1.9 2.9c-.4 1.2-.2 2.6.7 3.5s2.3 1.1 3.5.7c.5 1.1 1.7 1.9 3 1.9s2.4-.8 2.9-1.9c1.2.4 2.6.2 3.5-.7s1.1-2.3.7-3.5c1.2-.5 2-1.6 2-2.9z"
															/><path
																fill="#fff"
																d="M9.8 14.6 6.9 11.7l1.2-1.2 1.7 1.7 4.2-4.2 1.2 1.2z"
															/>
														</svg>
													{/if}
												</b>
												{item.handle}
											</span>
										</span>
									</a>
								{/each}
							</div>
						</div>
					</div>

					<div class="qrow rev">
						<div class="qtrack">
							<div class="qset">
								{#each ROW_TWO_QUOTES as item (item.url)}
									<a class="qc" href={item.url} target="_blank" rel="noopener noreferrer">
										<span class="q-src">{@html brandLogoSvg('x')}</span>
										<p>{item.text}</p>
										<span class="qc-by">
											<img src={item.img} alt="" width="34" height="34" loading="lazy" />
											<span>
												<b>
													{item.name}
													{#if item.verified}
														<svg class="tick" viewBox="0 0 22 22" aria-label="Verified">
															<path
																fill="#1D9BF0"
																d="M20.4 11c0-1.3-.8-2.4-1.9-2.9.4-1.2.2-2.6-.7-3.5s-2.3-1.1-3.5-.7C13.8 2.8 12.6 2 11.3 2S8.8 2.8 8.3 3.9c-1.2-.4-2.6-.2-3.5.7s-1.1 2.3-.7 3.5C3 8.6 2.2 9.7 2.2 11s.8 2.4 1.9 2.9c-.4 1.2-.2 2.6.7 3.5s2.3 1.1 3.5.7c.5 1.1 1.7 1.9 3 1.9s2.4-.8 2.9-1.9c1.2.4 2.6.2 3.5-.7s1.1-2.3.7-3.5c1.2-.5 2-1.6 2-2.9z"
															/><path
																fill="#fff"
																d="M9.8 14.6 6.9 11.7l1.2-1.2 1.7 1.7 4.2-4.2 1.2 1.2z"
															/>
														</svg>
													{/if}
												</b>
												{item.handle}
											</span>
										</span>
									</a>
								{/each}
							</div>
							<div class="qset" aria-hidden="true">
								{#each ROW_TWO_QUOTES as item (`dup2-${item.url}`)}
									<a
										class="qc"
										href={item.url}
										target="_blank"
										rel="noopener noreferrer"
										tabindex="-1"
									>
										<span class="q-src">{@html brandLogoSvg('x')}</span>
										<p>{item.text}</p>
										<span class="qc-by">
											<img src={item.img} alt="" width="34" height="34" loading="lazy" />
											<span>
												<b>
													{item.name}
													{#if item.verified}
														<svg class="tick" viewBox="0 0 22 22" aria-label="Verified">
															<path
																fill="#1D9BF0"
																d="M20.4 11c0-1.3-.8-2.4-1.9-2.9.4-1.2.2-2.6-.7-3.5s-2.3-1.1-3.5-.7C13.8 2.8 12.6 2 11.3 2S8.8 2.8 8.3 3.9c-1.2-.4-2.6-.2-3.5.7s-1.1 2.3-.7 3.5C3 8.6 2.2 9.7 2.2 11s.8 2.4 1.9 2.9c-.4 1.2-.2 2.6.7 3.5s2.3 1.1 3.5.7c.5 1.1 1.7 1.9 3 1.9s2.4-.8 2.9-1.9c1.2.4 2.6.2 3.5-.7s1.1-2.3.7-3.5c1.2-.5 2-1.6 2-2.9z"
															/><path
																fill="#fff"
																d="M9.8 14.6 6.9 11.7l1.2-1.2 1.7 1.7 4.2-4.2 1.2 1.2z"
															/>
														</svg>
													{/if}
												</b>
												{item.handle}
											</span>
										</span>
									</a>
								{/each}
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>

		<!-- 01 CURRICULUM -->
		<section class="curr" id="curriculum" aria-labelledby="h2curr">
			<div class="curr-scroll">
				<div class="curr-sticky">
					<div class="wrap curr-head">
						<div class="sec-head">
							<div class="label"><b>01</b> — Curriculum</div>
							<h2 id="h2curr" class="rot-h">
								Build the instincts of <span class="rot" class:swap={rotSwapping} aria-live="off">
									<span class="rot-a">{currentRot.a}</span>
									<span class="rot-co">
										{@html brandLogoSvg(currentRot.k)}
										<span
											class="rot-n"
											style:color={currentRot.k === 'google' || currentRot.k === 'anthropic'
												? 'var(--ink)'
												: BRAND[currentRot.k]}
										>
											{currentRot.n}
										</span>
									</span>
									<span class="rot-r">{currentRot.r}</span>
								</span>.
							</h2>
							<p class="serif-line">Not by watching. By writing every line yourself.</p>
						</div>
						<div class="side tiers">
							<span><i></i>Foundations</span><span><i></i>Core</span><span>
								<i></i>Frontier
							</span><span><i></i>Systems</span>
							<p>
								From tensors to training runs to serving at scale. Read the idea, then write it
								until it runs.
							</p>
						</div>
					</div>

					<div class="curr-track">
						{#each curriculumCards as card (card.slug)}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
							<a class="mod" href={card.href} onclick={gateBehindSignIn}>
								<div class="mod-top">
									<b>{card.num}</b>
									<span class={`tier ${card.tierClass}`}>{card.tier}</span>
								</div>
								{@html card.glyph}
								<h3>{card.title}</h3>
								<ol>
									{#each card.tracks as tName (tName)}
										<li>{tName}</li>
									{/each}
								</ol>
								<div class="go">
									<span>{card.cta}</span>
									<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
										<path
											d="M2 8h11M9 4l4 4-4 4"
											fill="none"
											stroke="currentColor"
											stroke-width="1.6"
											stroke-linecap="round"
											stroke-linejoin="round"
										/>
									</svg>
								</div>
							</a>
						{/each}

						<a class="mod also" href={resolve('/problemset')} onclick={gateBehindSignIn}>
							<div class="mod-top"><span>Also on TrenTorch</span></div>
							<h3>Practice beyond the modules.</h3>
							<ol>
								<li>The problemset <b>{data.problemsetTotal}</b></li>
								<li>CUDA from first principles <b>{data.cuda.problems}</b></li>
								<li>Inference engineering <b>track</b></li>
								<li>Landmark papers <b>annotated</b></li>
								<li>DSA sheet <b>{data.dsaTotal}</b></li>
								<li>Problem of the Day <b>daily</b></li>
							</ol>
							<div class="go">
								<span>Explore TrenTorch</span>
								<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
									<path
										d="M2 8h11M9 4l4 4-4 4"
										fill="none"
										stroke="currentColor"
										stroke-width="1.6"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
								</svg>
							</div>
						</a>
					</div>
					<div class="curr-rail" aria-hidden="true"><i></i></div>
				</div>
			</div>
		</section>

		<!-- 02 CASE STUDIES -->
		<section class="sec cases" aria-labelledby="h2cases">
			<div
				class="wrap g12"
				role="presentation"
				onpointerenter={() => (casePaused = true)}
				onpointerleave={() => (casePaused = false)}
				onfocusin={() => (casePaused = true)}
				onfocusout={() => (casePaused = false)}
			>
				<div class="sec-head" data-r>
					<div class="label"><b>02</b> — Applied machine learning</div>
					<h2 id="h2cases">Problems lifted from production.</h2>
					<p class="copy">
						What ranking, search and mobility teams actually ship, cut down to one function you can
						finish tonight.
					</p>
					<ul class="case-rows">
						{#each CASES as c, idx (c.slug)}
							<li aria-current={curCase === idx ? 'true' : undefined}>
								<button
									type="button"
									onclick={() => pickCase(idx)}
									onmouseenter={() => pickCase(idx)}
									onfocus={() => pickCase(idx)}
								>
									<span class="ix">0{idx + 1}</span>
									<span class="nm">{c.label}</span>
									<span class="lg" class:lg-wide={c.logo === 'uber'}>
										{@html brandLogoSvg(c.logo, false)}
										{#if c.logo !== 'uber'}
											<span>{c.co}</span>
										{/if}
									</span>
									<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
										<path
											d="M2 8h11M9 4l4 4-4 4"
											fill="none"
											stroke="currentColor"
											stroke-width="1.6"
											stroke-linecap="round"
											stroke-linejoin="round"
										/>
									</svg>
								</button>
							</li>
						{/each}
					</ul>
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						class="tlink"
						href={resolve('/problemset') + '?cs=1'}
						style="margin-top:28px"
						onclick={gateBehindSignIn}
					>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
						Browse all case studies
						<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
							<path
								d="M2 8h11M9 4l4 4-4 4"
								fill="none"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</a>
				</div>

				<article class="case-plate" aria-live="polite" data-r="scale">
					<div class="cpl-top">
						<div class="cpl-co cpl-swap" class:out={caseSwapping}>
							<span>{@html brandLogoSvg(activeCase.logo, true)}</span>
							<div>
								<b>{activeCase.co}</b>
								<span>Case study · {activeCase.area}</span>
							</div>
						</div>
						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						<a
							class="cpl-lvl cpl-open"
							href={resolve('/ide/[id]', { id: activeCase.slug }) + '?src=problemset'}
							onclick={gateBehindSignIn}
						>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
							Open in IDE →
						</a>
					</div>
					<div class="cpl-swap" class:out={caseSwapping}>
						<div class="cpl-body">
							<h3>{activeCase.title}</h3>
							<p>{activeCase.st}</p>
						</div>
						<div class="cpl-fig" bind:this={cplFigEl}>
							{@html caseFigureSvg}
						</div>
						<div class="cpl-io">
							<span>{activeCase.ioPrefix}<b>{activeCase.ioResult}</b></span>
							<span>{activeCase.hint}</span>
						</div>
					</div>
				</article>
			</div>
		</section>

		<!-- 03 CUDA -->
		<section class="sec gpu" id="cuda" aria-labelledby="h2gpu" bind:this={gpuSectionEl}>
			<div class="wrap">
				<div class="g12 head">
					<div class="sec-head" data-r>
						<div class="label"><b>03</b> — CUDA &amp; GPU programming</div>
						<h2 id="h2gpu">Think in warps, not loops.</h2>
						<p class="copy">
							Move a stride, watch the memory traffic change, then write the kernel that earns the
							speed-up.
						</p>
						<a class="tlink" href={resolve('/modules/gpu')} onclick={gateBehindSignIn}>
							Explore GPU Programming <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
								<path
									d="M2 8h11M9 4l4 4-4 4"
									fill="none"
									stroke="currentColor"
									stroke-width="1.6"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</a>
					</div>
					<div class="figs">
						<div><b>{data.cuda.chapters}</b><span>chapters of theory</span></div>
						<div><b>{data.cuda.problems}</b><span>interactive kernels</span></div>
						<div><b>{data.cuda.stages}</b><span>stages to multi-GPU</span></div>
					</div>
				</div>

				<div class="g12 gpu-stage" data-r="scale">
					<div class="course">
						<div class="course-top">
							<span>TrenTorch CUDA</span>
							<span>{tourStatus}</span>
						</div>
						<ol>
							{#each GPU_FIG_META as item, idx (item.key)}
								<li>
									<button
										type="button"
										aria-pressed={gpuFig === item.key}
										onclick={() => selectGpuFig(item.key, true)}
									>
										<span class="i">0{idx + 1}</span>
										<span>{item.listLabel}</span>
										<span class="tag">figure</span>
										{#key gpuFig === item.key ? tourBarKey : 0}
											<i
												class="bar"
												class:run={tourActive && gpuFig === item.key}
												aria-hidden="true"
											></i>
										{/key}
									</button>
								</li>
							{/each}
						</ol>
						<div class="course-foot">Read · visualise · write the kernel</div>
					</div>

					<figure
						class="stage"
						onpointerdown={() => {
							if (tourActive) stopGpuTour();
						}}
					>
						<div class="stage-bar">
							<span class="ttl">{activeGpuMeta.title}</span>
							<div>
								{#if gpuFig === 'tile'}
									<div class="seg" role="group" aria-label="Tile">
										{#each TILE_VALS as v (v)}
											<button
												type="button"
												aria-pressed={tileK === v}
												onclick={() => {
													stopGpuTour();
													tileK = v;
													requestAnimationFrame(() => syncGpuFigEffects(true));
												}}
											>
												tile {v + 1}
											</button>
										{/each}
									</div>
								{:else if gpuFig === 'coal'}
									<div class="seg" role="group" aria-label="Stride">
										{#each COAL_STRIDES as v (v)}
											<button
												type="button"
												aria-pressed={coalStride === v}
												onclick={() => {
													stopGpuTour();
													coalStride = v;
													requestAnimationFrame(() => syncGpuFigEffects(true));
												}}
											>
												stride {v}
											</button>
										{/each}
									</div>
								{:else if gpuFig === 'bank'}
									<div class="seg" role="group" aria-label="Stride">
										{#each BANK_STRIDES as v (v)}
											<button
												type="button"
												aria-pressed={bankStride === v}
												onclick={() => {
													stopGpuTour();
													bankStride = v;
													requestAnimationFrame(() => syncGpuFigEffects(true));
												}}
											>
												stride {v}
											</button>
										{/each}
									</div>
								{:else if gpuFig === 'ring'}
									<div class="seg">
										<button type="button" onclick={toggleRingPlay}>
											{ringPlaying ? 'Pause' : 'Play'}
										</button>
										<button type="button" onclick={stepRing}>Step</button>
										<button type="button" onclick={resetRing}>Reset</button>
									</div>
								{/if}
							</div>
						</div>
						<div class="stage-fig" bind:this={figBoxEl}>
							{@html activeGpuSvg}
						</div>
						<figcaption class="stage-cap">
							<span>{activeGpuMeta.cap}</span>
							<span class="ro">{figReadout}</span>
						</figcaption>
					</figure>
				</div>
			</div>
		</section>

		<!-- 04 PAPERS -->
		<section class="sec papers lazy" aria-labelledby="h2papers">
			<div class="wrap g12">
				<div class="reader-wrap" id="reader" data-r="scale">
					<div class="lp-reader" aria-label="Paper reader preview">
						<div class="rd-top">
							<span>papers / transformers / attention-is-all-you-need</span>
							<span>p. 4 / 15</span>
						</div>
						<div class="rd-tools">
							<div class="seg" aria-hidden="true">
								<button tabindex="-1" type="button">Read</button><button
									tabindex="-1"
									type="button"
								>
									Draw
								</button><button tabindex="-1" type="button" aria-pressed="true">
									Highlight
								</button><button tabindex="-1" type="button">Text</button><button
									tabindex="-1"
									type="button"
								>
									Erase
								</button>
							</div>
							<div class="swatches" aria-hidden="true">
								<i style="background:#F8DADA" class="on"></i>
								<i style="background:#D11F1F"></i>
								<i style="background:#B8755C"></i>
								<i style="background:#171820"></i>
							</div>
							<span class="saved">saved in this browser</span>
						</div>
						<div
							class="rd-prog"
							role="progressbar"
							aria-label="Reading progress"
							aria-valuenow={34}
							aria-valuemin={0}
							aria-valuemax={100}
						>
							<i></i>
						</div>
						<div class="rd-body">
							<div class="page">
								<div class="sec-no">§3.2.1 · Vaswani et al., 2017</div>
								<h4>Scaled Dot-Product Attention</h4>
								<p>
									Each query is compared with every key. <mark>
										The scores are divided by the square root of the key dimension
									</mark>, passed through a softmax, and used to weight the values.
								</p>
								<div class="eqn">
									Attention(Q, K, V) = softmax(QKᵀ / <span class="ring">
										√dₖ<svg viewBox="0 0 60 30" preserveAspectRatio="none" aria-hidden="true">
											<path d="M8 20C2 10 14 2 31 3s28 8 23 17c-5 8-27 10-41 5" />
										</svg>
									</span>) V
								</div>
								<div class="annot">
									<svg viewBox="0 0 40 18" aria-hidden="true">
										<path
											d="M2 14C12 4 24 2 38 6M32 2l6 4-5 5"
											fill="none"
											stroke="#D11F1F"
											stroke-width="1.4"
											stroke-linecap="round"
											stroke-linejoin="round"
										/>
									</svg>keeps softmax out of its flat, tiny-gradient tails
								</div>
							</div>
							<div class="notes">
								<div class="hd"><span>Notes</span><span>3</span></div>
								<div class="note">
									<b>§3.2.1</b>Without the √dₖ scale, large dot products saturate softmax and
									gradients vanish.
								</div>
								<div class="note">
									<b>§3.2.2</b>Multi-head: h smaller attentions in parallel, then concatenate.
								</div>
								<div class="note">
									<b>TODO</b>Implement scaled_dot_product_attention in the exercises.
								</div>
							</div>
						</div>
					</div>
				</div>
				<div class="sec-head" data-r>
					<div class="label"><b>04</b> — Research papers</div>
					<h2 id="h2papers">Read the paper. Mark it up. Then build it.</h2>
					<p class="copy">
						The papers that built the field, from backpropagation to the transformer, with exercises
						that make you implement each idea.
					</p>
					<div class="feats">
						<span>Highlight</span><span>Annotate</span><span>Notes</span><span>Progress</span>
					</div>
					<a
						class="tlink"
						href={resolve('/papers')}
						style="margin-top:28px"
						onclick={gateBehindSignIn}
					>
						Browse the papers <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
							<path
								d="M2 8h11M9 4l4 4-4 4"
								fill="none"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</a>
				</div>
			</div>
		</section>

		<!-- 05 INFERENCE -->
		<section class="sec infer lazy" style="padding-top:0" aria-labelledby="h2infer">
			<div class="wrap">
				<div class="g12 head">
					<div class="sec-head" data-r>
						<div class="label"><b>05</b> — Frontier AI &amp; inference</div>
						<h2 id="h2infer">Watch a model think, one token at a time.</h2>
						<p class="copy">
							Prefill, decode, the KV cache and the memory it quietly eats. You build every piece of
							the serving path.
						</p>
						<a class="tlink" href={resolve('/modules/inference')} onclick={gateBehindSignIn}>
							Explore Inference track <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
								<path
									d="M2 8h11M9 4l4 4-4 4"
									fill="none"
									stroke="currentColor"
									stroke-width="1.6"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</a>
					</div>
				</div>
				<div class="g12 infer-stage">
					<figure class="inf-plate" data-r>
						<div class="bar">
							<span class="label">Prefill → decode · conceptual demonstration</span>
							<div class="seg">
								<button type="button" onclick={onInfPlayClick}>
									{infPlaying ? 'Pause' : 'Play'}
								</button>
								<button type="button" onclick={onInfStepClick}>Step</button>
								<button type="button" onclick={onInfResetClick}>Reset</button>
							</div>
						</div>
						<div class="fig" id="infBox" bind:this={infBoxEl}>
							{@html infSvg}
						</div>
					</figure>
					<div class="kv" data-r>
						<div class="label">KV cache memory · gqa_memory_advantage</div>
						<div class="fx">2 · b · l · t · h<sub>kv</sub> · d · bytes</div>
						<div class="ctl">
							<div>
								<span class="label" style="display:block;margin-bottom:10px">Attention</span>
								<div class="seg">
									{#each [32, 8, 1] as h (h)}
										<button
											type="button"
											aria-pressed={kvHeads === h}
											onclick={() => (kvHeads = h)}
										>
											{h === 32 ? 'MHA · 32' : h === 8 ? 'GQA · 8' : 'MQA · 1'}
										</button>
									{/each}
								</div>
							</div>
							<div>
								<label for="kvT">
									Context <output>{kvTokens.toLocaleString('en-US')} tokens</output>
								</label>
								<input type="range" id="kvT" min="0" max="7" step="1" bind:value={kvTIdx} />
							</div>
							<div>
								<label for="kvB">
									Batch <output>{kvBatch} sequence{kvBatch > 1 ? 's' : ''}</output>
								</label>
								<input type="range" id="kvB" min="0" max="6" step="1" bind:value={kvBIdx} />
							</div>
						</div>
						<div class="out"><b>{kvOutText}</b><span>GB of KV cache</span></div>
						<div class="meter" class:over={kvOver}>
							<i style:width={`${kvMeterPct}%`}></i>
						</div>
						<div class="fit">{kvFitText}</div>
						<p class="disc">
							Example model: 32 layers, 32 query heads, head dimension 128, fp16. The formula is the
							one you implement in the problem.
						</p>
					</div>
				</div>
			</div>
		</section>

		<!-- 06 PHILOSOPHY -->
		<section class="sec why lazy" aria-labelledby="h2why">
			<div class="wrap">
				<div class="label" style="margin-bottom:26px"><b>06</b> — Beyond writing code</div>
				<div class="stmt" id="h2why">
					<p class="split">
						{#each WHY_LINE_1 as word, i (word + i)}{i > 0 ? ' ' : ''}<span class="w">
								{word}
							</span>{/each}
					</p>
					<p class="serif split">
						{#each WHY_LINE_2 as word, i (word + i)}{i > 0 ? ' ' : ''}<span class="w">
								{word}
							</span>{/each}
					</p>
				</div>
				<div class="graph" data-r>
					{@html graphSvg}
				</div>
				<div class="tag">
					<span class="label">Understand what happens beneath the abstraction.</span>
					<span class="label">Fig. 06 · forward pass in ink, gradients in ultramarine</span>
				</div>
			</div>
		</section>

		<!-- 07 FREE -->
		<section class="sec free lazy" aria-labelledby="h2free">
			<div class="wrap">
				<div class="g12">
					<div class="sec-head" data-r>
						<div class="label"><b>07</b> — Free, forever</div>
						<h2 id="h2free">Knowledge this foundational should be free.</h2>
						<ul class="pledges">
							<li>Free forever</li>
							<li>No subscriptions</li>
							<li>We never sell your data</li>
							<li>Funded by sponsorships and donations</li>
						</ul>
						<div class="ctas">
							<a class="btn btn-ink" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
								Support TrenTorch <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
									<path
										d="M2 8h11M9 4l4 4-4 4"
										fill="none"
										stroke="currentColor"
										stroke-width="1.6"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
								</svg>
							</a>
						</div>
					</div>
					<div class="free-plate" id="gdPlate" data-r bind:this={gdPlateEl}>
						{@html gdSvg}
					</div>
				</div>
				<div class="infra" data-r>
					<div><span class="label">Hosting &amp; OSS support</span>Vercel · Mintlify</div>
					<div>
						<span class="label">Source</span><a
							href={GITHUB_URL}
							target="_blank"
							rel="noopener noreferrer"
						>
							github.com/TrenTorch
						</a>
					</div>
					<div>
						<span class="label">Updates</span><a
							href="https://x.com/TrenTorch"
							target="_blank"
							rel="noopener noreferrer"
						>
							@TrenTorch on X
						</a>
					</div>
					<div>
						<span class="label">Contact</span><a href={resolve('/contact')}>
							engineering@trentorch.com
						</a>
					</div>
				</div>
			</div>
		</section>

		<!-- LOOK INSIDE -->
		<section class="sec inside lazy" aria-labelledby="h2inside">
			<div class="wrap">
				<div class="sec-head" data-r>
					<div class="label"><span class="sq" aria-hidden="true"></span>Look inside</div>
					<h2 id="h2inside">Open a page and start writing.</h2>
					<p class="copy">
						Three real pages from the platform, redesigned: a CUDA chapter with a live figure, the
						problem workspace, and a paper read line by line.
					</p>
				</div>
				<div class="ins-grid">
					<a
						class="ins"
						href={resolve('/modules/gpu/theory/[chapter]', { chapter: 'global-memory-coalescing' })}
						data-r
						style="--rd:0s"
						onclick={gateBehindSignIn}
					>
						<div class="ins-ill">{@html insideGpuSvg}</div>
						<span class="label">GPU Programming · D1</span>
						<h3>Global memory coalescing</h3>
						<p>Theory, a figure you can drive, check-yourself questions and the practice kernel.</p>
						<span class="go">
							Read the chapter <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
								<path
									d="M2 8h11M9 4l4 4-4 4"
									fill="none"
									stroke="currentColor"
									stroke-width="1.6"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</span>
					</a>
					<a
						class="ins"
						href={resolve('/problemset')}
						data-r
						style="--rd:.12s"
						onclick={gateBehindSignIn}
					>
						<div class="ins-ill">{@html insideProblemSvg}</div>
						<span class="label">Problemset · workspace</span>
						<h3>Statement, editor, hints, tests</h3>
						<p>
							Python runs in your browser. The CUDA kernel runs on a small simulator that measures
							coalescing.
						</p>
						<span class="go">
							Solve a problem <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
								<path
									d="M2 8h11M9 4l4 4-4 4"
									fill="none"
									stroke="currentColor"
									stroke-width="1.6"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</span>
					</a>
					<a
						class="ins"
						href={resolve('/papers/[slug]', { slug: 'attention-is-all-you-need' })}
						data-r
						style="--rd:.24s"
						onclick={gateBehindSignIn}
					>
						<div class="ins-ill">{@html insidePaperSvg}</div>
						<span class="label">Research papers · 2017</span>
						<h3>Attention Is All You Need</h3>
						<p>
							Every section in plain words, symbols you can hover, worked examples, then code the
							core idea.
						</p>
						<span class="go">
							Read the paper <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
								<path
									d="M2 8h11M9 4l4 4-4 4"
									fill="none"
									stroke="currentColor"
									stroke-width="1.6"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</span>
					</a>
				</div>
			</div>
		</section>

		<!-- FAQ: the same words are in the FAQPage structured data -->
		<section class="faq" aria-labelledby="h2faq">
			<div class="wrap">
				<div class="sec-head" data-r>
					<div class="label"><span class="sq" aria-hidden="true"></span>Questions</div>
					<h2 id="h2faq">Straight answers.</h2>
				</div>
				<div class="faq-list" data-r>
					{#each faq as item (item.question)}
						<details>
							<summary>{item.question}</summary>
							<p>{item.answer}</p>
						</details>
					{/each}
				</div>
			</div>
		</section>

		<!-- CLOSING -->
		<section class="closing" aria-labelledby="h2close">
			<div class="wrap">
				<div class="close-in" data-r>
					<div class="label"><span class="sq" aria-hidden="true"></span>Your first commit</div>
					<h2 id="h2close">Start with one function.</h2>
					<p class="close-serif">softmax today. A transformer by the end of the month.</p>
					<div class="ctas">
						<a class="btn btn-light" href={resolve('/problemset')} onclick={gateBehindSignIn}>
							Explore TrenTorch <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
								<path
									d="M2 8h11M9 4l4 4-4 4"
									fill="none"
									stroke="currentColor"
									stroke-width="1.6"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</a>
						<a class="tlink tlink-light" href={resolve('/modules')}>
							Browse curriculum <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true">
								<path
									d="M2 8h11M9 4l4 4-4 4"
									fill="none"
									stroke="currentColor"
									stroke-width="1.6"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</a>
					</div>
				</div>
				<div class="close-ill" aria-hidden="true">
					{@html closingSvg}
				</div>
			</div>
		</section>
	</main>

	<footer class="tt-footer">
		<div class="wrap">
			<div class="foot">
				<div>
					<span class="label">TrenTorch</span>
					<p style="color:var(--ink-2);max-width:32ch;font-size:14.5px">
						An open learning institution for machine learning, GPUs and inference. Built by
						<a href="https://x.com/rockyt07" target="_blank" rel="noopener noreferrer">
							Shashank Tripathi
						</a>,
						<a href="https://x.com/aadityansha_06" target="_blank" rel="noopener noreferrer">
							Aadityansha Verma
						</a>,
						<a href="https://x.com/ShivtejG236" target="_blank" rel="noopener noreferrer">
							Shivtej Gaikwad
						</a>, and
						<a href="https://x.com/maanas_tyagi" target="_blank" rel="noopener noreferrer">
							Maanas Tyagi
						</a>.
					</p>
				</div>
				<div>
					<span class="label">Practice</span>
					<ul>
						<li><a href={resolve('/problemset')} onclick={gateBehindSignIn}>Problemset</a></li>
						<li><a href={resolve('/modules')}>Modules</a></li>
						<li>
							<a href={resolve('/modules/software')} onclick={gateBehindSignIn}>DSA Sheet</a>
						</li>
						<li>
							<a href={resolve('/potd')} onclick={gateBehindSignIn}>Problem of the Day</a>
						</li>
					</ul>
				</div>
				<div>
					<span class="label">Learn</span>
					<ul>
						<li>
							<a href={resolve('/modules/gpu')} onclick={gateBehindSignIn}>GPU Programming</a>
						</li>
						<li>
							<a href={resolve('/modules/inference')} onclick={gateBehindSignIn}>Inference</a>
						</li>
						<li>
							<a href={resolve('/papers')} onclick={gateBehindSignIn}>Research papers</a>
						</li>
						<li><a href={resolve('/blogs')}>Blog</a></li>
					</ul>
				</div>
				<div>
					<span class="label">Project</span>
					<ul>
						<li>
							<a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
						</li>
						<li>
							<a href="https://x.com/TrenTorch" target="_blank" rel="noopener noreferrer">X</a>
						</li>
						<li><a href={resolve('/contact')}>Contact</a></li>
						<li><a href="mailto:engineering@trentorch.com">engineering@trentorch.com</a></li>
						<li>
							<a
								href="{GITHUB_URL}/blob/TrenTorch-Dev/CODE_OF_CONDUCT.md"
								target="_blank"
								rel="noopener noreferrer"
							>
								Code of Conduct
							</a>
						</li>
						<li>
							<a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">Support</a>
						</li>
					</ul>
				</div>
			</div>
			<div class="bigmark" id="bigmark" aria-hidden="true" bind:this={bigmarkEl}>
				{@html dotMarkSvg}
			</div>
			<p class="credit">
				Designed by
				<a href="https://x.com/aadityansha_06" target="_blank" rel="noopener noreferrer">
					<b>Aadityansha</b>
				</a><i aria-hidden="true"></i>
			</p>
			<div class="fine">
				<span>
					TrenTorch · free forever · PolyForm Noncommercial 1.0.0 ·
					<a href={resolve('/terms')}>Terms</a> ·
					<a href={resolve('/privacy')}>Privacy</a>
				</span>
				<span class="fine-note">
					"Learners signing up from" is based on the email domains people used to sign up, counted
					in aggregate; no individual is named. It does not mean these organizations endorse,
					sponsor, or are affiliated with TrenTorch. All names and trademarks belong to their
					respective owners.
				</span>
			</div>
		</div>
	</footer>
</div>

<style>
	.tt-landing {
		position: relative;
		color: var(--ink);
		font: 400 17px/1.6 var(--sans);
		font-variant-numeric: tabular-nums;
	}
	.tt-landing > :global(main),
	.tt-landing > :global(footer) {
		position: relative;
		z-index: 1;
	}
	.tt-landing h1,
	.tt-landing h2,
	.tt-landing h3,
	.tt-landing p {
		margin: 0;
	}
	.tt-landing h1,
	.tt-landing h2,
	.tt-landing h3 {
		font-weight: 600;
		letter-spacing: -0.034em;
		line-height: 1;
		text-wrap: balance;
	}
	.tt-landing :global(.ill) {
		width: 100%;
		height: auto;
		overflow: visible;
		display: block;
	}
	.wrap {
		max-width: 1360px;
		margin: 0 auto;
		padding: 0 var(--pad);
	}
	.label {
		font: 500 11.5px/1.3 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.label b {
		color: var(--ultra-ink);
		font-weight: 500;
	}
	.sq {
		display: inline-block;
		width: 7px;
		height: 7px;
		background: var(--ultra);
		margin-right: 10px;
		vertical-align: 1px;
	}
	.arrow {
		width: 14px;
		height: 14px;
		flex: none;
	}

	/* ---------- FAQ ---------- */
	.faq {
		padding: clamp(56px, 8vw, 104px) 0;
		border-top: 1px solid var(--rule);
	}
	.faq-list {
		margin-top: 28px;
		max-width: 820px;
		border-top: 1px solid var(--rule);
	}
	.faq-list details {
		border-bottom: 1px solid var(--rule);
	}
	.faq-list summary {
		cursor: pointer;
		list-style: none;
		padding: 18px 0;
		font: 500 17px/1.35 var(--sans);
		display: flex;
		justify-content: space-between;
		gap: 16px;
	}
	.faq-list summary::-webkit-details-marker {
		display: none;
	}
	.faq-list summary::after {
		content: '+';
		font-family: var(--mono);
		color: var(--ink-3);
	}
	.faq-list details[open] summary::after {
		content: '\2212';
	}
	.faq-list summary:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
	}
	.faq-list p {
		margin: 0 0 20px;
		max-width: 64ch;
		font-size: 16px;
		line-height: 1.6;
		color: var(--ink-2);
	}

	/* ---------- loader ---------- */
	.loader {
		position: fixed;
		inset: 0;
		z-index: 150;
		background: var(--ivory);
		display: grid;
		place-items: center;
		transition: clip-path 0.67s var(--ease);
		cursor: pointer;
	}
	.loader.out {
		clip-path: inset(0 0 100% 0);
	}
	.ld-in {
		width: min(760px, 84vw);
	}
	.ld-torch {
		display: block;
		height: 84px;
		width: auto;
		margin: 0 auto 26px;
		animation: ldT 0.9s var(--ease) both;
	}
	.ld-in :global(.dotmark) {
		width: 100%;
		height: auto;
		color: var(--ink);
	}
	.ld-in :global(.on .d),
	.ld-in :global(.end) {
		transform-box: fill-box;
		transform-origin: center;
		animation: pop 0.45s var(--ease) both;
		animation-delay: calc(var(--d) * 950ms);
	}
	.ld-meta {
		margin-top: 28px;
		display: flex;
		justify-content: space-between;
		font: 500 12px/1 var(--mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.ld-meta b {
		color: var(--ink);
		font-weight: 500;
	}
	@keyframes ldT {
		from {
			opacity: 0;
			transform: translateY(10px) scale(0.94);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes pop {
		from {
			opacity: 0;
			scale: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ld-torch {
			animation: none !important;
		}
	}

	/* ---------- buttons & links ---------- */
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		height: 48px;
		padding: 0 22px;
		border-radius: 999px;
		font: 500 15.5px/1 var(--sans);
		text-decoration: none;
		border: 1px solid transparent;
		cursor: pointer;
		transition:
			background-color 0.2s,
			border-color 0.2s;
	}
	.btn .arrow {
		width: 15px;
		height: 15px;
		transition: translate 0.3s var(--ease);
	}
	.btn:hover .arrow {
		translate: 3px 0;
	}
	.btn-ink {
		background: var(--ink);
		color: var(--ivory);
	}
	.btn-ink:hover {
		background: #2a2b36;
	}
	:global(html[data-theme='dark']) .btn-ink:hover {
		background: transparent;
	}
	.tlink {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-weight: 500;
		text-decoration: none;
		color: var(--ink);
		padding-bottom: 3px;
		border-bottom: 1px solid var(--ink);
	}
	.tlink .arrow {
		transition: translate 0.3s var(--ease);
	}
	.tlink:hover {
		color: var(--ultra-ink);
		border-color: var(--ultra);
	}
	.tlink:hover .arrow {
		translate: 3px 0;
	}

	/* ---------- section scaffolding ---------- */
	section {
		position: relative;
	}
	.sec {
		padding: clamp(56px, 6.5vw, 96px) 0;
	}
	.sec-head .label {
		margin-bottom: 22px;
	}
	.sec-head h2 {
		font-size: clamp(34px, 3.7vw, 56px);
	}
	.sec-head p.copy {
		margin-top: 18px;
		max-width: 46ch;
		color: var(--ink-2);
		font-size: clamp(16.5px, 1.25vw, 18.5px);
		line-height: 1.55;
	}
	.sec-head .tlink {
		margin-top: 26px;
	}
	.g12 {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		column-gap: 24px;
	}
	.lazy {
		content-visibility: auto;
		contain-intrinsic-size: auto 1000px;
	}

	/* ---------- speed-run POTD pill ---------- */
	.sr {
		position: relative;
		z-index: 5;
	}
	.sr .wrap {
		padding-top: 14px;
		display: flex;
		justify-content: center;
	}
	.sr-p {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		max-width: min(100%, 400px);
		height: 30px;
		padding: 0 3px 0 10px;
		border: 1px solid var(--rule-2);
		border-radius: 999px;
		background: var(--paper);
		font-size: 12px;
		text-decoration: none;
		color: var(--ink);
		position: relative;
		overflow: hidden;
		transition:
			border-color 0.2s,
			box-shadow 0.2s;
	}
	.sr-p:hover {
		border-color: var(--ultra);
		box-shadow: 0 8px 24px -16px rgba(209, 31, 31, 0.6);
	}
	.sr-p:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 3px;
	}
	.sr-tag {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
		flex: 1 1 auto;
		font: 600 10px/1 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ultra-ink);
	}
	.sr-title {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sr-tag i {
		flex: none;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--ultra);
		box-shadow: 0 0 0 3px var(--peri);
	}
	.sr-clock {
		flex: none;
		font: 500 11.5px/1 var(--mono);
		font-variant-numeric: tabular-nums;
		color: var(--ink-2);
	}
	.sr-go {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		flex: none;
		height: 24px;
		padding: 0 9px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--ivory);
		font-size: 11.5px;
		font-weight: 500;
	}
	.sr-go svg {
		width: 12px;
		height: 12px;
		transition: transform 0.25s var(--ease);
	}
	.sr-p:hover .sr-go {
		background: var(--ultra-ink);
	}
	.sr-p:hover .sr-go svg {
		transform: translateX(2px);
	}
	@media (prefers-reduced-motion: no-preference) {
		.sr-tag i {
			animation: srPulse 2s ease-in-out infinite;
		}
		.sr-p::after {
			content: '';
			position: absolute;
			inset: 0 auto 0 -40%;
			width: 40%;
			background: linear-gradient(
				90deg,
				transparent,
				color-mix(in srgb, var(--peri) 80%, transparent),
				transparent
			);
			animation: srSweep 6s var(--ease) 1.2s infinite;
			pointer-events: none;
		}
	}
	@keyframes srPulse {
		50% {
			box-shadow: 0 0 0 6px transparent;
		}
	}
	@keyframes srSweep {
		0% {
			left: -40%;
		}
		40%,
		100% {
			left: 140%;
		}
	}

	/* ---------- hero ---------- */
	.hero {
		position: relative;
		overflow: hidden;
		padding: clamp(44px, 5.5vw, 80px) 0 clamp(128px, 14vw, 210px);
	}
	.hero .g12 {
		position: relative;
		z-index: 2;
		align-items: center;
	}
	.hero-copy {
		grid-column: 1/7;
		position: relative;
		z-index: 2;
	}
	.hero h1 {
		margin-top: 28px;
		font-size: clamp(42px, 5.1vw, 80px);
		line-height: 0.96;
		letter-spacing: -0.042em;
	}
	.hero h1 .stop {
		color: var(--ultra);
	}
	.hero h1 .w {
		display: inline-block;
	}
	.hero h1 .hrot {
		display: grid;
		color: var(--ultra-ink);
		padding: 0.02em 0 0.1em;
	}
	.hrot .it {
		grid-area: 1/1;
		white-space: nowrap;
	}
	.hrot .it:not(.on):not(.out) {
		visibility: hidden;
		user-select: none;
		pointer-events: none;
	}
	.hrot .wd {
		display: inline-block;
		white-space: nowrap;
	}
	@media (max-width: 560px) {
		.hrot .it {
			white-space: normal;
		}
	}
	.hrot .ch {
		display: inline-block;
		white-space: pre;
		opacity: 0;
		translate: 0 0.55em;
		filter: blur(5px);
		transition:
			opacity 0.45s,
			translate 0.65s var(--ease),
			filter 0.5s;
		transition-delay: calc(var(--ci) * 26ms);
	}
	.hrot .it.on .ch {
		opacity: 1;
		translate: 0 0;
		filter: none;
	}
	.hrot .it.out .ch {
		opacity: 0;
		translate: 0 -0.45em;
		filter: blur(5px);
		transition-delay: calc(var(--ci) * 14ms);
	}
	.hero .lede {
		margin-top: 26px;
		max-width: 40ch;
		font-size: clamp(17px, 1.35vw, 19.5px);
		line-height: 1.5;
		color: var(--ink-2);
	}
	.stats {
		margin-top: 36px;
		display: flex;
		border-top: 1px solid var(--rule);
		border-bottom: 1px solid var(--rule);
	}
	.stats div {
		flex: 1;
		padding: 16px 18px 14px 0;
	}
	.stats div + div {
		padding-left: 18px;
		border-left: 1px solid var(--rule);
	}
	.stats b {
		display: block;
		font: 600 clamp(20px, 1.9vw, 29px) / 1 var(--sans);
		letter-spacing: -0.03em;
		white-space: nowrap;
	}
	.stats span {
		display: block;
		margin-top: 8px;
		font: 500 11px/1.2 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.hero .ctas {
		margin-top: 32px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 22px;
	}
	.hero-plate {
		grid-column: 7/13;
		margin-right: calc(var(--pad) * -0.5);
	}
	.intro .hero .label,
	.intro .hero h1 .w,
	.intro .hero .lede,
	.intro .hero .stats,
	.intro .hero .ctas,
	.intro .hero-plate {
		animation: rise 0.65s var(--ease) both;
		animation-delay: calc(0.05s + var(--i, 0) * 50ms);
	}
	.intro.curtain .hero .label,
	.intro.curtain .hero h1 .w,
	.intro.curtain .hero .lede,
	.intro.curtain .hero .stats,
	.intro.curtain .hero .ctas,
	.intro.curtain .hero-plate {
		animation-delay: calc(0.95s + var(--i, 0) * 52ms);
	}
	@keyframes rise {
		from {
			opacity: 0;
			translate: 0 26px;
		}
	}

	/* ---------- trust & marquee & testimonials ---------- */
	.trust {
		border-top: 1px solid var(--rule);
		border-bottom: 1px solid var(--rule);
		padding: clamp(52px, 6vw, 88px) 0 clamp(24px, 3vw, 40px);
	}
	.trust-hero {
		text-align: center;
	}
	.trust-hero h2 {
		margin-top: 26px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 18px;
		font-weight: 400;
		letter-spacing: 0;
	}
	.big {
		font: 600 clamp(88px, 13vw, 200px) / 0.82 var(--sans);
		letter-spacing: -0.06em;
		color: var(--ink);
		background: linear-gradient(transparent 62%, var(--peri) 62% 92%, transparent 92%);
		padding: 0 0.06em;
	}
	.big-sub {
		font: italic 400 clamp(24px, 2.4vw, 36px) / 1.15 var(--serif);
		color: var(--ink-2);
		white-space: nowrap;
	}
	.trust-pills {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 10px;
		margin-top: 22px;
	}
	.trust-gh {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 8px 14px 8px 12px;
		border: 1px solid var(--rule-2);
		border-radius: 999px;
		font-size: 14px;
		color: var(--ink-2);
		text-decoration: none;
		transition:
			border-color 0.2s,
			color 0.2s;
	}
	.trust-gh:hover {
		border-color: var(--ink);
		color: var(--ink);
	}
	.trust-gh svg {
		width: 15px;
		height: 15px;
	}
	.trust-gh b {
		font-weight: 600;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}

	.trust-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 16px;
		margin-bottom: 22px;
		margin-top: clamp(36px, 4.5vw, 60px);
		padding-top: 18px;
		border-top: 1px solid var(--rule);
	}
	.trust-top.narrow {
		max-width: 1080px;
	}
	.trust-top .r {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.trust-top .r span {
		font: 400 12px/1.3 var(--mono);
		color: var(--ink-3);
	}
	.marq {
		overflow: hidden;
		padding: 0 var(--pad);
		max-width: 1080px;
	}
	.marq-track {
		display: flex;
	}
	.marq ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 14px 64px;
	}
	.marq ul + ul {
		display: none;
	}
	.marq .lg {
		display: flex;
		align-items: center;
		gap: 10px;
		white-space: nowrap;
		font: 600 22px/1 var(--sans);
		letter-spacing: -0.02em;
		color: var(--ink);
		transition:
			opacity 0.3s,
			filter 0.3s;
	}
	.marq .lg img {
		height: 26px;
		width: auto;
		filter: grayscale(1) contrast(1.1);
		opacity: 0.78;
		transition:
			filter 0.3s,
			opacity 0.3s,
			transform 0.4s var(--ease);
	}
	.marq .lg:hover img {
		filter: none;
		opacity: 1;
		transform: scale(1.06);
	}
	.marq ul:hover .lg:not(:hover) {
		opacity: 0.45;
	}
	@media (prefers-reduced-motion: no-preference) {
		.marq {
			padding: 0;
			mask-image: linear-gradient(90deg, transparent, #000 16%, #000 84%, transparent);
		}
		.marq ul {
			flex-wrap: nowrap;
			justify-content: flex-start;
			padding-right: 64px;
		}
		.marq ul + ul {
			display: flex;
		}
		.marq-track {
			width: max-content;
			animation: marq 48s linear infinite;
		}
		.marq:hover .marq-track {
			animation-play-state: paused;
		}
	}
	@keyframes marq {
		to {
			translate: -50% 0;
		}
	}

	.q-head {
		margin-top: clamp(40px, 5vw, 68px);
		margin-bottom: 26px;
	}
	.q-head h3 {
		margin-top: 12px;
		font: 400 clamp(30px, 3.2vw, 46px) / 1.05 var(--serif);
		letter-spacing: -0.01em;
		max-width: 22ch;
	}
	/* Left edge lines up with the heading above (same gutter as .wrap); the wall bleeds off the right. */
	.q-bleed {
		padding: 0 0 0 calc(max(0px, (100% - 1360px) / 2) + var(--pad));
	}
	.quotes {
		margin-top: 26px;
		display: grid;
		grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
		align-items: stretch;
		gap: 14px;
	}
	.q {
		margin: 0;
		position: relative;
		background: var(--paper);
		border: 1px solid var(--rule);
		border-radius: 12px;
		padding: 22px 22px 18px;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 22px;
		transition:
			border-color 0.35s,
			translate 0.5s var(--ease),
			box-shadow 0.5s;
	}
	.q:hover {
		border-color: var(--ink);
		translate: 0 -3px;
	}
	.q-lead {
		position: relative;
		background: var(--ink);
		color: var(--ivory);
		border-color: var(--ink);
	}
	.q-lead:hover {
		border-color: var(--ultra);
	}
	/* --ink flips to a light colour in dark mode, so the lead card needs its own dark surface */
	:global(html[data-theme='dark']) .q-lead {
		background: var(--night-2);
		border-color: var(--rule-2);
	}
	.q-link {
		position: absolute;
		inset: 0;
		z-index: 2;
		border-radius: inherit;
	}
	.q-link:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 3px;
	}
	.q blockquote {
		margin: 0;
		padding-right: 24px;
	}
	.q p {
		font-size: 16.5px;
		line-height: 1.5;
	}
	.q-lead p {
		color: #c9c8cf;
		font-size: 16px;
	}
	:global(html[data-theme='dark']) .q-lead p {
		color: var(--ink-2);
	}
	.q-big {
		font: italic 400 clamp(40px, 4vw, 60px) / 1 var(--serif) !important;
		color: #fff !important;
		margin-bottom: 18px;
	}
	:global(html[data-theme='dark']) .q-big {
		color: var(--ink) !important;
	}
	/* the not-yet-typed rest keeps its place (hidden), so lines wrap exactly as in the finished headline */
	.q-rest {
		visibility: hidden;
	}
	.caret {
		display: inline-block;
		width: 3px;
		height: 0.8em;
		background: var(--ultra);
		margin-left: 4px;
		vertical-align: -0.04em;
		animation: blink 1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	.q figcaption {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.q img {
		width: 40px;
		height: 40px;
		border-radius: 50%;
		object-fit: cover;
		flex: none;
	}
	.q figcaption span {
		display: flex;
		flex-direction: column;
		font: 400 12px/1.35 var(--mono);
		color: var(--ink-3);
	}
	.q figcaption b {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		font: 600 15px/1.3 var(--sans);
		color: var(--ink);
		letter-spacing: -0.01em;
	}
	.q-lead figcaption b {
		color: #fff;
	}
	.q-lead figcaption span {
		color: #9a9ba6;
	}
	:global(html[data-theme='dark']) .q-lead figcaption b {
		color: var(--ink);
	}
	:global(html[data-theme='dark']) .q-lead figcaption span {
		color: var(--ink-3);
	}
	.q-src {
		position: absolute;
		top: 20px;
		right: 20px;
		width: 16px;
		height: 16px;
		color: var(--ink-3);
	}
	.q-src :global(svg) {
		width: 16px;
		height: 16px;
	}
	.tick {
		display: inline-block;
		width: 15px;
		height: 15px;
		vertical-align: -2px;
		margin-left: 2px;
	}
	.qwall {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
		overflow: hidden;
		mask-image: linear-gradient(90deg, transparent, #000 3%, #000 97%, transparent);
	}
	.qrow {
		overflow: hidden;
	}
	.qtrack {
		display: flex;
		width: max-content;
	}
	.qset {
		display: flex;
		align-items: stretch;
		gap: 12px;
		padding-right: 12px;
	}
	.qc {
		position: relative;
		flex: none;
		width: 270px;
		height: 196px;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 18px 18px 16px;
		border: 1px solid var(--rule);
		border-radius: 12px;
		background: var(--paper);
		text-decoration: none;
		color: var(--ink);
		transition:
			border-color 0.25s,
			transform 0.35s var(--ease),
			box-shadow 0.3s;
	}
	.qc:hover,
	.qc:focus-visible {
		border-color: var(--ink);
		transform: translateY(-3px);
		box-shadow: 0 18px 34px -26px rgba(23, 24, 32, 0.5);
	}
	.qc:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
	}
	.qc p {
		font-size: 15px;
		line-height: 1.5;
		padding-right: 22px;
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 5;
		line-clamp: 5;
		overflow: hidden;
	}
	.qc .q-src {
		top: 16px;
		right: 16px;
	}
	/* every card is the same height, with the author pinned to the bottom edge */
	.qc-by {
		margin-top: auto;
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.qc-by img {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		object-fit: cover;
		flex: none;
		background: var(--stone);
	}
	.qc-by > span {
		display: flex;
		flex-direction: column;
		font: 400 11.5px/1.35 var(--mono);
		color: var(--ink-3);
	}
	.qc-by b {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		font: 600 14px/1.3 var(--sans);
		color: var(--ink);
	}
	.qc-by .tick {
		width: 14px;
		height: 14px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.qtrack {
			animation: qm 70s linear infinite;
		}
		.qrow.rev .qtrack {
			animation-direction: reverse;
			animation-duration: 80s;
		}
		.qrow:hover .qtrack,
		.qrow:focus-within .qtrack {
			animation-play-state: paused;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.qrow {
			overflow-x: auto;
		}
		.qset[aria-hidden] {
			display: none;
		}
	}
	@keyframes qm {
		to {
			translate: -50% 0;
		}
	}

	/* ---------- 01 curriculum ---------- */
	.curr {
		padding: clamp(44px, 5vw, 72px) 0 clamp(44px, 5vw, 72px);
	}
	.curr-head {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		column-gap: 24px;
		align-items: end;
	}
	.curr-head .sec-head {
		grid-column: 1/8;
	}
	.curr-head .side {
		grid-column: 9/13;
	}
	.rot-h {
		font-size: clamp(34px, 3.5vw, 54px) !important;
		line-height: 1.04 !important;
	}
	.rot {
		display: inline;
	}
	.rot-co {
		display: inline-flex;
		align-items: center;
		gap: 0.16em;
		white-space: nowrap;
		transition:
			opacity 0.18s,
			translate 0.24s var(--ease);
	}
	.rot-co :global(svg) {
		width: 0.78em;
		height: 0.78em;
		flex: none;
	}
	.rot-r {
		transition:
			opacity 0.18s 0.03s,
			translate 0.24s 0.03s var(--ease);
	}
	.rot.swap .rot-co,
	.rot.swap .rot-r {
		opacity: 0;
		translate: 0 0.3em;
	}
	.serif-line {
		margin-top: 14px;
		font: italic 400 clamp(26px, 2.6vw, 40px) / 1.1 var(--serif);
		color: var(--ultra-ink);
	}
	.tiers {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-content: end;
	}
	.tiers span {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font: 500 11px/1 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		padding: 8px 11px;
		border: 1px solid var(--rule-2);
		border-radius: 999px;
		color: var(--ink-2);
	}
	.tiers i {
		width: 7px;
		height: 7px;
		background: var(--ultra);
	}
	.tiers span:nth-child(1) i {
		opacity: 0.35;
	}
	.tiers span:nth-child(2) i {
		opacity: 0.6;
	}
	.tiers span:nth-child(3) i {
		opacity: 1;
	}
	.tiers span:nth-child(4) i {
		background: var(--ink);
	}
	.tiers p {
		flex-basis: 100%;
		margin-top: 14px;
		color: var(--ink-2);
		font-size: 16px;
		line-height: 1.5;
	}
	.curr-track {
		margin: clamp(36px, 4vw, 56px) auto 0;
		max-width: 1360px;
		padding: 0 var(--pad);
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
		gap: 14px;
	}
	.mod {
		position: relative;
		background: var(--paper);
		border: 1px solid var(--rule);
		border-radius: 10px;
		padding: 20px 20px 18px;
		display: flex;
		flex-direction: column;
		min-height: 370px;
		transition: border-color 0.25s;
		text-decoration: none;
		color: inherit;
	}
	.mod:hover {
		border-color: var(--ink);
	}
	.mod-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font: 500 11.5px/1 var(--mono);
		color: var(--ink-3);
		letter-spacing: 0.06em;
	}
	.mod-top b {
		color: var(--ink);
		font-weight: 500;
	}
	.tier {
		font: 500 10.5px/1 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		padding: 5px 7px;
		border-radius: 4px;
		background: var(--stone);
		color: var(--ink-2);
	}
	.t-frontier {
		background: var(--peri);
		color: var(--ultra-ink);
	}
	.t-systems {
		background: var(--ink);
		color: var(--ivory);
	}
	.mod :global(.glyph) {
		margin: 22px 0 18px;
		width: 60px;
		height: 60px;
		color: var(--ink);
		transition: translate 0.4s var(--ease);
	}
	.mod:hover :global(.glyph) {
		translate: 0 -3px;
	}
	.mod h3 {
		font-size: 22px;
		letter-spacing: -0.025em;
		line-height: 1.08;
	}
	.mod ol {
		list-style: none;
		margin: 14px 0 0;
		padding: 12px 0 0;
		border-top: 1px solid var(--rule);
		display: grid;
		gap: 5px;
		font: 400 12.5px/1.35 var(--mono);
		color: var(--ink-2);
	}
	.mod ol li {
		display: flex;
		gap: 8px;
	}
	.mod ol li::before {
		content: '';
		flex: none;
		width: 4px;
		height: 4px;
		margin-top: 6px;
		background: var(--rule-2);
		transition: background-color 0.25s;
	}
	.mod:hover ol li::before {
		background: var(--ultra);
	}
	.mod .go {
		opacity: 1;
		transform: none;
		margin-top: auto;
		padding-top: 16px;
		display: flex;
		justify-content: space-between;
		align-items: center;
		font: 500 12px/1 var(--mono);
		color: var(--ink-3);
	}
	.mod .go .arrow {
		transition: translate 0.3s var(--ease);
	}
	.mod:hover .go {
		color: var(--ultra-ink);
	}
	.mod:hover .go .arrow {
		translate: 3px 0;
	}
	.mod.also {
		background: var(--ink);
		color: var(--ivory);
		border-color: var(--ink);
	}
	.mod.also h3 {
		font-size: 26px;
		margin-top: 22px;
	}
	.mod.also .mod-top,
	.mod.also .go {
		color: color-mix(in srgb, var(--ultra) 50%, #fff);
	}
	.mod.also ol {
		border-color: #33343f;
		color: #c7c6ce;
	}
	.mod.also ol li {
		justify-content: space-between;
	}
	.mod.also ol li::before {
		display: none;
	}
	.mod.also ol li b {
		color: #fff;
		font-weight: 500;
	}
	/* --ink is light in dark mode, so this card keeps its own dark surface for the pale text inside */
	:global(html[data-theme='dark']) .mod.also {
		background: var(--night-2);
		color: var(--ink);
		border-color: var(--rule-2);
	}
	.curr-rail {
		display: none;
	}
	@media (min-width: 1000px) and (min-height: 700px) and (prefers-reduced-motion: no-preference) {
		@supports ((animation-timeline: view()) and (animation-range: entry)) {
			.curr {
				padding: 0;
			}
			.curr-scroll {
				height: 520vh;
				view-timeline: --curr block;
			}
			.curr-sticky {
				position: sticky;
				top: 64px;
				height: calc(100vh - 64px);
				overflow: hidden;
				display: flex;
				flex-direction: column;
				justify-content: center;
			}
			.curr-track {
				display: flex;
				width: max-content;
				max-width: none;
				margin-left: 0;
				margin-right: 0;
				padding: 0 var(--gut);
				animation: currx linear both;
				animation-timeline: --curr;
				animation-range: contain 14% contain 96%;
			}
			.curr-track .mod {
				width: 282px;
				flex: none;
			}
			.curr-rail {
				display: block;
				margin: 30px var(--gut) 0;
				height: 1px;
				background: var(--rule);
				position: relative;
			}
			.curr-rail i {
				position: absolute;
				inset: 0;
				background: var(--ink);
				transform-origin: 0 50%;
				scale: 0 1;
				animation: grow linear both;
				animation-timeline: --curr;
				animation-range: contain 14% contain 96%;
			}
		}
	}
	@keyframes currx {
		to {
			translate: calc(-100% + 100vw);
		}
	}
	@keyframes grow {
		to {
			scale: 1 1;
		}
	}

	/* ---------- 02 case studies ---------- */
	.cases .g12 {
		align-items: center;
	}
	.cases .sec-head {
		grid-column: 1/6;
	}
	.case-rows {
		list-style: none;
		margin: 34px 0 0;
		padding: 0;
		border-top: 1px solid var(--rule);
	}
	.case-rows li {
		border-bottom: 1px solid var(--rule);
		position: relative;
	}
	.case-rows li::after {
		content: '';
		position: absolute;
		left: 0;
		bottom: -1px;
		height: 1px;
		width: 100%;
		background: var(--ultra);
		transform-origin: 0 50%;
		scale: 0 1;
		transition: scale 0.5s var(--ease);
	}
	.case-rows li[aria-current='true']::after {
		scale: 1 1;
	}
	.case-rows button {
		all: unset;
		box-sizing: border-box;
		width: 100%;
		cursor: pointer;
		display: grid;
		grid-template-columns: 34px 1fr auto 18px;
		gap: 14px;
		align-items: center;
		padding: 18px 0;
	}
	.case-rows button:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
	}
	.case-rows .ix {
		font: 500 11.5px/1 var(--mono);
		color: var(--ink-3);
	}
	.case-rows .nm {
		font-weight: 500;
		font-size: 17px;
		transition: color 0.2s;
	}
	.case-rows .lg {
		display: flex;
		align-items: center;
		gap: 8px;
		font: 600 15px/1 var(--sans);
		letter-spacing: -0.02em;
		color: var(--ink-3);
		transition: color 0.2s;
	}
	.case-rows .lg :global(svg) {
		width: 18px;
		height: 18px;
		fill: currentColor;
	}
	.case-rows .lg-wide :global(svg) {
		width: 44px;
		height: 44px;
		margin: -13px 0;
	}
	.case-rows .arrow {
		color: var(--ink-3);
		transition:
			translate 0.3s var(--ease),
			color 0.2s;
	}
	.case-rows li[aria-current='true'] .nm {
		color: var(--ultra-ink);
	}
	.case-rows li[aria-current='true'] .lg {
		color: var(--ink);
	}
	.case-rows li[aria-current='true'] .arrow,
	.case-rows li:hover .arrow {
		color: var(--ultra);
		translate: 3px 0;
	}
	.case-plate {
		grid-column: 7/13;
		background: var(--paper);
		border: 1px solid var(--rule-2);
		border-radius: 12px;
		overflow: hidden;
	}
	.cpl-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		padding: 16px 22px;
		border-bottom: 1px solid var(--rule);
	}
	.cpl-co {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.cpl-co :global(svg) {
		width: 30px;
		height: 30px;
		fill: var(--ink);
	}
	.cpl-co b {
		display: block;
		font: 600 19px/1 var(--sans);
		letter-spacing: -0.02em;
	}
	.cpl-co span {
		display: block;
		margin-top: 5px;
		font: 400 11px/1 var(--mono);
		color: var(--ink-3);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.cpl-lvl {
		font: 500 11px/1 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-2);
		border: 1px solid var(--rule-2);
		border-radius: 999px;
		padding: 7px 11px;
		white-space: nowrap;
		text-decoration: none;
		transition:
			border-color 0.2s,
			color 0.2s;
	}
	.cpl-open:hover {
		border-color: var(--ultra);
		color: var(--ultra-ink);
	}
	.cpl-swap {
		transition:
			opacity 0.25s,
			translate 0.35s var(--ease);
	}
	.cpl-swap.out {
		opacity: 0;
		translate: 0 10px;
	}
	.cpl-body {
		padding: 22px 22px 6px;
	}
	.cpl-body h3 {
		font-size: clamp(22px, 2vw, 28px);
		letter-spacing: -0.03em;
	}
	.cpl-body p {
		margin-top: 8px;
		color: var(--ink-2);
		font-size: 15.5px;
		max-width: 52ch;
	}
	.cpl-fig {
		padding: 8px 14px 0;
	}
	.cpl-io {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 8px 20px;
		padding: 14px 22px;
		border-top: 1px solid var(--rule);
		font: 400 12.5px/1.45 var(--mono);
		color: var(--ink-2);
	}
	.cpl-io b {
		color: var(--ultra-ink);
		font-weight: 500;
	}

	/* ---------- 03 CUDA ---------- */
	.gpu {
		background: transparent;
		border-block: 1px solid var(--rule);
	}
	.gpu .head {
		align-items: end;
	}
	.gpu .sec-head {
		grid-column: 1/7;
	}
	.gpu .figs {
		grid-column: 8/13;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		border-top: 1px solid var(--rule);
	}
	.gpu .figs div {
		padding: 16px 0 0;
	}
	.gpu .figs b {
		display: block;
		font: 600 clamp(26px, 2.4vw, 36px) / 1 var(--sans);
		letter-spacing: -0.04em;
	}
	.gpu .figs span {
		display: block;
		margin-top: 10px;
		font: 500 11px/1.35 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-2);
	}
	.gpu-stage {
		margin-top: clamp(44px, 5vw, 72px);
		align-items: stretch;
	}
	.course {
		grid-column: 1/5;
		background: var(--paper);
		border: 1px solid var(--rule-2);
		border-radius: 10px;
		overflow: hidden;
		align-self: start;
	}
	.course-top {
		display: flex;
		justify-content: space-between;
		padding: 14px 18px;
		border-bottom: 1px solid var(--rule);
		font: 500 11.5px/1 var(--mono);
		color: var(--ink-3);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.course ol {
		list-style: none;
		margin: 0;
		padding: 6px;
	}
	.course button {
		all: unset;
		box-sizing: border-box;
		width: 100%;
		cursor: pointer;
		position: relative;
		overflow: hidden;
		display: grid;
		grid-template-columns: 26px 1fr auto;
		gap: 10px;
		align-items: center;
		padding: 13px 12px;
		border-radius: 6px;
		font-size: 15px;
	}
	.course button .i {
		font: 500 11px/1 var(--mono);
		color: var(--ink-3);
	}
	.course button .tag {
		font: 500 10.5px/1 var(--mono);
		color: var(--ink-3);
	}
	.course button:hover {
		background: var(--ivory);
	}
	.course button[aria-pressed='true'] {
		background: var(--ink);
		color: var(--ivory);
	}
	.course button[aria-pressed='true'] .i,
	.course button[aria-pressed='true'] .tag {
		color: color-mix(in srgb, var(--ultra) 50%, #fff);
	}
	/* the active row is a light chip in dark mode, so its index and tag need dark-red text, not pale pink */
	:global(html[data-theme='dark']) .course button[aria-pressed='true'] .i,
	:global(html[data-theme='dark']) .course button[aria-pressed='true'] .tag {
		color: var(--ultra);
	}
	.course button .bar {
		position: absolute;
		left: 0;
		bottom: 0;
		height: 2px;
		width: 100%;
		background: var(--ultra);
		transform-origin: 0 50%;
		scale: 0 1;
	}
	.course button[aria-pressed='true'] .bar.run {
		animation: tour 5.2s linear forwards;
	}
	@keyframes tour {
		to {
			scale: 1 1;
		}
	}
	.course-foot {
		padding: 14px 18px;
		border-top: 1px solid var(--rule);
		font: 400 12px/1.4 var(--mono);
		color: var(--ink-3);
	}
	.stage {
		grid-column: 5/13;
		background: var(--paper);
		border: 1px solid var(--rule-2);
		border-radius: 10px;
		padding: clamp(18px, 2vw, 28px);
		display: flex;
		flex-direction: column;
		gap: 18px;
		margin: 0;
	}
	:global(html[data-theme='dark']) .stage {
		border-color: var(--rule-2);
	}
	.stage-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		min-height: 38px;
	}
	.stage-bar .ttl {
		font-weight: 600;
		font-size: 17px;
		letter-spacing: -0.015em;
	}
	.seg {
		display: inline-flex;
		flex-wrap: wrap;
		border: 1px solid var(--rule-2);
		border-radius: 999px;
		padding: 3px;
		gap: 2px;
		background: none;
		max-width: none;
	}
	.seg button {
		all: unset;
		min-height: 0;
		display: inline;
		box-shadow: none;
		cursor: pointer;
		padding: 7px 12px;
		border-radius: 999px;
		font: 500 12px/1 var(--mono);
		color: var(--ink-2);
	}
	.seg button:focus-visible {
		outline: 2px solid var(--ultra);
		outline-offset: 2px;
	}
	.seg button[aria-pressed='true'] {
		background: var(--ink);
		color: var(--ivory);
	}
	.seg button:not([aria-pressed='true']):hover {
		color: var(--ink);
	}
	.stage-fig {
		min-height: 0;
		overflow-x: auto;
	}
	.stage-fig :global(.ill) {
		min-width: 600px;
	}
	.stage-cap {
		display: flex;
		justify-content: space-between;
		gap: 20px;
		border-top: 1px solid var(--rule);
		padding-top: 14px;
		font-size: 14px;
		color: var(--ink-2);
	}
	.stage-cap .ro {
		font: 500 12px/1.3 var(--mono);
		color: var(--ultra-ink);
		white-space: nowrap;
	}
	:global(.lane-run) {
		animation: lane 1.6s ease-in-out infinite;
	}
	@keyframes lane {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.35;
		}
	}

	/* ---------- 04 papers ---------- */
	.papers .g12 {
		align-items: center;
	}
	.reader-wrap {
		grid-column: 1/8;
		position: relative;
		padding: 22px 26px 26px 0;
	}
	.reader-wrap::before,
	.reader-wrap::after {
		content: '';
		position: absolute;
		inset: 34px 8px 6px 14px;
		background: var(--paper);
		border: 1px solid var(--rule);
		border-radius: 8px;
		rotate: -2.2deg;
	}
	.reader-wrap::after {
		inset: 26px 18px 14px 6px;
		rotate: 1.4deg;
		background: var(--stone);
	}
	.lp-reader {
		position: relative;
		z-index: 1;
		background: var(--paper);
		border: 1px solid var(--rule-2);
		border-radius: 10px;
		overflow: hidden;
		box-shadow: 0 30px 60px -40px rgba(23, 24, 32, 0.4);
	}
	.rd-top {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 12px 16px;
		border-bottom: 1px solid var(--rule);
		font: 400 11.5px/1 var(--mono);
		color: var(--ink-3);
	}
	.rd-tools {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 10px 16px;
		border-bottom: 1px solid var(--rule);
		flex-wrap: wrap;
	}
	.rd-tools .seg button {
		padding: 6px 10px;
		font-size: 11.5px;
		cursor: default;
	}
	.swatches {
		display: flex;
		gap: 6px;
	}
	.swatches i {
		width: 14px;
		height: 14px;
		border-radius: 50%;
		display: block;
		border: 1px solid rgba(0, 0, 0, 0.1);
	}
	.swatches i.on {
		outline: 1.5px solid var(--ink);
		outline-offset: 2px;
	}
	.rd-tools .saved {
		margin-left: auto;
		font: 400 11px/1 var(--mono);
		color: var(--ink-3);
	}
	.rd-prog {
		height: 3px;
		background: var(--stone);
	}
	.rd-prog i {
		display: block;
		height: 100%;
		width: 34%;
		background: var(--ultra);
	}
	.rd-body {
		display: grid;
		grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
	}
	.page {
		padding: 26px 26px 30px;
		border-right: 1px solid var(--rule);
		font-family: var(--serif);
		color: var(--ink);
	}
	.page .sec-no {
		font: 500 11px/1 var(--mono);
		color: var(--ink-3);
		letter-spacing: 0.06em;
	}
	.page h4 {
		margin: 8px 0 0;
		font: 400 23px/1.15 var(--serif);
	}
	.page p {
		margin-top: 14px;
		font-size: 16.5px;
		line-height: 1.55;
	}
	.page mark {
		background: linear-gradient(var(--peri), var(--peri)) no-repeat 0 0 / 100% 100%;
		color: inherit;
		padding: 0 2px;
	}
	.page .eqn {
		position: relative;
		margin: 20px 0 6px;
		text-align: center;
		font: italic 400 21px/1.4 var(--serif);
		white-space: nowrap;
	}
	.page .eqn .ring {
		box-shadow: none;
		position: relative;
		display: inline-block;
	}
	.page .eqn .ring svg {
		position: absolute;
		left: -12px;
		top: -8px;
		width: calc(100% + 24px);
		height: calc(100% + 16px);
		overflow: visible;
	}
	.page .eqn .ring path {
		fill: none;
		stroke: var(--ultra);
		stroke-width: 1.5;
		stroke-linecap: round;
	}
	.page .annot {
		margin-top: 12px;
		display: flex;
		align-items: center;
		gap: 10px;
		font: italic 400 17px/1.3 var(--serif);
		color: var(--ultra-ink);
	}
	.page .annot svg {
		width: 40px;
		height: 18px;
		flex: none;
	}
	.notes {
		padding: 20px 18px;
		background: var(--stone);
	}
	.notes .hd {
		display: flex;
		justify-content: space-between;
		font: 500 11px/1 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.note {
		margin-top: 14px;
		padding: 12px;
		background: var(--paper);
		border: 1px solid var(--rule);
		border-radius: 6px;
		font-size: 13.5px;
		line-height: 1.5;
		color: var(--ink-2);
	}
	.note b {
		display: block;
		margin-bottom: 4px;
		font: 500 10.5px/1 var(--mono);
		color: var(--ultra-ink);
		letter-spacing: 0.04em;
	}
	.papers .sec-head {
		grid-column: 9/13;
	}
	.feats {
		margin-top: 26px;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.feats span {
		font: 500 11px/1 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		padding: 8px 10px;
		border: 1px solid var(--rule-2);
		border-radius: 999px;
		color: var(--ink-2);
	}
	.intro #reader .page mark {
		background-size: 0% 100%;
		transition: background-size 0.73s var(--ease) 0.33s;
	}
	.intro #reader .eqn .ring path {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		transition: stroke-dashoffset 0.67s var(--ease) 0.93s;
	}
	.intro #reader .annot {
		opacity: 0;
		translate: -10px 0;
		transition:
			opacity 0.4s 1.4s,
			translate 0.4s var(--ease) 1.4s;
	}
	.intro #reader .note {
		opacity: 0;
		translate: 16px 0;
		transition:
			opacity 0.4s,
			translate 0.47s var(--ease);
	}
	.intro #reader .note:nth-child(2) {
		transition-delay: 0.67s;
	}
	.intro #reader .note:nth-child(3) {
		transition-delay: 1s;
	}
	.intro #reader .note:nth-child(4) {
		transition-delay: 1.6s;
	}
	.intro #reader .rd-prog i {
		width: 0;
		transition: width 1.73s var(--ease) 0.2s;
	}
	.intro #reader:global(.in) .page mark {
		background-size: 100% 100%;
	}
	.intro #reader:global(.in) .eqn .ring path {
		stroke-dashoffset: 0;
	}
	.intro #reader:global(.in) .annot,
	.intro #reader:global(.in) .note {
		opacity: 1;
		translate: 0 0;
	}
	.intro #reader:global(.in) .rd-prog i {
		width: 34%;
	}

	/* ---------- 05 inference ---------- */
	.infer .head .sec-head {
		grid-column: 1/8;
	}
	.infer-stage {
		margin-top: clamp(40px, 5vw, 64px);
		align-items: start;
	}
	.inf-plate {
		grid-column: 1/9;
		border-top: 1px solid var(--ink);
		padding-top: 18px;
		margin: 0;
	}
	.inf-plate .bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: 12px;
	}
	.inf-plate .fig {
		overflow-x: auto;
	}
	.inf-plate .fig :global(.ill) {
		min-width: 620px;
	}
	.kv {
		grid-column: 9/13;
		border-top: 1px solid var(--ink);
		padding-top: 18px;
	}
	.kv .fx {
		margin-top: 14px;
		font: italic 400 22px/1.3 var(--serif);
	}
	.kv .ctl {
		margin-top: 20px;
		display: grid;
		gap: 16px;
	}
	.kv label {
		display: flex;
		justify-content: space-between;
		font: 500 11.5px/1 var(--mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.kv label output {
		color: var(--ink);
		letter-spacing: 0;
		text-transform: none;
		font-size: 13px;
	}
	input[type='range'] {
		width: 100%;
		margin: 10px 0 0;
		accent-color: var(--ultra);
		height: 24px;
	}
	.kv .out {
		margin-top: 24px;
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.kv .out b {
		font: 600 clamp(38px, 3.6vw, 54px) / 1 var(--sans);
		letter-spacing: -0.04em;
	}
	.kv .out span {
		font: 500 13px/1 var(--mono);
		color: var(--ink-3);
	}
	.meter {
		position: relative;
		margin-top: 16px;
		height: 10px;
		background: var(--stone);
		border-radius: 2px;
		overflow: hidden;
	}
	.meter i {
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		background: var(--ultra);
		transition: width 0.5s var(--ease);
	}
	.meter.over i {
		background: var(--clay);
	}
	.kv .fit {
		margin-top: 10px;
		font: 400 12px/1.45 var(--mono);
		color: var(--ink-2);
	}
	.kv .disc {
		margin-top: 18px;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--ink-3);
	}

	/* ---------- 06 philosophy ---------- */
	.why {
		background: var(--paper);
		border-top: 1px solid var(--rule);
		border-bottom: 1px solid var(--rule);
	}
	.why .stmt {
		max-width: 1100px;
	}
	.why .stmt p:first-child {
		font: 600 clamp(30px, 3.6vw, 54px) / 1.05 var(--sans);
		letter-spacing: -0.035em;
	}
	.why .stmt p.serif {
		margin-top: 10px;
		font: italic 400 clamp(34px, 4.3vw, 66px) / 1.02 var(--serif);
		color: var(--ultra-ink);
		letter-spacing: -0.01em;
	}
	.why .graph {
		margin-top: clamp(40px, 5vw, 72px);
		overflow-x: auto;
	}
	.why .graph :global(.ill) {
		min-width: 760px;
	}
	.why .tag {
		margin-top: 28px;
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
	}

	/* ---------- 07 free ---------- */
	.free .g12 {
		align-items: center;
	}
	.free .sec-head {
		grid-column: 1/6;
	}
	.pledges {
		list-style: none;
		margin: 28px 0 0;
		padding: 0;
		border-top: 1px solid var(--rule);
	}
	.pledges li {
		padding: 12px 0;
		border-bottom: 1px solid var(--rule);
		font: 500 12px/1.3 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.pledges li::before {
		content: '';
		width: 6px;
		height: 6px;
		background: var(--ultra);
	}
	.free .ctas {
		margin-top: 30px;
	}
	.free-plate {
		grid-column: 7/13;
	}
	.infra {
		margin-top: clamp(56px, 6vw, 88px);
		border-top: 1px solid var(--rule);
		padding-top: 22px;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 24px;
	}
	.infra div {
		font-size: 15px;
	}
	.infra a {
		color: inherit;
		text-decoration-color: var(--rule-2);
		text-underline-offset: 0.22em;
	}
	.infra a:hover {
		text-decoration-color: var(--ultra);
	}
	.infra .label {
		display: block;
		margin-bottom: 8px;
	}

	/* ---------- look inside ---------- */
	.inside {
		padding-top: 0;
	}
	.ins-grid {
		margin-top: 48px;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 20px;
	}
	.ins {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 18px 18px 22px;
		background: var(--paper);
		border: 1px solid var(--rule);
		border-radius: 14px;
		text-decoration: none;
		color: inherit;
		transition:
			opacity 0.9s var(--ease) var(--rd, 0s),
			translate 1.1s var(--ease) var(--rd, 0s),
			transform 0.5s var(--ease),
			border-color 0.3s,
			box-shadow 0.5s var(--ease);
	}
	.ins:hover {
		transform: translateY(-4px);
		border-color: var(--rule-2);
		box-shadow: 0 26px 50px -34px rgba(23, 24, 32, 0.45);
	}
	.ins-ill {
		aspect-ratio: 16/10;
		display: grid;
		place-items: center;
		overflow: hidden;
		background: var(--ivory);
		border-radius: 8px;
		margin-bottom: 8px;
		padding: 10px;
	}
	.ins-ill :global(svg) {
		width: 100%;
		height: 100%;
	}
	.ins h3 {
		font-size: 22px;
		letter-spacing: -0.025em;
	}
	.ins p {
		color: var(--ink-2);
		font-size: 15.5px;
		line-height: 1.5;
	}
	.ins .go {
		opacity: 1;
		transform: none;
		margin-top: auto;
		padding-top: 8px;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-weight: 500;
		color: var(--ultra-ink);
	}
	.ins .arrow {
		transition: transform 0.4s var(--ease);
	}
	.ins:hover .arrow {
		transform: translateX(3px);
	}

	/* ---------- closing ---------- */
	.closing {
		background: var(--ink);
		color: var(--ivory);
		overflow: hidden;
	}
	/* --ink is light in dark mode; keep the closing band dark so its pale text stays readable */
	:global(html[data-theme='dark']) .closing {
		background: var(--night-2);
		color: var(--ink);
		border-block: 1px solid var(--rule);
	}
	.closing .wrap {
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		column-gap: 24px;
		align-items: center;
		padding-top: clamp(88px, 10vw, 140px);
		padding-bottom: clamp(88px, 10vw, 140px);
	}
	.close-in {
		grid-column: 1/7;
	}
	.closing .label {
		color: #9a9ba6;
	}
	.closing h2 {
		margin-top: 22px;
		font-size: clamp(46px, 5.6vw, 88px);
		letter-spacing: -0.045em;
		line-height: 0.95;
	}
	.close-serif {
		margin-top: 16px;
		font: italic 400 clamp(24px, 2.4vw, 36px) / 1.15 var(--serif);
		color: color-mix(in srgb, var(--ultra) 55%, #fff);
	}
	.closing .ctas {
		margin-top: 36px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 24px;
	}
	.btn-light {
		background: var(--ivory);
		color: var(--ink);
	}
	.btn-light:hover {
		background: #fff;
	}
	.tlink-light {
		color: var(--ivory);
		border-color: var(--ivory);
	}
	:global(html[data-theme='dark']) .btn-light {
		background: var(--ink);
		color: var(--ivory);
	}
	:global(html[data-theme='dark']) .btn-light:hover {
		background: #fff;
	}
	:global(html[data-theme='dark']) .tlink-light {
		color: var(--ink);
		border-color: var(--ink);
	}
	.close-ill {
		grid-column: 8/13;
	}
	:global(html:not([data-theme='dark'])) .close-ill :global(svg) {
		filter: invert(1) hue-rotate(180deg);
		opacity: 0.92;
	}
	.close-ill :global(svg rect[fill='url(#g-am)']) {
		display: none;
	}

	/* ---------- footer ---------- */
	.tt-footer {
		border-top: 1px solid var(--ink);
	}
	:global(html[data-theme='dark']) .tt-footer {
		border-top-color: var(--rule-2);
	}
	.foot {
		display: grid;
		grid-template-columns: 1.4fr repeat(3, 1fr);
		gap: 28px;
		padding: 44px 0 26px;
		font-size: 14.5px;
		border-top: 0;
		margin: 0;
		max-width: none;
	}
	.foot ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 9px;
	}
	.foot a {
		text-decoration: none;
		color: var(--ink-2);
	}
	.foot a:hover {
		color: var(--ink);
	}
	.foot .label {
		margin-bottom: 14px;
		display: block;
	}
	.bigmark {
		padding: 26px 0 22px;
		color: var(--ink);
	}
	.bigmark :global(.dotmark) {
		width: 100%;
		height: auto;
	}
	.bigmark:global(.armed) :global(.on .d),
	.bigmark:global(.armed) :global(.end) {
		opacity: 0;
	}
	.bigmark:global(.lit) :global(.on .d),
	.bigmark:global(.lit) :global(.end) {
		opacity: 1;
		transform-box: fill-box;
		transform-origin: center;
		animation: pop 0.5s var(--ease) both;
		animation-delay: calc(var(--d) * 1100ms);
	}
	.bigmark :global(.on .d) {
		transform-box: fill-box;
		transform-origin: center;
		transition:
			fill 0.35s,
			transform 0.35s var(--ease);
	}
	@media (prefers-reduced-motion: no-preference) {
		.bigmark:global(.live) :global(.on .d) {
			animation: dotWave 4.2s ease-in-out infinite;
			animation-delay: calc(var(--d) * 2600ms);
		}
	}
	.bigmark :global(.on .d.hot) {
		animation: none;
		fill: var(--ultra);
		transform: scale(1.55);
	}
	.bigmark :global(.off circle.hot) {
		fill: var(--ultra);
		opacity: 1;
	}
	@keyframes dotWave {
		0%,
		30%,
		100% {
			fill: currentColor;
			transform: none;
		}
		12% {
			fill: var(--ultra);
			transform: scale(1.35);
		}
	}
	.credit {
		padding: 0 0 26px;
		font: 400 15px/1 var(--sans);
		color: var(--ink-2);
		display: flex;
		align-items: baseline;
		gap: 0;
	}
	.credit b {
		margin-left: 0.3em;
		font-weight: 700;
		color: var(--ink);
		letter-spacing: -0.01em;
	}
	.credit i {
		display: inline-block;
		width: 0.34em;
		height: 0.34em;
		background: var(--ultra);
		margin-left: 0.08em;
	}
	.fine {
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 10px;
		padding: 20px 0 30px;
		border-top: 1px solid var(--rule);
		font: 400 12px/1.4 var(--mono);
		color: var(--ink-3);
	}
	.fine-note {
		flex-basis: 100%;
		max-width: 92ch;
		font: 400 12px/1.6 var(--sans);
	}
	.fine a {
		color: inherit;
		text-decoration-color: var(--rule-2);
	}
	.fine a:hover {
		color: var(--ink);
	}

	/* ---------- reveals ---------- */
	.intro [data-r] {
		opacity: 0;
		translate: 0 44px;
		transition:
			opacity 0.6s var(--ease),
			translate 0.73s var(--ease),
			scale 0.73s var(--ease);
		transition-delay: var(--rd, 0s);
	}
	.intro [data-r='scale'] {
		scale: 0.95;
	}
	.intro [data-r]:global(.in) {
		opacity: 1;
		translate: 0 0;
		scale: 1;
	}

	@media (prefers-reduced-motion: no-preference) {
		@supports ((animation-timeline: view()) and (animation-range: entry)) {
			.reader-wrap::before {
				animation: fan-a linear both;
				animation-timeline: view();
				animation-range: entry 10% cover 50%;
			}
			.reader-wrap::after {
				animation: fan-b linear both;
				animation-timeline: view();
				animation-range: entry 10% cover 50%;
			}
			.why .stmt .w {
				animation: inkFade linear both;
				animation-timeline: view();
				animation-range: cover 15% cover 40%;
			}
		}
	}
	@keyframes drift {
		to {
			translate: 0 -90px;
			opacity: 0.25;
		}
	}
	@keyframes fan-a {
		from {
			rotate: 0deg;
			translate: 0 0;
		}
		to {
			rotate: -3.4deg;
			translate: -10px 6px;
		}
	}
	@keyframes fan-b {
		from {
			rotate: 0deg;
		}
		to {
			rotate: 2.2deg;
			translate: 8px 2px;
		}
	}
	@keyframes inkFade {
		from {
			opacity: 0.16;
		}
	}

	/* ---------- responsive ---------- */
	@media (max-width: 1100px) {
		.hero-copy {
			grid-column: 1/7;
		}
		.hero-plate {
			grid-column: 7/13;
		}
		.cases .sec-head {
			grid-column: 1/7;
		}
		.case-plate {
			grid-column: 7/13;
		}
		.course {
			grid-column: 1/13;
		}
		.stage {
			grid-column: 1/13;
			margin-top: 20px;
		}
		.course ol {
			display: flex;
			overflow-x: auto;
			gap: 4px;
		}
		.course li {
			flex: none;
		}
		.course-foot {
			display: none;
		}
		.reader-wrap {
			grid-column: 1/13;
			order: 2;
			margin-top: 40px;
		}
		.papers .sec-head {
			grid-column: 1/13;
		}
		.inf-plate {
			grid-column: 1/13;
		}
		.kv {
			grid-column: 1/13;
			margin-top: 40px;
		}
		.free .sec-head {
			grid-column: 1/13;
		}
		.free-plate {
			grid-column: 1/13;
			margin-top: 32px;
		}
		.gpu .sec-head {
			grid-column: 1/13;
		}
		.gpu .figs {
			grid-column: 1/13;
			margin-top: 36px;
		}
		.curr-head .sec-head {
			grid-column: 1/13;
		}
		.curr-head .side {
			grid-column: 1/13;
			margin-top: 32px;
		}
		.quotes {
			grid-template-columns: 1fr;
		}
		.q-lead {
			max-width: 560px;
		}
		.qwall {
			margin-inline: calc(var(--pad) * -1);
		}
		.q-bleed {
			padding: 0 var(--pad);
			overflow-x: clip;
		}
	}
	@media (max-width: 980px) {
		.ins-grid {
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 860px) {
		.hero-copy,
		.hero-plate,
		.cases .sec-head,
		.case-plate,
		.close-in,
		.close-ill {
			grid-column: 1/13;
		}
		.hero-plate {
			margin: 44px 0 0;
		}
		.case-plate,
		.close-ill {
			margin-top: 36px;
		}
		.trust-top {
			flex-direction: column;
			align-items: flex-start;
		}
		.rd-body {
			grid-template-columns: 1fr;
		}
		.page {
			border-right: 0;
			border-bottom: 1px solid var(--rule);
		}
		.infra,
		.foot {
			grid-template-columns: 1fr 1fr;
		}
	}
	@media (max-width: 620px) {
		.big-sub {
			white-space: normal;
		}
		.qc {
			width: 260px;
		}
	}
	@media (max-width: 520px) {
		.tt-landing {
			font-size: 16px;
		}
		.hero h1 {
			font-size: clamp(42px, 12.4vw, 56px);
		}
		.stats b {
			font-size: 17px;
		}
		.stats div {
			padding-right: 10px;
		}
		.stats div + div {
			padding-left: 12px;
		}
		.gpu .figs {
			gap: 10px;
		}
		.rd-tools .seg button:nth-child(n + 4) {
			display: none;
		}
		.rd-tools .saved {
			display: none;
		}
		.reader-wrap {
			padding-right: 12px;
		}
		.case-rows .lg span {
			display: none;
		}
		.cpl-fig {
			overflow-x: auto;
		}
		.cpl-fig :global(.ill) {
			min-width: 480px;
		}
		.mod {
			min-height: 0;
		}
		.infra,
		.foot {
			grid-template-columns: 1fr;
		}
	}
</style>
