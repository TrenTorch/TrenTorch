import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QuestionContent, SubmissionResult } from '$data/curriculum/types';
import { unifiedExecutor } from '$processes/code-execution/unified-executor';
import IdePage from './+page.svelte';

const mockPage = vi.hoisted(() => ({ url: new URL('http://localhost/ide/first') }));

vi.mock('$app/env', () => ({ browser: true }));
vi.mock('$app/state', () => ({ page: mockPage }));
vi.mock('$app/paths', () => ({
	resolve: (path: string, params: Record<string, string> = {}) =>
		Object.entries(params).reduce((out, [key, value]) => out.replace(`[${key}]`, value), path)
}));

const PROBLEMSET_URL = '/problemset?q=sql&page=2';

function pageProps(id: string, nextId: string | null) {
	const content: QuestionContent = {
		id,
		metadata: { name: id, title: id, tags: [], difficulty: 'Beginner' },
		descriptionMarkdown: 'Solve it.',
		theoryMarkdown: '',
		starterCode: 'def solve():\n    pass\n',
		solutionCode: '',
		explanationMarkdown: '',
		testHarnessCode: ''
	};
	return {
		data: {
			content,
			id,
			prevId: null,
			nextId,
			seo: { title: id, description: '', path: `/ide/${id}`, indexable: false, jsonLd: [] },
			companies: undefined,
			trackQuestions: { partId: 'part-data-science', track: 'SQL', questions: [{ id, title: id }] },
			problemsetList: null,
			potdList: null
		},
		params: { id },
		form: null
	} as never;
}

describe('IDE page', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.spyOn(unifiedExecutor, 'runTests').mockImplementation(async (_code, _tests, contentId) => {
			const result: SubmissionResult = {
				contentId,
				totalTests: 1,
				passedTests: 1,
				failedTests: 0,
				allPassed: true,
				totalDurationMs: 1,
				results: [{ name: 'test_01', passed: true, durationMs: 1 }],
				rawOutput: ''
			};
			unifiedExecutor.testResults.set(result);
			return result;
		});
	});

	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
		unifiedExecutor.testResults.set(null);
	});

	it('keeps the Problemset filters and page when advancing after a pass', async () => {
		mockPage.url = new URL(
			`http://localhost/ide/first?src=problemset&returnTo=${encodeURIComponent(PROBLEMSET_URL)}`
		);
		render(IdePage, pageProps('first', 'second'));
		await fireEvent.click(screen.getByRole('button', { name: /submit/i }));

		// The header arrow has the same accessible name; the results button is the one with this class.
		const links = await screen.findAllByRole('link', { name: /Next question/i });
		const resultsLink = links.find((link) => link.classList.contains('next-link'));
		const href = resultsLink?.getAttribute('href') ?? '';
		const nextUrl = new URL(href, 'http://localhost');
		expect(nextUrl.pathname).toBe('/ide/second');
		expect(nextUrl.searchParams.get('src')).toBe('problemset');
		expect(nextUrl.searchParams.get('returnTo')).toBe(PROBLEMSET_URL);

		// Follow the link: Back on the next question must return to the filtered list.
		cleanup();
		mockPage.url = nextUrl;
		render(IdePage, pageProps('second', null));
		expect(screen.getByRole('link', { name: 'Back to Problemset' })).toHaveAttribute(
			'href',
			PROBLEMSET_URL
		);
	});
});
