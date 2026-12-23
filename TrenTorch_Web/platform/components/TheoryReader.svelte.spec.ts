import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TheoryReader from './TheoryReader.svelte';
import type { TheoryPage } from '$processes/dsa-theory/read-theory';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/modules/gpu/theory/a') } }));
vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));

function chapter(title: string, body: string): TheoryPage {
	return {
		step: title.toLowerCase(),
		title,
		html: `<h2 id="h">${title}</h2>${body}`,
		toc: [{ id: 'h', title, sections: [] }],
		sources: []
	} as unknown as TheoryPage;
}

const baseProps = { backHref: '/modules/gpu', backLabel: 'GPU Programming' };

describe('TheoryReader figures', () => {
	afterEach(cleanup);

	it('sets figures up again when the chapter changes without a page reload', async () => {
		const seen: string[] = [];
		const enhance = vi.fn((root: HTMLElement) => {
			seen.push(root.querySelector('[data-viz]')?.getAttribute('data-viz') ?? 'none');
		});
		const first = chapter('First', '<div class="cuda-viz" data-viz="VIZ-ONE"></div>');
		const second = chapter('Second', '<div class="cuda-viz" data-viz="VIZ-TWO"></div>');

		const { rerender } = render(TheoryReader, { ...baseProps, theory: first, enhance });
		await vi.waitFor(() => expect(seen).toEqual(['VIZ-ONE']));

		await rerender({ ...baseProps, theory: second, enhance });
		await vi.waitFor(() => expect(seen).toEqual(['VIZ-ONE', 'VIZ-TWO']));
	});

	it('cleans up the previous chapter figures before setting up the next', async () => {
		const cleanups: string[] = [];
		const enhance = (root: HTMLElement) => {
			const id = root.querySelector('[data-viz]')?.getAttribute('data-viz') ?? 'none';
			return () => cleanups.push(id);
		};
		const first = chapter('First', '<div class="cuda-viz" data-viz="VIZ-ONE"></div>');
		const second = chapter('Second', '<div class="cuda-viz" data-viz="VIZ-TWO"></div>');

		const { rerender } = render(TheoryReader, { ...baseProps, theory: first, enhance });
		await rerender({ ...baseProps, theory: second, enhance });
		await vi.waitFor(() => expect(cleanups).toContain('VIZ-ONE'));
	});
});

describe('TheoryReader sources', () => {
	afterEach(cleanup);

	it('lists each source as a link that opens in a new tab', () => {
		const theory = {
			...chapter('Sourced', '<p>body</p>'),
			sources: [
				{
					title: 'Attention Is All You Need',
					url: 'https://arxiv.org/abs/1706.03762',
					note: 'Section 3.2.'
				},
				{
					title: 'CUDA C++ Programming Guide',
					url: 'https://docs.nvidia.com/cuda/cuda-c-programming-guide/'
				}
			]
		};
		const { getByRole, getAllByRole } = render(TheoryReader, { ...baseProps, theory });
		expect(getByRole('heading', { name: 'Sources' })).toBeTruthy();
		const link = getByRole('link', { name: 'Attention Is All You Need' });
		expect(link.getAttribute('href')).toBe('https://arxiv.org/abs/1706.03762');
		expect(link.getAttribute('target')).toBe('_blank');
		expect(link.getAttribute('rel')).toContain('noopener');
		expect(getAllByRole('listitem').length).toBeGreaterThanOrEqual(2);
	});

	it('shows no Sources heading when a page has none', () => {
		const { queryByRole } = render(TheoryReader, {
			...baseProps,
			theory: chapter('Plain', '<p>x</p>')
		});
		expect(queryByRole('heading', { name: 'Sources' })).toBeNull();
	});
});

describe('TheoryReader practice list and pager', () => {
	afterEach(cleanup);

	const practice = (id: string, text: string) =>
		`<p><em>Practice:</em> <a href="/ide/${id}">${text}</a></p>`;

	it('ends the chapter with each linked question once, in order', () => {
		const body =
			practice('q-one', 'First') + practice('q-two', 'Second') + practice('q-one', 'First again');
		const { getByRole } = render(TheoryReader, { ...baseProps, theory: chapter('Linked', body) });
		const heading = getByRole('heading', { name: /Now practise · 2 problems/ });
		const links = [...(heading.closest('section')?.querySelectorAll('a') ?? [])];
		expect(links.map((a) => a.getAttribute('href'))).toEqual(['/ide/q-one', '/ide/q-two']);
		expect(links.map((a) => a.textContent?.replace('→', '').trim())).toEqual(['First', 'Second']);
	});

	it('adds no list when the chapter links no questions', () => {
		const { queryByRole } = render(TheoryReader, {
			...baseProps,
			theory: chapter('Plain', '<p>x</p>')
		});
		expect(queryByRole('heading', { name: /Now practise/ })).toBeNull();
	});

	it('adds no second list when the chapter has its own Practice section', () => {
		const body = '<h2 id="practice">Practice</h2>' + practice('q-one', 'First');
		const { queryByRole } = render(TheoryReader, { ...baseProps, theory: chapter('Own', body) });
		expect(queryByRole('heading', { name: /Now practise/ })).toBeNull();
	});

	it('labels the previous and next chapter links', () => {
		const { getByRole } = render(TheoryReader, {
			...baseProps,
			theory: chapter('Middle', '<p>x</p>'),
			prevLink: { code: 'A1', title: 'Before', href: '/a' },
			nextLink: { code: 'A3', title: 'After', href: '/c' }
		});
		const nav = getByRole('navigation', { name: 'Chapters' });
		expect(nav.className).toContain('th-pager');
		expect(nav.textContent).toContain('Previous · A1');
		expect(nav.textContent).toContain('Next · A3');
	});
});
