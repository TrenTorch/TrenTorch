import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, it, expect } from 'vitest';
import type { SubmissionResult } from '$data/curriculum/types';
import TestResultsView from './TestResultsView.svelte';

const passedResult: SubmissionResult = {
	contentId: 'test-question',
	totalTests: 2,
	passedTests: 2,
	failedTests: 0,
	allPassed: true,
	totalDurationMs: 12,
	results: [{ name: 'test_01_case', passed: true, durationMs: 4 }],
	rawOutput: ''
};

describe('TestResultsView', () => {
	afterEach(cleanup);

	it('shows the Next question CTA after a full pass', () => {
		render(TestResultsView, {
			results: passedResult,
			ratingFeedback: null,
			nextHref: '/ide/next-question'
		});
		expect(screen.getByRole('link', { name: /Next question/i })).toHaveAttribute(
			'href',
			'/ide/next-question'
		);
	});

	it('hides the Next question CTA for a sample run', () => {
		render(TestResultsView, {
			results: { ...passedResult, isSample: true },
			ratingFeedback: null,
			nextHref: '/ide/next-question'
		});
		expect(screen.queryByRole('link', { name: /Next question/i })).toBeNull();
	});
});
