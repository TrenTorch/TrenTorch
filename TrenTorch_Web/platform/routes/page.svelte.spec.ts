import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { aiSystemsParts } from '$data/domains';
import HomePage from './+page.svelte';

vi.mock('$app/env', () => ({ browser: true }));
vi.mock('$app/paths', () => ({
	resolve: (path: string, params?: Record<string, string>) => {
		let out = path.startsWith('/') ? path : `/${path}`;
		if (params) {
			for (const [k, v] of Object.entries(params)) out = out.replace(`[${k}]`, v);
		}
		return out;
	}
}));
vi.mock('$processes/potd/get-todays-potd', () => ({ getTodaysPotd: () => undefined }));
vi.mock('$processes/potd/potd-countdown.svelte', () => ({
	createPotdCountdown: () => ({
		get time() {
			return '12:34:56';
		},
		get day() {
			return '2026-12-08';
		},
		start: () => () => {}
	})
}));

const props = {
	data: {
		dsaTotal: 250,
		problemsetTotal: 250,
		curriculumParts: aiSystemsParts.map((part) => ({
			id: part.id,
			title: part.title,
			tracks: (part.sections ?? part.tracks).map((t) => t.name)
		})),
		cuda: { problems: 45, stages: 7, chapters: 28 },
		latestPaper: { title: 'Attention Is All You Need', year: 2017 },
		buildDay: '2026-12-08',
		potdPreviews: [],
		potdSummaries: []
	},
	params: {},
	form: null
};

describe('Landing page', () => {
	afterEach(cleanup);

	it('renders the hero, all 11 AI Systems modules, and dynamic CUDA counts', () => {
		render(HomePage, props);
		expect(
			screen.getByRole('heading', { level: 1, name: /Learn machine learning by building it/i })
		).toBeInTheDocument();
		for (const part of aiSystemsParts) {
			expect(screen.getByRole('heading', { level: 3, name: part.title })).toBeInTheDocument();
		}
		expect(screen.getAllByText('45').length).toBeGreaterThanOrEqual(1);
		expect(screen.getByText('28')).toBeInTheDocument();
		expect(screen.getByText(/Designed by/i)).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Shashank Tripathi' })).toHaveAttribute(
			'href',
			'https://x.com/rockyt07'
		);
		expect(screen.getByRole('link', { name: 'Shivtej Gaikwad' })).toHaveAttribute(
			'href',
			'https://x.com/ShivtejG236'
		);
		expect(screen.getByRole('link', { name: 'Aadityansha Verma' })).toHaveAttribute(
			'href',
			'https://x.com/aadityansha_06'
		);
		expect(screen.getByRole('link', { name: 'Maanas Tyagi' })).toHaveAttribute(
			'href',
			'https://x.com/maanas_tyagi'
		);
		expect(screen.getByRole('link', { name: 'Aadityansha' })).toHaveAttribute(
			'href',
			'https://x.com/aadityansha_06'
		);
		expect(screen.getByText('Open-source')).toBeInTheDocument();
		expect(screen.getByText('free, no paywalls')).toBeInTheDocument();
		expect(screen.queryByText(/Attention \(head/i)).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Trace token The' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
	});

	it('switches case studies and updates the KV cache calculator', async () => {
		render(HomePage, props);
		await fireEvent.click(screen.getByRole('button', { name: /Entropy of clicks/i }));
		expect(
			screen.getByRole('heading', { level: 3, name: /Entropy of click outcomes/i })
		).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Open in IDE/i })).toHaveAttribute(
			'href',
			'/ide/entropy-of-clicks-company-203?src=problemset'
		);

		const gqaBtn = screen.getByRole('button', { name: 'GQA · 8' });
		await fireEvent.click(gqaBtn);
		expect(gqaBtn).toHaveAttribute('aria-pressed', 'true');

		const learnsTok = screen.getByRole('button', { name: 'Trace token learns' });
		await fireEvent.click(learnsTok);
		expect(learnsTok).toHaveAttribute('aria-pressed', 'true');

		const learnsL1 = screen.getByRole('button', { name: 'Trace learns through L1' });
		await fireEvent.click(learnsL1);
		expect(learnsL1).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByText(/forward pass · “learns” → L1/)).toBeInTheDocument();
	});
});
