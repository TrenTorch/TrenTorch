import { describe, expect, it } from 'vitest';
import { extraLib } from './curriculum-figures.js';

describe('rl-rocket figure', () => {
	const svg = extraLib['rl-rocket']();

	it('draws the landing on its own, without the reward or loop panels', () => {
		expect(svg).toContain('LANDING PAD');
		expect(svg).not.toContain('REWARD / EPISODE');
		expect(svg).not.toContain('THE LOOP');
	});

	it('sits directly on the page: no grid pattern behind it', () => {
		expect(svg).not.toContain('<pattern');
	});

	it('keeps all four episodes', () => {
		for (const ep of ['EPISODE 001', 'EPISODE 047', 'EPISODE 119', 'EPISODE 184']) {
			expect(svg).toContain(ep);
		}
	});
});
