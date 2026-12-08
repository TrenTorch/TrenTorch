import { describe, expect, it } from 'vitest';
import { currentStreak } from './streak';

// Noon local time keeps these cases the same in every timezone.
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();
const now = new Date(2026, 11, 8, 20);

describe('currentStreak', () => {
	it('is 0 with no solves', () => {
		expect(currentStreak([], now)).toBe(0);
	});

	it('counts consecutive days ending today', () => {
		expect(currentStreak([at(2026, 12, 8), at(2026, 12, 7), at(2026, 12, 6)], now)).toBe(3);
	});

	it('counts several solves on one day once', () => {
		expect(currentStreak([at(2026, 12, 8), at(2026, 12, 8), at(2026, 12, 7)], now)).toBe(2);
	});

	it('keeps the streak alive when today has no solve yet', () => {
		expect(currentStreak([at(2026, 12, 7), at(2026, 12, 6)], now)).toBe(2);
	});

	it('resets after a full empty day', () => {
		expect(currentStreak([at(2026, 12, 6), at(2026, 12, 5)], now)).toBe(0);
	});

	it('stops at the first gap', () => {
		expect(currentStreak([at(2026, 12, 8), at(2026, 12, 7), at(2026, 12, 5)], now)).toBe(2);
	});

	it('crosses a month boundary', () => {
		expect(
			currentStreak([at(2026, 12, 1), at(2026, 11, 30), at(2026, 11, 29)], new Date(2026, 11, 1, 9))
		).toBe(3);
	});
});
