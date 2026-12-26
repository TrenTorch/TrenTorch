import { describe, expect, it } from 'vitest';
import { lib } from './index';

// Theory and track pages show still plates only: no SMIL animation, no CSS keyframes in a plate.
const MOTION = /<(animate|animateMotion|animateTransform|set)\b|repeatCount|@keyframes/;

describe('illustration plates', () => {
	it('has plates to check', () => {
		expect(Object.keys(lib).length).toBeGreaterThan(30);
	});

	it.each(Object.entries(lib))('%s has no motion', (_name, plate) => {
		expect(plate({})).not.toMatch(MOTION);
	});
});
