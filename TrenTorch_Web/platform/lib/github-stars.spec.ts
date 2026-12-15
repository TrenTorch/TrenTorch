import { describe, expect, it } from 'vitest';
import { formatStars } from './github-stars.svelte';

describe('formatStars', () => {
	it('shows the exact count, not a rounded one', () => {
		expect(formatStars(993)).toBe('993');
		expect(formatStars(5)).toBe('5');
		expect(formatStars(999)).toBe('999');
	});
	it('puts a comma after the thousands', () => {
		expect(formatStars(1000)).toBe('1,000');
		expect(formatStars(1204)).toBe('1,204');
		expect(formatStars(12345)).toBe('12,345');
	});
});
