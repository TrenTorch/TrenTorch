import { cleanup, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import Navbar from './Navbar.svelte';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/modules/aisys') } }));
vi.mock('$app/paths', () => ({
	resolve: (path: string) => (path.startsWith('/') ? path : `/${path}`)
}));

describe('Navbar', () => {
	beforeEach(() => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
		render(Navbar);
	});
	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	const primary = () => screen.getByRole('navigation', { name: 'Primary' });

	it('lists Curriculum, Problemset and Research in the primary nav', () => {
		const links = [...primary().querySelectorAll('a')].map((a) => [a.textContent, a.href]);
		expect(links).toEqual([
			['Curriculum', 'http://localhost:3000/modules'],
			['Problemset', 'http://localhost:3000/problemset'],
			['Research', 'http://localhost:3000/papers']
		]);
	});

	it('marks the section of the current page with aria-current', () => {
		expect(within(primary()).getByRole('link', { name: 'Curriculum' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		expect(within(primary()).getByRole('link', { name: 'Problemset' })).not.toHaveAttribute(
			'aria-current'
		);
	});

	it('shows breadcrumbs on inner pages', () => {
		const crumbs = screen.getByLabelText('Breadcrumb');
		expect(within(crumbs).getByRole('link', { name: 'TrenTorch' })).toHaveAttribute('href', '/');
		expect(within(crumbs).getByRole('link', { name: 'Curriculum' })).toHaveAttribute(
			'href',
			'/modules'
		);
		expect(within(crumbs).getByText('AI Systems')).toBeInTheDocument();
	});

	it('has a theme toggle and a GitHub stars link', () => {
		expect(screen.getByRole('button', { name: /Switch to dark mode/ })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /TrenTorch on GitHub/ })).toHaveAttribute(
			'href',
			'https://github.com/TrenTorch/TrenTorch'
		);
	});
});
