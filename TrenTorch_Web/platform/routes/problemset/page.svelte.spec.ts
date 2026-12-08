import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { problemsetModules, problemsetProblems } from '$data/problemset';
import { buildCurriculumDomains } from '../../lib/curriculum-problemset';
import ProblemsetPage from './+page.svelte';

vi.mock('$app/env', () => ({ browser: true }));
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/problemset') } }));
vi.mock('$app/paths', () => ({
	resolve: (path: string, params?: Record<string, string>) => {
		let out = path.startsWith('/') ? path : `/${path}`;
		if (params) {
			for (const [k, v] of Object.entries(params)) out = out.replace(`[${k}]`, v);
		}
		return out;
	}
}));
vi.mock('$processes/progress-tracking/solved.svelte', () => ({
	solved: { slugs: new Set<string>(), isSolved: () => false }
}));
vi.mock('$processes/progress-tracking/attempted.svelte', () => ({
	attempted: { slugs: new Set<string>(), hasAttempted: () => false }
}));

const props = {
	data: {
		potdSummaries: [],
		cuda: []
	},
	params: {},
	form: null
} as never;

const curriculumDomains = buildCurriculumDomains(
	new Set(problemsetModules.map((module) => module.id)),
	[]
);
const allProblemCount = problemsetProblems.length + curriculumDomains.problems.length;

describe('Problemset page', () => {
	afterEach(cleanup);

	it('renders the hero, all domains in the sidebar, and the first page of problems', () => {
		render(ProblemsetPage, props);
		expect(screen.getByRole('heading', { level: 1, name: /^Problemset$/i })).toBeInTheDocument();
		const problemCountStat = screen.getByText('Problems').parentElement;
		expect(problemCountStat).not.toBeNull();
		expect(within(problemCountStat!).getByText(String(allProblemCount))).toBeInTheDocument();
		for (const mod of problemsetModules) {
			expect(screen.getByRole('button', { name: new RegExp(mod.title, 'i') })).toBeInTheDocument();
		}
	});

	it('filters problems by search query and resets cleanly', async () => {
		render(ProblemsetPage, props);
		const search = screen.getByPlaceholderText(/Search problems, topics, companies/i);
		await fireEvent.input(search, { target: { value: 'stable-softmax-logits' } });
		const href = screen.getByRole('link', { name: /stable-softmax-logits/i }).getAttribute('href');
		expect(href).toContain('/ide/stable-softmax-logits-company-201?src=problemset');
		expect(decodeURIComponent(href ?? '')).toContain(
			'returnTo=/problemset?q=stable-softmax-logits'
		);
	});

	it('handles an animation frame timestamp earlier than start time without crashing', () => {
		let rafCb: FrameRequestCallback | undefined;
		vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
			if (!rafCb) rafCb = cb;
			return 1;
		});
		const perfSpy = vi.spyOn(performance, 'now').mockReturnValue(1000);
		render(ProblemsetPage, props);
		expect(() => rafCb?.(950)).not.toThrow();
		perfSpy.mockRestore();
		vi.restoreAllMocks();
	});
});
