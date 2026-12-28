import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { IDE_THEMES } from './ide-themes';
const layoutCss = readFileSync(resolve(process.cwd(), 'platform/routes/layout.css'), 'utf8');
const polishCss = readFileSync(resolve(process.cwd(), 'platform/styles/tt/polish.css'), 'utf8');
const learnCss = readFileSync(resolve(process.cwd(), 'platform/styles/tt/learn.css'), 'utf8');

describe('IDE theme synchronization', () => {
	beforeEach(() => {
		localStorage.clear();
		document.documentElement.className = '';
		document.documentElement.removeAttribute('data-theme');
		document.documentElement.style.colorScheme = '';
	});

	afterEach(() => {
		vi.resetModules();
	});

	it.each(IDE_THEMES)('synchronizes the global mode when selecting $name', async (theme) => {
		const { ideTheme } = await import('./ide-theme.svelte');

		ideTheme.set(theme.id);

		const root = document.documentElement;
		const isDark = theme.mode === 'dark';

		expect(root.classList.contains('dark')).toBe(isDark);
		expect(root.dataset.theme).toBe(theme.mode);
		expect(root.style.colorScheme).toBe(theme.mode);
		expect(localStorage.getItem('theme')).toBe(theme.mode);
		expect(localStorage.getItem('trentorch-ide-theme')).toBe(theme.id);
	});

	it('restores the global mode from the saved IDE theme', async () => {
		localStorage.setItem('trentorch-ide-theme', 'paper');
		localStorage.setItem('theme', 'dark');

		const { ideTheme } = await import('./ide-theme.svelte');
		ideTheme.init();

		const root = document.documentElement;

		expect(ideTheme.current.id).toBe('paper');
		expect(root.classList.contains('dark')).toBe(false);
		expect(root.dataset.theme).toBe('light');
		expect(root.style.colorScheme).toBe('light');
		expect(localStorage.getItem('theme')).toBe('light');
	});

	it.each([
		['layout.css', layoutCss],
		['polish.css', polishCss],
		['learn.css', learnCss]
	])('does not override selected text foreground in %s', (_name, css) => {
		const selectionRules = [...css.matchAll(/^\s*::selection\s*\{([^}]*)\}/gm)];

		expect(selectionRules.length).toBeGreaterThan(0);
		for (const rule of selectionRules) {
			expect(rule[1]).not.toMatch(/\bcolor\s*:/i);
		}
	});
});
