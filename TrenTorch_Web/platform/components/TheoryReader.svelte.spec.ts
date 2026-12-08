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
		toc: [{ id: 'h', title, sections: [] }]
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
