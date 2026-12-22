import { describe, expect, it } from 'vitest';
import { pickActiveHeading } from './active-heading';

// The real page: a followed link puts a section 156px from the top (84px scroll-padding + 72px scroll-margin).
const LINE = 156;
const MID_PAGE = { atEnd: false, viewportHeight: 800 };
const PAGE_END = { atEnd: true, viewportHeight: 800 };

describe('pickActiveHeading', () => {
	it('is null before any heading has reached the line', () => {
		expect(
			pickActiveHeading(
				[
					{ id: 'ch-1', top: 600 },
					{ id: 'ch-2', top: 5000 }
				],
				LINE,
				MID_PAGE
			)
		).toBeNull();
	});

	it('picks the section a link just scrolled to, not the one above it', () => {
		// ch-3 ends at the same spot ch-4 begins, so both touch the top of the screen; ch-4 is the one linked.
		expect(
			pickActiveHeading(
				[
					{ id: 'ch-1', top: -9000 },
					{ id: 'ch-2', top: -4000 },
					{ id: 'ch-3', top: -1500 },
					{ id: 'ch-4', top: 156 },
					{ id: 'ch-5', top: 619 }
				],
				LINE,
				MID_PAGE
			)
		).toBe('ch-4');
	});

	it('keeps the current section until the next one reaches the line', () => {
		const headings = [
			{ id: 'ch-1', top: -2000 },
			{ id: 'ch-2', top: 300 }
		];
		expect(pickActiveHeading(headings, LINE, MID_PAGE)).toBe('ch-1');
		expect(pickActiveHeading([headings[0], { id: 'ch-2', top: 160 }], LINE, MID_PAGE)).toBe('ch-2');
	});

	it('does not pick a short last section in the middle of the page', () => {
		expect(
			pickActiveHeading(
				[
					{ id: 'ch-4', top: -200 },
					{ id: 'ch-5', top: 400 }
				],
				LINE,
				MID_PAGE
			)
		).toBe('ch-4');
	});

	it('picks a short last section once it is in the top half at the bottom of the page', () => {
		// The page cannot scroll any further, so ch-5 stops at 181px and never reaches the line.
		const headings = [
			{ id: 'ch-4', top: -300 },
			{ id: 'ch-5', top: 181 }
		];
		expect(pickActiveHeading(headings, LINE, MID_PAGE)).toBe('ch-4');
		expect(pickActiveHeading(headings, LINE, PAGE_END)).toBe('ch-5');
	});

	it('ignores a last section in the lower half even at the bottom of the page', () => {
		expect(
			pickActiveHeading(
				[
					{ id: 'ch-4', top: -300 },
					{ id: 'ch-5', top: 650 }
				],
				LINE,
				PAGE_END
			)
		).toBe('ch-4');
	});

	it('returns null for no headings', () => {
		expect(pickActiveHeading([], LINE, MID_PAGE)).toBeNull();
	});
});
