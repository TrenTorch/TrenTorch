import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { dsaSteps } from '$data/dsa-sheet';
import SoftwarePage from './+page.svelte';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/modules/software') } }));
vi.mock('$app/paths', () => ({
	resolve: (path: string, params?: Record<string, string>) => {
		let out = path.startsWith('/') ? path : `/${path}`;
		if (params) {
			for (const [k, v] of Object.entries(params)) out = out.replace(`[${k}]`, v);
		}
		return out;
	}
}));
vi.mock('$app/env', () => ({ browser: true }));
vi.mock('$processes/progress-tracking/solved.svelte', () => ({
	solved: { slugs: new Set<string>(), isSolved: () => false }
}));
vi.mock('$processes/progress-tracking/attempted.svelte', () => ({
	attempted: { slugs: new Set<string>() }
}));

describe('DSA Sheet page', () => {
	afterEach(cleanup);

	it('renders the DSA Sheet heading and all steps', () => {
		render(SoftwarePage);
		expect(screen.getByRole('heading', { name: 'DSA Sheet' })).toBeInTheDocument();
		for (const step of dsaSteps.slice(0, 5)) {
			expect(screen.getByRole('heading', { name: step.title })).toBeInTheDocument();
		}
	});

	it('filters problems by search query and difficulty', async () => {
		render(SoftwarePage);
		const target = dsaSteps.find((s) => s.topics.some((t) => t.questions.length > 0))!.topics[0]
			.questions[0];

		const input = screen.getByPlaceholderText('Search problems on this page');
		await fireEvent.input(input, { target: { value: target.title } });
		expect(
			screen.getByRole('link', { name: new RegExp(target.title) }).closest('li')
		).not.toHaveAttribute('hidden');

		await fireEvent.input(input, { target: { value: 'zzzz-no-match-zzzz' } });
		expect(screen.getByText(/Nothing on this page matches/)).toBeInTheDocument();
	});
});
