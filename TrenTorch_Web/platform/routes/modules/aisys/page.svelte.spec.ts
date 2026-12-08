import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { aiSystemsParts } from '$data/domains';
import AiSystemsPage from './+page.svelte';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/modules/aisys') } }));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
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

describe('AI Systems page', () => {
	afterEach(cleanup);

	it('lists all 11 AI Systems subjects and excludes Research Papers and Inference', () => {
		render(AiSystemsPage);
		expect(aiSystemsParts).toHaveLength(11);
		for (const part of aiSystemsParts) {
			expect(screen.getAllByText(part.title).length).toBeGreaterThan(0);
		}
		expect(screen.queryByText(/Research Papers/i, { selector: 'b' })).toBeNull();
		expect(screen.queryByText(/^Inference$/i, { selector: 'b' })).toBeNull();
	});

	it('filters subjects by tier', async () => {
		render(AiSystemsPage);
		const systemsBtn = screen.getByRole('button', { name: 'Systems' });
		await fireEvent.click(systemsBtn);
		expect(systemsBtn).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByText('Distributed Systems', { selector: 'b' })).toBeInTheDocument();
		expect(screen.queryByText('Python for Engineers', { selector: 'b' })).toBeNull();
	});
});
