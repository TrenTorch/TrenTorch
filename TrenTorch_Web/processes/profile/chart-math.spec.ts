import { describe, expect, it } from 'vitest';
import { dayFraction, heatLevel, monthTicks, ratingAxis, stepPath } from './chart-math';

describe('ratingAxis', () => {
	it('rounds out to whole hundreds', () => {
		expect(ratingAxis([609, 780])).toEqual({ min: 600, max: 800, ticks: [600, 700, 800] });
	});
	it('keeps at least two bands when the rating never moved', () => {
		const axis = ratingAxis([609, 609]);
		expect(axis.min).toBe(600);
		expect(axis.max).toBe(800);
	});
	it('handles no data', () => {
		expect(ratingAxis([]).ticks).toEqual([0, 100]);
	});
	it('puts the exact hundreds on the grid', () => {
		expect(ratingAxis([700, 900]).ticks).toEqual([700, 800, 900]);
	});
});

describe('dayFraction', () => {
	it('maps first to 0 and last to 1', () => {
		expect(dayFraction('2026-01-01', '2026-01-01', '2026-01-11')).toBe(0);
		expect(dayFraction('2026-01-11', '2026-01-01', '2026-01-11')).toBe(1);
		expect(dayFraction('2026-01-06', '2026-01-01', '2026-01-11')).toBe(0.5);
	});
	it('puts a single day in the middle', () => {
		expect(dayFraction('2026-03-03', '2026-03-03', '2026-03-03')).toBe(0.5);
	});
});

describe('monthTicks', () => {
	it('labels the first of each month inside the range', () => {
		const t = monthTicks('2026-01-10', '2026-06-20');
		expect(t.map((x) => x.label)).toEqual(['Feb', 'Mar', 'Apr', 'May', 'Jun']);
		expect(t.every((x) => x.fraction > 0 && x.fraction < 1)).toBe(true);
	});
	it('thins labels so they never crowd', () => {
		const t = monthTicks('2025-01-01', '2026-12-31', 6);
		expect(t.length).toBeLessThanOrEqual(6);
	});
	it('gives nothing for a range inside one month', () => {
		expect(monthTicks('2026-03-02', '2026-03-20')).toEqual([]);
	});
});

describe('stepPath', () => {
	it('holds, then jumps', () => {
		expect(
			stepPath([
				{ x: 0, y: 10 },
				{ x: 5, y: 4 },
				{ x: 9, y: 2 }
			])
		).toBe('M0 10H5V4H9V2');
	});
	it('is empty without points', () => {
		expect(stepPath([])).toBe('');
	});
});

describe('heatLevel', () => {
	it('buckets solve counts', () => {
		expect([0, 1, 2, 3, 4, 5, 6, 40].map(heatLevel)).toEqual([0, 1, 2, 2, 3, 3, 4, 4]);
	});
});
