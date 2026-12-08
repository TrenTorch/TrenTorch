import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import ModulesPage from './+page.svelte';

const auth = vi.hoisted(() => ({ session: { isLoading: false, user: null as object | null } }));

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/modules') } }));
vi.mock('$app/paths', () => ({
	resolve: (path: string, params?: Record<string, string>) => {
		let out = path.startsWith('/') ? path : `/${path}`;
		if (params) {
			for (const [k, v] of Object.entries(params)) out = out.replace(`[${k}]`, v);
		}
		return out;
	}
}));
vi.mock('$processes/auth/session.svelte', () => auth);

const props = {
	data: {
		cudaIds: ['cuda-a', 'cuda-b'],
		cudaChapters: 3,
		paperTracks: 10,
		paperCount: 120,
		paperExerciseIds: ['paper-a']
	},
	params: {},
	form: null
};

describe('Curriculum hub', () => {
	beforeEach(() => {
		auth.session.user = null;
	});
	afterEach(cleanup);

	it('lists the five live tracks as links into their pages', () => {
		render(ModulesPage, props);
		expect(screen.getByRole('link', { name: /AI Systems/ })).toHaveAttribute(
			'href',
			'/modules/aisys'
		);
		expect(screen.getByRole('link', { name: /Inference/ })).toHaveAttribute(
			'href',
			'/modules/inference'
		);
		expect(screen.getByRole('link', { name: /GPU Programming/ })).toHaveAttribute(
			'href',
			'/modules/gpu'
		);
		expect(screen.getByRole('link', { name: /DSA Sheet/ })).toHaveAttribute(
			'href',
			'/modules/software'
		);
		expect(screen.getByRole('link', { name: /Research Papers/ })).toHaveAttribute(
			'href',
			'/papers'
		);
	});

	it('shows the planned tracks as Being written, without links', () => {
		render(ModulesPage, props);
		expect(screen.getByText('Robotics', { selector: 'b' })).toBeInTheDocument();
		expect(screen.queryByRole('link', { name: /Robotics|System Design/ })).toBeNull();
		expect(screen.getAllByText('Being written')).toHaveLength(2);
	});

	it('renders one-click jump links for AI Systems subjects', () => {
		render(ModulesPage, props);
		const nav = screen.getByRole('navigation', { name: 'Jump to an AI Systems subject' });
		expect(nav.querySelectorAll('a').length).toBe(11);
	});
});
