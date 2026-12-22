import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PracticeTimer from './PracticeTimer.svelte';

const questionId = 'timer-test-question';
const storageKey = `trentorch-practice-timer:${questionId}`;
const NOW = 1_700_000_000_000;

let currentTime = NOW;

function savedTimer(overrides: Record<string, unknown> = {}) {
	return {
		duration: 5,
		remaining: 120,
		running: true,
		started: true,
		expired: false,
		deadline: NOW + 90_000,
		...overrides
	};
}

function save(data: unknown) {
	localStorage.setItem(storageKey, JSON.stringify(data));
}

async function openTimer() {
	await fireEvent.click(screen.getByRole('button', { name: 'Practice timer' }));
}

describe('PracticeTimer', () => {
	beforeEach(() => {
		localStorage.clear();
		currentTime = NOW;
		vi.spyOn(Date, 'now').mockImplementation(() => currentTime);
	});

	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
		localStorage.clear();
	});

	it('restores a running timer using its deadline', async () => {
		save(savedTimer());

		render(PracticeTimer, { questionId });
		await openTimer();

		expect(screen.getByRole('timer')).toHaveTextContent('01:30');
		expect(screen.getByRole('button', { name: /pause/i })).toBeInTheDocument();
	});

	it('expires a running timer when restored after its deadline', async () => {
		save(savedTimer({ deadline: NOW - 5_000 }));

		render(PracticeTimer, { questionId });
		await openTimer();

		expect(screen.getByRole('timer')).toHaveTextContent('00:00');
		expect(screen.getByText("Time's up!")).toBeInTheDocument();

		expect(JSON.parse(localStorage.getItem(storageKey)!)).toMatchObject({
			remaining: 0,
			running: false,
			expired: true
		});
	});

	it('rounds remaining seconds upward when paused', async () => {
		save(savedTimer({ remaining: 2, deadline: NOW + 2_000 }));

		render(PracticeTimer, { questionId });
		await openTimer();

		currentTime = NOW + 1_100;

		await fireEvent.click(screen.getByRole('button', { name: /pause/i }));

		expect(screen.getByRole('timer')).toHaveTextContent('00:01');

		expect(JSON.parse(localStorage.getItem(storageKey)!)).toMatchObject({
			remaining: 1,
			running: false
		});
	});

	it.each([
		['invalid JSON', '{broken'],
		['null data', 'null'],
		['invalid duration', '{"duration":181,"remaining":100}'],
		['negative remaining time', '{"duration":5,"remaining":-10}'],
		['remaining time exceeds duration', '{"duration":5,"remaining":9999}']
	])('ignores corrupted storage: %s', async (_description, rawData) => {
		localStorage.setItem(storageKey, rawData);

		render(PracticeTimer, { questionId });
		await openTimer();

		expect(screen.getByRole('timer')).toHaveTextContent('20:00');
		expect(screen.getByRole('button', { name: /start/i })).toBeInTheDocument();
	});

	it('removes the stored timer when reset is clicked', async () => {
		save(savedTimer({ running: false, deadline: 0 }));

		render(PracticeTimer, { questionId });
		await openTimer();

		await fireEvent.click(screen.getByRole('button', { name: 'Reset timer' }));

		expect(localStorage.getItem(storageKey)).toBeNull();
		expect(screen.getByRole('timer')).toHaveTextContent('05:00');
	});

	it('shows an expiry indicator on the timer button', async () => {
		save(savedTimer({ deadline: NOW - 5_000 }));

		render(PracticeTimer, { questionId });

		const button = screen.getByRole('button', { name: 'Practice timer' });

		await vi.waitFor(() => {
			expect(button.querySelector('span.bg-red-500')).not.toBeNull();
		});
	});

	it('moves keyboard focus into the dropdown and restores it on Escape', async () => {
		render(PracticeTimer, { questionId });

		const button = screen.getByRole('button', { name: 'Practice timer' });

		await fireEvent.click(button);

		await vi.waitFor(() => {
			expect(screen.getByRole('button', { name: '5m' })).toHaveFocus();
		});

		await fireEvent.keyDown(window, { key: 'Escape' });

		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
		expect(button).toHaveFocus();
	});
});
