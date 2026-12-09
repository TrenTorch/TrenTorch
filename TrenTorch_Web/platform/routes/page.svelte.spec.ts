import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { aiSystemsParts } from '$data/domains';
import { signInPrompt } from '$processes/auth/sign-in-prompt.svelte';
import {
	clearAfterSignInDestination,
	takeAfterSignInDestination
} from '$processes/auth/after-sign-in-destination';
import HomePage from './+page.svelte';

const mockSession = vi.hoisted(() => ({ isLoading: false, user: null as object | null }));
vi.mock('$processes/auth/session.svelte', () => ({ session: mockSession }));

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
vi.mock('$processes/potd/get-todays-potd', () => ({ getPillPotd: () => undefined }));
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
		allProblemsTotal: 1100,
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

	it('renders the hero, all 11 ML modules, and dynamic CUDA counts', () => {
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
		expect(screen.getByText('Pay nothing')).toBeInTheDocument();
		expect(screen.getByText('free and open source, forever')).toBeInTheDocument();
		expect(screen.queryByText(/Attention \(head/i)).not.toBeInTheDocument();
		expect(
			screen.getByRole('application', { name: /Network with four layers/ })
		).toBeInTheDocument();
		expect(screen.getByText(/forward pass · neuron \d+ → /)).toBeInTheDocument();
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

		const net = screen.getByRole('application', { name: /Network with four layers/ });
		const neurons = net.querySelectorAll('.hn-n');
		await fireEvent.pointerEnter(neurons[14 + 4]); // layer L1, neuron 5
		expect(screen.getByText(/forward pass · neuron 5 → L1/)).toBeInTheDocument();
	});

	it('gates Explore TrenTorch, direct section links, and IDE case study links when signed out', async () => {
		mockSession.isLoading = false;
		mockSession.user = null;
		signInPrompt.close();
		clearAfterSignInDestination();
		render(HomePage, props);

		const exploreLinks = screen.getAllByRole('link', { name: /Explore TrenTorch/i });
		await fireEvent.click(exploreLinks[0]);
		expect(signInPrompt.isOpen).toBe(true);
		expect(signInPrompt.reason).toBe('browse');
		expect(takeAfterSignInDestination()).toBe('/problemset');

		signInPrompt.close();
		await fireEvent.click(screen.getByRole('link', { name: /Browse the papers/i }));
		expect(signInPrompt.isOpen).toBe(true);
		expect(takeAfterSignInDestination()).toBe('/papers');

		signInPrompt.close();
		await fireEvent.click(screen.getByRole('link', { name: /Open in IDE/i }));
		expect(signInPrompt.isOpen).toBe(true);
		expect(takeAfterSignInDestination()).toContain('/ide/');
		signInPrompt.close();
	});
});
