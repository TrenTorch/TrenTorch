import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import HeroNetwork from './HeroNetwork.svelte';

const status = (c: HTMLElement) => c.querySelector('.hn-pass')?.textContent?.replace(/\s+/g, ' ');

describe('HeroNetwork', () => {
	afterEach(cleanup);

	it('draws four layers of 14 neurons with three wires per neuron between layers', () => {
		const { container } = render(HeroNetwork);
		expect(container.querySelectorAll('.hn-n')).toHaveLength(4 * 14);
		expect(container.querySelectorAll('.hn-edges path')).toHaveLength(3 * 14 * 3);
	});

	it('lights exactly one lead neuron and traces what it feeds', () => {
		const { container } = render(HeroNetwork);
		expect(container.querySelectorAll('.hn-n.lead')).toHaveLength(1);
		expect(container.querySelectorAll('.hn-edges path.fwd').length).toBeGreaterThan(0);
	});

	it('moves the lead neuron when you point at another one', async () => {
		const { container } = render(HeroNetwork);
		const target = container.querySelectorAll('.hn-n')[3] as Element; // layer 0, neuron 4
		await fireEvent.pointerEnter(target);
		expect(target.classList.contains('lead')).toBe(true);
		expect(status(container)).toContain('neuron 4 → Embed');
	});

	it('steps layers and neurons with the arrow keys', async () => {
		const { container } = render(HeroNetwork);
		const svg = container.querySelector('svg.hn-svg') as SVGElement;
		await fireEvent.pointerEnter(container.querySelectorAll('.hn-n')[0]); // layer 0, neuron 1
		await fireEvent.keyDown(svg, { key: 'ArrowRight' });
		expect(status(container)).toContain('→ L1');
		await fireEvent.keyDown(svg, { key: 'ArrowDown' });
		expect(status(container)).toContain('neuron 2');
		await fireEvent.keyDown(svg, { key: 'ArrowLeft' });
		expect(status(container)).toContain('→ Embed');
	});

	it('keeps the lead neuron inside the grid at the edges', async () => {
		const { container } = render(HeroNetwork);
		const svg = container.querySelector('svg.hn-svg') as SVGElement;
		await fireEvent.pointerEnter(container.querySelectorAll('.hn-n')[0]);
		await fireEvent.keyDown(svg, { key: 'ArrowLeft' });
		await fireEvent.keyDown(svg, { key: 'ArrowUp' });
		expect(status(container)).toContain('neuron 1 → Embed');
	});
});
