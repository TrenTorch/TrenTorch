<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import DsaSummit from '$components/DsaSummit.svelte';
	import SEO from '$components/SEO.svelte';
	import {
		problemsetModules,
		problemsetProblems,
		buildPotdProblems,
		type ProblemsetDifficulty,
		type ProblemsetProblem
	} from '$data/problemset';

	type ProblemsetModuleId = string;
	import { potdEntries } from '$data/potd';
	import {
		filterProblemset,
		getProblemsetStatus,
		type ProblemsetFilters,
		type ProblemsetStatus
	} from '$processes/problemset/filter-problems';
	import { solved } from '$processes/progress-tracking/solved.svelte';
	import { attempted } from '$processes/progress-tracking/attempted.svelte';
	import { getTodaysPotd } from '$processes/potd/get-todays-potd';
	import { createPotdCountdown } from '$processes/potd/potd-countdown.svelte';
	import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
	import { buildCourseJsonLd } from '$processes/seo/build-course-json-ld';
	import { gateBehindSignIn } from '$processes/auth/gate-behind-sign-in';
	import { withSiteName } from '$processes/seo/with-site-name';
	import { lib } from '../../lib/illustrations';
	import { toDifficultyCode } from '../../lib/curriculum';
	import { buildCurriculumDomains } from '../../lib/curriculum-problemset';
	import { withReturnTo } from '../../lib/safe-return-to';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Domains the Problemset has its own questions for, plus every other curriculum domain (other ML
	// subjects, Inference, GPU, DSA Sheet) with its questions, all counted from the data.
	const extra = $derived(
		buildCurriculumDomains(new Set(problemsetModules.map((m) => m.id)), data.cuda ?? [])
	);
	const allModules = $derived([...problemsetModules, ...extra.modules]);
	const corePool = $derived([...problemsetProblems, ...extra.problems]);
	const GENERIC_ICON =
		'<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="13" height="13" rx="2"/><path d="M7 8h6M7 12h4"/></svg>';

	const PAGE_SIZE = 25;
	const DOM_COLLAPSE_KEY = 'tt-dom-col';

	const ARROW_SVG =
		'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
	const DIAG_ARROW =
		'<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

	const DOMAIN_ICONS: Record<ProblemsetModuleId, string> = {
		'part-mathematics':
			'<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-9l5 6-5 6h9"/></svg>',
		'part-data-science':
			'<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16V11M8.5 16V7M13 16V9.5M17 16V4M3 16.5h15"/></svg>',
		'part-classical-ml':
			'<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="4.5" r="1.8"/><circle cx="5" cy="15.5" r="1.8"/><circle cx="15" cy="10" r="1.8"/><path d="M5 6.3v7.4M6.6 5.3l6.8 3.8M6.6 14.7l6.8-3.8"/></svg>',
		'part-deep-learning':
			'<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3l7 3.5-7 3.5-7-3.5zM3 10l7 3.5 7-3.5M3 13.5l7 3.5 7-3.5"/></svg>',
		'part-language-modelling-attention-llms':
			'<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="5" width="10" height="10" rx="1.5"/><path d="M8 2.5V5M12 2.5V5M8 15v2.5M12 15v2.5M2.5 8H5M2.5 12H5M15 8h2.5M15 12h2.5"/></svg>'
	};

	const DOMAIN_PLATES: Record<ProblemsetModuleId, string> = $derived({
		...extra.plates,
		'part-mathematics': 'mod-math',
		'part-data-science': 'mod-data',
		'part-classical-ml': 'mod-classic',
		'part-deep-learning': 'mod-deep',
		'part-language-modelling-attention-llms': 'mod-llm'
	});

	const DIFFICULTY_OPTIONS: {
		value: ProblemsetDifficulty;
		code: 'b' | 'i' | 'a';
		label: string;
	}[] = [
		{ value: 'Beginner', code: 'b', label: 'Beginner' },
		{ value: 'Intermediate', code: 'i', label: 'Intermediate' },
		{ value: 'Advanced', code: 'a', label: 'Advanced' }
	];

	function topicLabel(topic: string): string {
		const phrases: Record<string, string> = {
			'ab testing': 'A/B Testing'
		};
		if (phrases[topic]) return phrases[topic];
		return topic.replace(/\b\w/g, (ch) => ch.toUpperCase());
	}

	const INITIAL_SEARCH = browser ? page.url.searchParams : null;

	function parseInitialModule(): ProblemsetModuleId | '' {
		if (!INITIAL_SEARCH) return '';
		const raw = INITIAL_SEARCH.get('module') ?? INITIAL_SEARCH.get('m') ?? '';
		if (raw === '') return '';
		const mods = untrack(() => allModules);
		const byIdx = Number(raw);
		if (!Number.isNaN(byIdx) && mods[byIdx]) return mods[byIdx].id;
		return mods.some((m) => m.id === raw) ? (raw as ProblemsetModuleId) : '';
	}

	function parseInitialDifficulty(): ProblemsetDifficulty | '' {
		if (!INITIAL_SEARCH) return '';
		const raw = INITIAL_SEARCH.get('difficulty') ?? INITIAL_SEARCH.get('d') ?? '';
		if (raw === 'b' || raw === 'Beginner') return 'Beginner';
		if (raw === 'i' || raw === 'Intermediate') return 'Intermediate';
		if (raw === 'a' || raw === 'Advanced') return 'Advanced';
		return '';
	}

	function parseInitialTopics(): string[] {
		if (!INITIAL_SEARCH) return [];
		const raw = INITIAL_SEARCH.get('tp') ?? INITIAL_SEARCH.get('topic') ?? '';
		return raw ? raw.split('|').filter(Boolean) : [];
	}

	function parseInitialCompanies(): string[] {
		if (!INITIAL_SEARCH) return [];
		const raw = INITIAL_SEARCH.get('co') ?? INITIAL_SEARCH.get('company') ?? '';
		return raw ? raw.split('|').filter(Boolean) : [];
	}

	let selectedModuleId = $state<ProblemsetModuleId | ''>(parseInitialModule());
	let searchQuery = $state(INITIAL_SEARCH?.get('q') ?? '');
	let selectedDifficulty = $state<ProblemsetDifficulty | ''>(parseInitialDifficulty());
	let selectedStatus = $state<ProblemsetStatus>(
		((INITIAL_SEARCH?.get('status') ?? INITIAL_SEARCH?.get('st') ?? 'all') ||
			'all') as ProblemsetStatus
	);
	const selectedTopics = new SvelteSet<string>(parseInitialTopics());
	const selectedCompanies = new SvelteSet<string>(parseInitialCompanies());
	let companyCasesOnly = $state(
		INITIAL_SEARCH
			? INITIAL_SEARCH.get('companyCases') === 'true' || INITIAL_SEARCH.get('cs') === '1'
			: false
	);
	let pastPotdOnly = $state(INITIAL_SEARCH ? INITIAL_SEARCH.get('potd') === '1' : false);
	let currentPage = $state(Math.max(1, Number(INITIAL_SEARCH?.get('page')) || 1));

	let topicFilterText = $state('');
	let companyFilterText = $state('');
	let filterPanelOpen = $state(false);
	let domainsCollapsed = $state(false);
	let pastPotdSlugs = $state<ReadonlySet<string>>(new Set());

	let searchInputEl: HTMLInputElement | undefined = $state();
	let filterWrapperEl: HTMLElement | undefined = $state();
	let filterBtnEl: HTMLButtonElement | undefined = $state();
	let listSectionEl: HTMLElement | undefined = $state();
	let domListEl: HTMLElement | undefined = $state();
	let vizFigEl: HTMLElement | undefined = $state();
	let plateEl: HTMLElement | undefined = $state();

	const countdown = createPotdCountdown((today) => {
		pastPotdSlugs = new Set(
			potdEntries.filter((entry) => entry.date < today).map((entry) => entry.questionId)
		);
	});
	const todaysPotd = $derived(browser ? getTodaysPotd(data.potdSummaries) : undefined);

	const potdExtras = $derived(buildPotdProblems(data.potdSummaries));
	const allProblems = $derived([...corePool, ...potdExtras]);
	const indexMap = $derived(new Map(corePool.map((p, idx) => [p.slug, idx + 1])));

	const totalSolved = $derived(corePool.filter((p) => solved.isSolved(p.slug)).length);

	// Topic and company facet lists built from core problemset
	const allTopics = $derived(
		[...new Set(corePool.map((p) => p.topic))]
			.sort((a, b) => topicLabel(a).localeCompare(topicLabel(b)))
			.map((t) => ({
				value: t,
				label: topicLabel(t),
				count: corePool.filter((p) => p.topic === t).length
			}))
	);

	const allCompanies = $derived(
		[...new Set(corePool.map((p) => p.caseCompany).filter((c): c is string => Boolean(c)))]
			.sort((a, b) => a.localeCompare(b))
			.map((c) => ({
				value: c,
				count: corePool.filter((p) => p.caseCompany === c).length
			}))
	);

	const visibleTopicChoices = $derived(
		topicFilterText.trim()
			? allTopics.filter((t) =>
					t.label.toLowerCase().includes(topicFilterText.trim().toLowerCase())
				)
			: allTopics
	);

	const visibleCompanyChoices = $derived(
		companyFilterText.trim()
			? allCompanies.filter((c) =>
					c.value.toLowerCase().includes(companyFilterText.trim().toLowerCase())
				)
			: allCompanies
	);

	function applyMultiTopicCompany(
		items: ProblemsetProblem[],
		skipModule = false
	): ProblemsetProblem[] {
		const baseFilters: ProblemsetFilters = {
			query: searchQuery,
			moduleId: skipModule ? '' : selectedModuleId,
			topic: selectedTopics.size === 1 ? [...selectedTopics][0] : '',
			company: selectedCompanies.size === 1 ? [...selectedCompanies][0] : '',
			difficulty: selectedDifficulty,
			status: selectedStatus,
			pastPotdOnly,
			companyCasesOnly
		};
		let out = filterProblemset(items, baseFilters, solved.slugs, attempted.slugs, pastPotdSlugs);
		if (selectedTopics.size > 1) {
			out = out.filter((p) => selectedTopics.has(p.topic));
		}
		if (selectedCompanies.size > 1) {
			out = out.filter((p) => Boolean(p.caseCompany && selectedCompanies.has(p.caseCompany)));
		}
		return out;
	}

	const filteredProblems = $derived(applyMultiTopicCompany(allProblems, false));
	const domainMatchPool = $derived(applyMultiTopicCompany(allProblems, true));

	const allPoolCount = $derived(domainMatchPool.length);
	const domainCounts = $derived(
		new Map(
			allModules.map((m) => [m.id, domainMatchPool.filter((p) => p.moduleId === m.id).length])
		)
	);

	const totalPages = $derived(Math.max(1, Math.ceil(filteredProblems.length / PAGE_SIZE)));
	const safePage = $derived(Math.min(currentPage, totalPages));
	const pagedProblems = $derived(
		filteredProblems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
	);

	const selectedModule = $derived(allModules.find((m) => m.id === selectedModuleId) ?? null);
	const scopeProblems = $derived(
		selectedModuleId ? corePool.filter((p) => p.moduleId === selectedModuleId) : corePool
	);
	const scopeSolved = $derived(scopeProblems.filter((p) => solved.isSolved(p.slug)).length);
	const scopePct = $derived(
		scopeProblems.length ? Math.round((scopeSolved / scopeProblems.length) * 100) : 0
	);
	const plateSvg = $derived(
		selectedModuleId ? (lib[DOMAIN_PLATES[selectedModuleId]]?.() ?? '') : ''
	);

	const panelFilterCount = $derived(
		(selectedStatus !== 'all' ? 1 : 0) +
			selectedTopics.size +
			selectedCompanies.size +
			(companyCasesOnly ? 1 : 0) +
			(pastPotdOnly ? 1 : 0)
	);

	interface ActiveChip {
		kind: 'd' | 'st' | 'tp' | 'co' | 'cs' | 'potd';
		value: string;
		label: string;
	}
	const activeChips = $derived.by((): ActiveChip[] => {
		const out: ActiveChip[] = [];
		if (selectedDifficulty) out.push({ kind: 'd', value: '', label: selectedDifficulty });
		if (selectedStatus !== 'all') {
			out.push({
				kind: 'st',
				value: '',
				label: selectedStatus.charAt(0).toUpperCase() + selectedStatus.slice(1)
			});
		}
		for (const t of selectedTopics) out.push({ kind: 'tp', value: t, label: topicLabel(t) });
		for (const c of selectedCompanies) out.push({ kind: 'co', value: c, label: c });
		if (companyCasesOnly) out.push({ kind: 'cs', value: '', label: 'Case studies' });
		if (pastPotdOnly) out.push({ kind: 'potd', value: '', label: 'Past Problem of the Day' });
		return out;
	});

	function filterParams(): URLSearchParams {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- builds a URL string, not reactive state
		const params = new URLSearchParams();
		if (selectedModuleId) params.set('module', selectedModuleId);
		if (searchQuery.trim()) params.set('q', searchQuery.trim());
		if (selectedDifficulty) params.set('difficulty', selectedDifficulty);
		if (selectedStatus !== 'all') params.set('status', selectedStatus);
		if (selectedTopics.size > 0) params.set('tp', [...selectedTopics].join('|'));
		if (selectedCompanies.size > 0) params.set('co', [...selectedCompanies].join('|'));
		if (companyCasesOnly) params.set('companyCases', 'true');
		if (pastPotdOnly) params.set('potd', '1');
		if (safePage > 1) params.set('page', String(safePage));
		return params;
	}

	function syncUrl() {
		if (!browser) return;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const url = new URL(window.location.href);
		url.search = filterParams().toString();
		window.history.replaceState(window.history.state, '', url);
	}

	function updateFilter(fn: () => void) {
		fn();
		currentPage = 1;
		syncUrl();
	}

	function clearAllFilters() {
		selectedModuleId = '';
		selectedDifficulty = '';
		selectedStatus = 'all';
		selectedTopics.clear();
		selectedCompanies.clear();
		companyCasesOnly = false;
		pastPotdOnly = false;
		searchQuery = '';
		currentPage = 1;
		syncUrl();
	}

	function removeChip(chip: ActiveChip) {
		updateFilter(() => {
			if (chip.kind === 'd') selectedDifficulty = '';
			else if (chip.kind === 'st') selectedStatus = 'all';
			else if (chip.kind === 'tp') selectedTopics.delete(chip.value);
			else if (chip.kind === 'co') selectedCompanies.delete(chip.value);
			else if (chip.kind === 'cs') companyCasesOnly = false;
			else if (chip.kind === 'potd') pastPotdOnly = false;
		});
	}

	function toggleTopic(val: string) {
		updateFilter(() => {
			if (selectedTopics.has(val)) selectedTopics.delete(val);
			else selectedTopics.add(val);
		});
	}

	function toggleCompany(val: string) {
		updateFilter(() => {
			if (selectedCompanies.has(val)) selectedCompanies.delete(val);
			else selectedCompanies.add(val);
		});
	}

	function toggleDomainsCollapsed() {
		domainsCollapsed = !domainsCollapsed;
		try {
			window.localStorage.setItem(DOM_COLLAPSE_KEY, domainsCollapsed ? '1' : '');
		} catch {
			// Ignore storage errors in private mode
		}
	}

	function goPage(delta: number) {
		const next = Math.max(1, Math.min(totalPages, safePage + delta));
		if (next === safePage) return;
		currentPage = next;
		syncUrl();
		const still =
			typeof window.matchMedia === 'function' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		listSectionEl?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
	}

	function onDomKeyDown(e: KeyboardEvent) {
		const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (!step || !domListEl) return;
		e.preventDefault();
		const btns = [...domListEl.querySelectorAll<HTMLButtonElement>('.dm')];
		const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
		if (btns.length) btns[(idx + step + btns.length) % btns.length].focus();
	}

	// Animate the domain header plate stroke when module changes
	$effect(() => {
		void selectedModuleId;
		void plateSvg;
		if (!browser) return;
		const still =
			typeof window.matchMedia === 'function' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (still) return;
		let cancelled = false;
		tick().then(() => {
			if (cancelled || !plateEl) return;
			const svg = plateEl.querySelector('svg');
			if (!svg) return;
			const strokes = [
				...svg.querySelectorAll<SVGGeometryElement>('path, line, polyline, circle, ellipse, rect')
			].filter((el) => {
				const st = el.getAttribute('stroke');
				return st && st !== 'none' && typeof el.getTotalLength === 'function';
			});
			strokes.forEach((el, i) => {
				let len: number;
				try {
					len = el.getTotalLength();
				} catch {
					return;
				}
				if (!len || len > 4000) return;
				el.style.transition = 'none';
				el.style.strokeDasharray = String(len);
				el.style.strokeDashoffset = String(len);
				el.getBoundingClientRect();
				el.style.transition = `stroke-dashoffset ${Math.min(1.6, 0.5 + len / 600)}s cubic-bezier(.2,.7,.2,1) ${Math.min(1.2, i * 0.006).toFixed(3)}s`;
				el.style.strokeDashoffset = '0';
			});
		});
		return () => {
			cancelled = true;
		};
	});

	onMount(() => {
		const stopClock = countdown.start();
		try {
			domainsCollapsed = window.localStorage.getItem(DOM_COLLAPSE_KEY) === '1';
		} catch {
			// Ignore storage errors
		}

		const onDocClick = (e: MouseEvent) => {
			const target = e.target as Node | null;
			if (filterPanelOpen && filterWrapperEl && target && !filterWrapperEl.contains(target)) {
				filterPanelOpen = false;
			}
		};
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && filterPanelOpen) {
				filterPanelOpen = false;
				filterBtnEl?.focus();
			}
			if (
				e.key === '/' &&
				document.activeElement &&
				!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
			) {
				e.preventDefault();
				searchInputEl?.focus();
				searchInputEl?.select();
			}
		};
		document.addEventListener('click', onDocClick);
		document.addEventListener('keydown', onKeyDown);

		// Interactive ps-stack figure: gradient descent ball loop, click-to-drop, layer highlight, pointer tilt
		const still =
			typeof window.matchMedia === 'function' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const svg = vizFigEl?.querySelector('svg') as SVGSVGElement | null | undefined;
		let raf = 0;
		let io: IntersectionObserver | undefined;
		const cleanups: (() => void)[] = [];

		if (svg) {
			const X0 = Number(svg.dataset.x0 || 240);
			const A = Number(svg.dataset.a || 120);
			const B = Number(svg.dataset.b || 48);
			const CY = 138;
			const z = (u: number, v: number) => (42 * (u * u + 0.6 * v * v)) / 1.6;
			const pt = (u: number, v: number): [number, number] => [
				X0 + (u - v) * A,
				CY + (u + v) * B - z(u, v)
			];
			const ball = svg.querySelector<SVGCircleElement>('.ps-ball');
			const trail = svg.querySelector<SVGPathElement>('.ps-trail');
			if (ball && trail) {
				let path: [number, number][] = [];
				let t0 = 0;
				let visible = true;
				const steps = (u: number, v: number): [number, number][] => {
					const out: [number, number][] = [[u, v]];
					for (let i = 0; i < 26; i++) {
						u -= 0.16 * 2 * u;
						v -= 0.16 * 2 * 0.6 * v;
						out.push([u, v]);
					}
					return out;
				};
				const startBall = (u: number, v: number) => {
					path = steps(u, v);
					t0 = performance.now();
				};
				const drawBall = (u: number, v: number) => {
					const [x, y] = pt(u, v);
					ball.setAttribute('cx', x.toFixed(1));
					ball.setAttribute('cy', y.toFixed(1));
				};
				const buildTrailD = (pts: [number, number][]) =>
					pts
						.map(([a, b], n) => {
							const [x, y] = pt(a, b);
							return `${n ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
						})
						.join('');

				startBall(0.92, -0.85);
				if (still) {
					const end = path[path.length - 1];
					drawBall(end[0], end[1]);
					trail.setAttribute('d', buildTrailD(path));
				} else {
					const frame = (now: number) => {
						raf = requestAnimationFrame(frame);
						if (!visible || document.hidden) return;
						const dur = 420;
						const elapsed = Math.max(0, now - t0);
						const i = Math.floor(elapsed / dur);
						if (i >= path.length + 4) {
							const a = Math.random() * Math.PI * 2;
							startBall(0.95 * Math.cos(a), 0.95 * Math.sin(a));
							return;
						}
						const j = Math.min(i, path.length - 1);
						const nx = Math.min(j + 1, path.length - 1);
						const f = Math.min(1, (elapsed % dur) / dur);
						const e = f * f * (3 - 2 * f);
						const u = path[j][0] + (path[nx][0] - path[j][0]) * e;
						const v = path[j][1] + (path[nx][1] - path[j][1]) * e;
						drawBall(u, v);
						trail.setAttribute('d', buildTrailD(path.slice(0, j + 1).concat([[u, v]])));
					};
					raf = requestAnimationFrame(frame);
					if ('IntersectionObserver' in window && vizFigEl) {
						io = new IntersectionObserver((es) => {
							visible = es[0]?.isIntersecting ?? true;
						});
						io.observe(vizFigEl);
					}
				}

				const bowlLayer = svg.querySelector('.ps-l[data-l="0"]');
				if (bowlLayer) {
					const onBowlClick = (e: Event) => {
						const pe = e as MouseEvent;
						const m = svg.getScreenCTM?.();
						if (!m) return;
						const p = new DOMPoint(pe.clientX, pe.clientY).matrixTransform(m.inverse());
						const s = (p.x - X0) / A;
						const d = (p.y + 24 - CY) / B;
						const uu = Math.max(-1, Math.min(1, (s + d) / 2));
						const vv = Math.max(-1, Math.min(1, (d - s) / 2));
						startBall(uu, vv);
						if (still) {
							const end = path[path.length - 1];
							drawBall(end[0], end[1]);
							trail.setAttribute('d', buildTrailD(path));
						}
					};
					bowlLayer.addEventListener('click', onBowlClick);
					cleanups.push(() => bowlLayer.removeEventListener('click', onBowlClick));
				}
			}

			for (const g of svg.querySelectorAll<HTMLElement>('.ps-l, .ps-eq')) {
				const enter = () => {
					svg.dataset.on = g.dataset.l ?? '';
				};
				const leave = () => {
					svg.dataset.on = '';
				};
				g.addEventListener('pointerenter', enter);
				g.addEventListener('pointerleave', leave);
				cleanups.push(() => {
					g.removeEventListener('pointerenter', enter);
					g.removeEventListener('pointerleave', leave);
				});
			}

			if (!still && vizFigEl) {
				const onMove = (e: PointerEvent) => {
					const r = vizFigEl!.getBoundingClientRect();
					vizFigEl!.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
					vizFigEl!.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
				};
				const onLeave = () => {
					vizFigEl!.style.setProperty('--mx', '0');
					vizFigEl!.style.setProperty('--my', '0');
				};
				vizFigEl.addEventListener('pointermove', onMove);
				vizFigEl.addEventListener('pointerleave', onLeave);
				cleanups.push(() => {
					vizFigEl?.removeEventListener('pointermove', onMove);
					vizFigEl?.removeEventListener('pointerleave', onLeave);
				});
			}
		}

		return () => {
			stopClock();
			document.removeEventListener('click', onDocClick);
			document.removeEventListener('keydown', onKeyDown);
			if (raf) cancelAnimationFrame(raf);
			io?.disconnect();
			for (const fn of cleanups) fn();
		};
	});

	const psStackSvg = lib['ps-stack']?.() ?? '';
	const emptyIllSvg = lib['mod-data']?.() ?? '';

	// The /problemset address for the current filters, search and page, so a question opened from here
	// brings the student back to exactly this list.
	function currentLocation(): string {
		const params = filterParams();
		const qs = params.toString();
		return `/problemset${qs ? `?${qs}` : ''}`;
	}

	function rowHref(slug: string): string {
		const base = resolve('/ide/[id]', { id: slug });
		const href =
			safePage > 1 ? `${base}?src=problemset&from=${safePage}` : `${base}?src=problemset`;
		return withReturnTo(href, currentLocation());
	}
</script>

<SEO
	title={withSiteName('Problemset')}
	description="Hands-on machine learning problems with tests that run in your browser: maths, data science, classical ML, deep learning and LLMs."
	path="/problemset"
	jsonLd={[
		buildBreadcrumbJsonLd([
			{ name: 'Home', path: '/' },
			{ name: 'Problemset', path: '/problemset' }
		]),
		buildCourseJsonLd(
			'TrenTorch Problemset',
			'Standalone machine learning problems with real company scenarios and browser-verified unit tests.',
			'/problemset'
		)
	]}
/>

<main id="main" class="ps">
	<header class="ps-hero">
		<div class="ps-hl">
			<span class="label">Practice</span>
			<h1>Problemset</h1>
			<dl class="ps-stats">
				<div>
					<dd>{corePool.length}</dd>
					<dt>Problems</dt>
				</div>
				<div>
					<dd>{allModules.length}</dd>
					<dt>Domains</dt>
				</div>
				<div>
					<dd>{totalSolved}</dd>
					<dt>Completed</dt>
				</div>
			</dl>
			{#if todaysPotd}
				<a
					class="sr-p"
					href="{resolve('/ide/[id]', { id: todaysPotd.question.slug })}?src=potd"
					title="{todaysPotd.question.title} · {todaysPotd.question.difficulty}"
					onclick={gateBehindSignIn}
				>
					<span class="sr-tag">
						<i></i>
						{todaysPotd.question.companies?.names?.[0]
							? `${todaysPotd.question.companies.names[0]} speed-run`
							: 'Daily speed-run'}
					</span>
					<span class="sr-clock" aria-label="Time left today">{countdown.time || '--:--:--'}</span>
					<span class="sr-go">
						Try now
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
						{@html DIAG_ARROW}
					</span>
				</a>
			{:else}
				<a class="sr-p" href={resolve('/potd')} onclick={gateBehindSignIn}>
					<span class="sr-tag"><i></i>Daily speed-run</span>
					<span class="sr-clock" aria-label="Time left today">{countdown.time || '--:--:--'}</span>
					<span class="sr-go">
						Try now
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
						{@html DIAG_ARROW}
					</span>
				</a>
			{/if}
		</div>
		<figure class="ps-viz" bind:this={vizFigEl}>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
			{@html psStackSvg}
			<figcaption>Point at a layer. Click the bowl to drop the ball somewhere else.</figcaption>
		</figure>
	</header>

	<div class="ps-body" class:col={domainsCollapsed}>
		<aside class="dom" aria-label="Domains">
			<div class="dom-h">
				<span class="label">Domains · <b>{allModules.length}</b></span>
				<button
					type="button"
					class="ib dom-t"
					aria-expanded={!domainsCollapsed}
					aria-controls="domList"
					aria-label={domainsCollapsed ? 'Expand the domain list' : 'Collapse the domain list'}
					title={domainsCollapsed ? 'Expand' : 'Collapse'}
					onclick={toggleDomainsCollapsed}
				>
					<svg viewBox="0 0 16 16" aria-hidden="true">
						<rect
							x="2"
							y="2.5"
							width="12"
							height="11"
							rx="2"
							fill="none"
							stroke="currentColor"
							stroke-width="1.4"
						/>
						<path d="M6 2.5v11" stroke="currentColor" stroke-width="1.4" />
					</svg>
				</button>
			</div>
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<nav class="dom-l" id="domList" bind:this={domListEl} onkeydown={onDomKeyDown}>
				<button
					type="button"
					class="dm"
					aria-pressed={selectedModuleId === ''}
					title="All problems"
					onclick={() => updateFilter(() => (selectedModuleId = ''))}
				>
					<svg
						viewBox="0 0 20 20"
						aria-hidden="true"
						fill="none"
						stroke="currentColor"
						stroke-width="1.4"
						stroke-linecap="round"
						stroke-linejoin="round"
					>
						<rect x="3" y="3" width="5.5" height="5.5" rx="1" />
						<rect x="11.5" y="3" width="5.5" height="5.5" rx="1" />
						<rect x="3" y="11.5" width="5.5" height="5.5" rx="1" />
						<rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1" />
					</svg>
					<span>All problems</span>
					<i>{allPoolCount}</i>
				</button>
				{#each allModules as mod (mod.id)}
					<button
						type="button"
						class="dm"
						aria-pressed={selectedModuleId === mod.id}
						title={mod.title}
						onclick={() => updateFilter(() => (selectedModuleId = mod.id))}
					>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
						{@html DOMAIN_ICONS[mod.id] ?? GENERIC_ICON}
						<span>{mod.title}</span>
						<i>{domainCounts.get(mod.id) ?? 0}</i>
					</button>
				{/each}
			</nav>
		</aside>

		<section class="pl" aria-labelledby="plTitle" bind:this={listSectionEl}>
			<div class="plh">
				<div class="pl-tl">
					<span class="label">
						{selectedModule ? 'Domain' : `All domains · ${allModules.length}`}
					</span>
					<h2 id="plTitle">{selectedModule ? selectedModule.title : 'All problems'}</h2>
				</div>
				<div class="pl-ill" aria-hidden="true" bind:this={plateEl}>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
					{@html plateSvg}
				</div>
				<div class="pl-prog">
					<div>
						<span><b>{scopeSolved}</b> / <span>{scopeProblems.length}</span> solved</span>
						<span>{scopePct}%</span>
					</div>
					<i><b style="width:{Math.max(scopePct, scopeSolved ? 2 : 0)}%"></b></i>
				</div>
			</div>

			<div class="pl-bar">
				<label class="srch">
					<svg viewBox="0 0 16 16" aria-hidden="true">
						<circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5" />
						<path
							d="M10.5 10.5L14 14"
							stroke="currentColor"
							stroke-width="1.5"
							stroke-linecap="round"
						/>
					</svg>
					<span class="sr-only">Search problems</span>
					<input
						bind:this={searchInputEl}
						bind:value={searchQuery}
						oninput={() => {
							currentPage = 1;
							syncUrl();
						}}
						type="search"
						placeholder="Search problems, topics, companies"
						autocomplete="off"
						spellcheck="false"
					/>
					<kbd>/</kbd>
				</label>

				<div class="seg" role="group" aria-label="Difficulty">
					<button
						type="button"
						aria-pressed={selectedDifficulty === ''}
						onclick={() => updateFilter(() => (selectedDifficulty = ''))}
					>
						All
					</button>
					{#each DIFFICULTY_OPTIONS as opt (opt.value)}
						<button
							type="button"
							aria-pressed={selectedDifficulty === opt.value}
							onclick={() => updateFilter(() => (selectedDifficulty = opt.value))}
						>
							<i class="lv-{opt.code}"></i>{opt.label}
						</button>
					{/each}
				</div>

				<div class="navdd fdd" class:open={filterPanelOpen} bind:this={filterWrapperEl}>
					<button
						type="button"
						class="dd-btn fbtn"
						bind:this={filterBtnEl}
						aria-expanded={filterPanelOpen}
						aria-controls="fPanel"
						onclick={() => (filterPanelOpen = !filterPanelOpen)}
					>
						<svg viewBox="0 0 16 16" aria-hidden="true">
							<path
								d="M2 4h12M4.5 8h7M7 12h2"
								stroke="currentColor"
								stroke-width="1.5"
								stroke-linecap="round"
							/>
						</svg>
						Filters
						{#if panelFilterCount > 0}
							<span class="fcount">{panelFilterCount}</span>
						{/if}
					</button>
					<div class="dd-panel fpanel" id="fPanel" hidden={!filterPanelOpen}>
						<div class="fsec">
							<span class="flab">Status</span>
							<div class="fchips">
								{#each [{ value: 'all' as ProblemsetStatus, label: 'Any' }, { value: 'solved' as ProblemsetStatus, label: 'Solved' }, { value: 'attempted' as ProblemsetStatus, label: 'Attempted' }, { value: 'unsolved' as ProblemsetStatus, label: 'Unsolved' }] as st (st.value)}
									<button
										type="button"
										class="fchip"
										aria-pressed={selectedStatus === st.value}
										onclick={() => updateFilter(() => (selectedStatus = st.value))}
									>
										{st.label}
									</button>
								{/each}
							</div>
						</div>

						<div class="fsec">
							<span class="flab">Topic <i>{allTopics.length}</i></span>
							<input
								class="fsearch"
								type="search"
								bind:value={topicFilterText}
								placeholder="Find a topic"
								aria-label="Find a topic"
							/>
							<div class="fchips fscroll">
								{#each visibleTopicChoices as tp (tp.value)}
									<button
										type="button"
										class="fchip"
										aria-pressed={selectedTopics.has(tp.value)}
										onclick={() => toggleTopic(tp.value)}
									>
										{tp.label}<i>{tp.count}</i>
									</button>
								{/each}
							</div>
						</div>

						<div class="fsec">
							<span class="flab">Company <i>{allCompanies.length}</i></span>
							<input
								class="fsearch"
								type="search"
								bind:value={companyFilterText}
								placeholder="Find a company"
								aria-label="Find a company"
							/>
							<div class="fchips fscroll">
								{#each visibleCompanyChoices as co (co.value)}
									<button
										type="button"
										class="fchip"
										aria-pressed={selectedCompanies.has(co.value)}
										onclick={() => toggleCompany(co.value)}
									>
										{co.value}<i>{co.count}</i>
									</button>
								{/each}
							</div>
						</div>

						<label class="ftog">
							<input
								type="checkbox"
								checked={companyCasesOnly}
								onchange={(e) =>
									updateFilter(
										() => (companyCasesOnly = (e.currentTarget as HTMLInputElement).checked)
									)}
							/>
							<span class="sw" aria-hidden="true"></span>
							<span>
								<b>Company case studies</b>
								<small>Questions written around a company</small>
							</span>
						</label>

						<label class="ftog">
							<input
								type="checkbox"
								checked={pastPotdOnly}
								onchange={(e) =>
									updateFilter(
										() => (pastPotdOnly = (e.currentTarget as HTMLInputElement).checked)
									)}
							/>
							<span class="sw" aria-hidden="true"></span>
							<span>
								<b>Past Problem of the Day</b>
								<small>Featured on an earlier day</small>
							</span>
						</label>

						<div class="ffoot">
							<button
								type="button"
								class="btn-txt"
								onclick={() =>
									updateFilter(() => {
										selectedStatus = 'all';
										selectedTopics.clear();
										selectedCompanies.clear();
										companyCasesOnly = false;
										pastPotdOnly = false;
									})}
							>
								Reset
							</button>
							<button
								type="button"
								class="btn btn-ink btn-sm"
								onclick={() => {
									filterPanelOpen = false;
									filterBtnEl?.focus();
								}}
							>
								Show {filteredProblems.length}
								{filteredProblems.length === 1 ? 'problem' : 'problems'}
							</button>
						</div>
					</div>
				</div>
			</div>

			<div class="chips-on" aria-live="polite">
				{#if activeChips.length > 0}
					<span class="res">{filteredProblems.length} of {allProblems.length}</span>
					{#each activeChips as chip (`${chip.kind}:${chip.value}`)}
						<button type="button" class="on-chip" onclick={() => removeChip(chip)}>
							{chip.label}
							<svg viewBox="0 0 16 16" aria-hidden="true">
								<path
									d="M4 4l8 8M12 4l-8 8"
									stroke="currentColor"
									stroke-width="1.6"
									stroke-linecap="round"
								/>
							</svg>
							<span class="sr-only">Remove filter</span>
						</button>
					{/each}
					<button type="button" class="btn-txt" onclick={clearAllFilters}>Clear all</button>
				{/if}
			</div>

			<div class="rows-h" aria-hidden="true">
				<span></span>
				<span>#</span>
				<span>Problem</span>
				<span>Topic</span>
				<span>Difficulty</span>
				<span></span>
			</div>

			{#if pagedProblems.length > 0}
				<ol class="rows">
					{#each pagedProblems as problem (problem.slug)}
						{@const st = getProblemsetStatus(problem.slug, solved.slugs, attempted.slugs)}
						{@const num = indexMap.get(problem.slug)}
						{@const dCode = toDifficultyCode(problem.difficulty) ?? 'b'}
						{@const isPastPotd = pastPotdSlugs.has(problem.slug)}
						<li>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- already resolved above -->
							<a class="row" href={rowHref(problem.slug)} onclick={gateBehindSignIn}>
								<span
									class="st"
									class:st-solved={st === 'solved'}
									class:st-attempted={st === 'attempted'}
									title={st.charAt(0).toUpperCase() + st.slice(1)}
								>
									<span class="sr-only">{st.charAt(0).toUpperCase() + st.slice(1)}. </span>
								</span>
								<i class="no">{num ? String(num).padStart(3, '0') : '—'}</i>
								<span class="tt">
									<span>{problem.title}</span>
									{#if problem.caseCompany}
										<em class="co">{problem.caseCompany}</em>
									{/if}
									{#if isPastPotd}
										<em class="co potd">Past POTD</em>
									{/if}
								</span>
								<span class="tp"><span>{topicLabel(problem.topic)}</span></span>
								<span class="lv lv-{dCode}">{problem.difficulty}</span>
								<span class="go">
									<!-- eslint-disable-next-line svelte/no-at-html-tags -- static icon -->
									{@html ARROW_SVG}
								</span>
							</a>
						</li>
					{/each}
				</ol>
			{:else}
				<div class="empty">
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- static SVG from our own library -->
					{@html emptyIllSvg}
					<p>
						Nothing matches.
						<button type="button" class="btn-txt" onclick={clearAllFilters}>Clear filters</button>
					</p>
				</div>
			{/if}

			{#if totalPages > 1}
				<nav class="pager" aria-label="Pages">
					<button
						type="button"
						class="ib"
						disabled={safePage <= 1}
						aria-label="Previous page"
						onclick={() => goPage(-1)}
					>
						<svg viewBox="0 0 16 16" aria-hidden="true">
							<path
								d="M10 3L5 8l5 5"
								fill="none"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</button>
					<span>Page {safePage} of {totalPages}</span>
					<button
						type="button"
						class="ib"
						disabled={safePage >= totalPages}
						aria-label="Next page"
						onclick={() => goPage(1)}
					>
						<svg viewBox="0 0 16 16" aria-hidden="true">
							<path
								d="M6 3l5 5-5 5"
								fill="none"
								stroke="currentColor"
								stroke-width="1.6"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</button>
				</nav>
			{/if}

			<p class="disc">
				Company-tagged problems are original scenarios inspired by the kinds of challenges these
				companies can and have faced. They are not claimed to be actual interview questions asked by
				those companies.
			</p>
		</section>
	</div>
</main>

<DsaSummit />
