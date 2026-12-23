import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, it, expect, vi } from 'vitest';
import InferencePage from './+page.svelte';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/modules/inference') } }));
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

const props = {
	data: {
		chapters: [
			{
				step: 'from-text-to-tokens',
				id: 'A1',
				title: 'From Text to Tokens: Encode & Decode',
				part: 'A',
				estMinutes: 15,
				problems: []
			},
			{
				step: 'attention-mechanisms',
				id: 'B2',
				title: 'Attention Mechanisms',
				part: 'B',
				estMinutes: 20,
				problems: ['inf-attn-scaled-dot-product']
			},
			{
				step: 'advanced-attention-and-paged-kv',
				id: 'C1',
				title: 'MLA, PagedAttention & Speculative Decoding',
				part: 'C',
				estMinutes: 30,
				problems: ['inf-kv-paged-attention']
			}
		]
	},
	params: {},
	form: null
} as never;

describe('Inference curriculum page', () => {
	afterEach(cleanup);

	it('renders standalone Inference Foundations, Core Inference Mechanics, and Advanced Serving sections', () => {
		render(InferencePage, props);
		expect(screen.getByRole('heading', { name: 'Inference', level: 1 })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Inference Foundations' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Core Inference Mechanics' })).toBeInTheDocument();
		expect(
			screen.getByRole('heading', { name: 'Advanced Serving & Optimization' })
		).toBeInTheDocument();
		// Every chapter lists a Read row first, linking to its theory page, so theory is not hidden behind a label.
		const readLinks = screen.getAllByRole('link', { name: /Read the theory/ });
		expect(readLinks).toHaveLength(3);
		expect(readLinks[0]).toHaveAttribute('href', '/modules/inference/theory/from-text-to-tokens');
		expect(screen.getByRole('link', { name: /Start with From Text to Tokens/ })).toHaveAttribute(
			'href',
			'/modules/inference/theory/from-text-to-tokens'
		);
		expect(screen.getByRole('link', { name: /Scaled Dot-Product Attention/ })).toHaveAttribute(
			'href',
			'/ide/inf-attn-scaled-dot-product?returnTo=%2Fmodules%2Finference%23ch-2-1'
		);
		expect(screen.getByRole('link', { name: /PagedAttention/ })).toHaveAttribute(
			'href',
			'/ide/inf-kv-paged-attention?returnTo=%2Fmodules%2Finference%23ch-3-1'
		);
	});
});
