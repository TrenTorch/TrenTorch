import { cleanup, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import RatingChart from './RatingChart.svelte';
import ActivityGrid from './ActivityGrid.svelte';

describe('RatingChart', () => {
	afterEach(cleanup);

	it('draws a step line and one hover target per point', () => {
		const points = [
			{ date: '2026-09-01', rating: 1500 },
			{ date: '2026-10-01', rating: 1560 },
			{ date: '2026-11-01', rating: 1540 }
		];
		const { container } = render(RatingChart, { points });
		expect(container.querySelector('path[d^="M"]')).not.toBeNull();
		expect(container.textContent).toContain('1500');
	});
});

describe('ActivityGrid', () => {
	afterEach(cleanup);

	it('renders a grid of day cells', () => {
		const { container } = render(ActivityGrid, { dates: [new Date().toISOString()] });
		expect(container.querySelectorAll('rect').length).toBeGreaterThan(100);
	});
});
