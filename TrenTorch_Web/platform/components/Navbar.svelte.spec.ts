import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { signInPrompt } from '$processes/auth/sign-in-prompt.svelte';
import {
	clearAfterSignInDestination,
	takeAfterSignInDestination
} from '$processes/auth/after-sign-in-destination';
import Navbar from './Navbar.svelte';

const mockSession = vi.hoisted(() => ({ isLoading: false, user: null as object | null }));
vi.mock('$processes/auth/session.svelte', () => ({ session: mockSession }));
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/modules/aisys') } }));
vi.mock('$app/paths', () => ({
	resolve: (path: string, params?: Record<string, string>) => {
		const filled = Object.entries(params ?? {}).reduce(
			(acc, [key, value]) => acc.replace(`[${key}]`, value),
			path
		);
		return filled.startsWith('/') ? filled : `/${filled}`;
	}
}));

describe('Navbar', () => {
	beforeEach(() => {
		mockSession.isLoading = false;
		mockSession.user = null;
		signInPrompt.close();
		clearAfterSignInDestination();
		document.documentElement.classList.remove('dark');
		delete document.documentElement.dataset.theme;
		document.documentElement.style.colorScheme = '';
		localStorage.clear();
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
		render(Navbar);
	});
	afterEach(() => {
		cleanup();
		signInPrompt.close();
		clearAfterSignInDestination();
		document.documentElement.classList.remove('dark');
		delete document.documentElement.dataset.theme;
		document.documentElement.style.colorScheme = '';
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	const primary = () => screen.getByRole('navigation', { name: 'Primary' });

	it('lists Curriculum, Problemset and Research in the primary nav', () => {
		const links = [...primary().querySelectorAll('a')].map((a) => [a.textContent?.trim(), a.href]);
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
		expect(within(crumbs).getByText('ML')).toBeInTheDocument();
	});

	it('has a theme toggle and a GitHub stars link', () => {
		expect(screen.getByRole('button', { name: /Switch to dark mode/ })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /TrenTorch on GitHub/ })).toHaveAttribute(
			'href',
			'https://github.com/TrenTorch/TrenTorch'
		);
	});

	it('switches cleanly between light and dark mode on repeated clicks', async () => {
		const btn = screen.getByRole('button', { name: /Switch to dark mode/ });
		await fireEvent.click(btn);
		expect(document.documentElement.classList.contains('dark')).toBe(true);
		expect(document.documentElement.dataset.theme).toBe('dark');
		expect(localStorage.getItem('theme')).toBe('dark');
		expect(btn).toHaveAttribute('aria-pressed', 'true');
		expect(btn).toHaveAttribute('aria-label', 'Switch to light mode');

		await fireEvent.click(btn);
		expect(document.documentElement.classList.contains('dark')).toBe(false);
		expect(document.documentElement.dataset.theme).toBe('light');
		expect(localStorage.getItem('theme')).toBe('light');
		expect(btn).toHaveAttribute('aria-pressed', 'false');
		expect(btn).toHaveAttribute('aria-label', 'Switch to dark mode');
	});

	it('recovers to light mode when mounted with only data-theme="dark" set', async () => {
		cleanup();
		document.documentElement.classList.remove('dark');
		document.documentElement.dataset.theme = 'dark';
		render(Navbar);

		const btn = screen.getByRole('button', { name: /Switch to light mode/ });
		expect(btn).toHaveAttribute('aria-pressed', 'true');
		expect(document.documentElement.classList.contains('dark')).toBe(true);

		await fireEvent.click(btn);
		expect(document.documentElement.classList.contains('dark')).toBe(false);
		expect(document.documentElement.dataset.theme).toBe('light');
		expect(localStorage.getItem('theme')).toBe('light');
	});

	it('gates Problemset and Research behind sign-in when signed out, keeping Curriculum open', async () => {
		await fireEvent.click(within(primary()).getByRole('link', { name: 'Curriculum' }));
		expect(signInPrompt.isOpen).toBe(false);

		await fireEvent.click(within(primary()).getByRole('link', { name: 'Problemset' }));
		expect(signInPrompt.isOpen).toBe(true);
		expect(signInPrompt.reason).toBe('browse');
		expect(takeAfterSignInDestination()).toBe('/problemset');

		signInPrompt.close();
		await fireEvent.click(within(primary()).getByRole('link', { name: 'Research' }));
		expect(signInPrompt.isOpen).toBe(true);
		expect(signInPrompt.reason).toBe('browse');
		expect(takeAfterSignInDestination()).toBe('/papers');
	});
});
