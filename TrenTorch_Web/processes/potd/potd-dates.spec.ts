import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PotdSummary } from './potd-summary';

const savedTimeZone = process.env.TZ;

afterEach(() => {
	if (savedTimeZone === undefined) delete process.env.TZ;
	else process.env.TZ = savedTimeZone;
	vi.resetModules();
});

const problem: PotdSummary = {
	id: 'q-one',
	title: 'One',
	difficulty: 'Beginner',
	tags: ['classical-ml'],
	section: 'classical-ml',
	track: 'linear-models'
};

// Load the modules fresh after the zone is set, so Intl and Date pick it up.
async function loadIn(timeZone: string) {
	process.env.TZ = timeZone;
	vi.resetModules();
	const [parts, display] = await Promise.all([
		import('./get-potd-part'),
		import('./to-display-question')
	]);
	return { ...parts, ...display };
}

describe.each([
	'America/New_York',
	'America/Los_Angeles',
	'UTC',
	'Asia/Kolkata',
	'Pacific/Auckland'
])('POTD dates in %s', (timeZone) => {
	const entry = { date: '2026-09-14', questionId: problem.id };

	it('parses to local midnight on the same calendar day', async () => {
		const { parseLocalDateString } = await loadIn(timeZone);
		const parsed = parseLocalDateString(entry.date);
		expect([parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), parsed.getHours()]).toEqual([
			2026, 8, 14, 0
		]);
	});

	it('shows the scheduled day in the title and the group names', async () => {
		const { toDisplayQuestion, getTodaysPotdPart, getPastPotdPart } = await loadIn(timeZone);

		expect(toDisplayQuestion(problem, entry.date).question.title).toBe('One (September 14, 2026)');

		const todayParts = getTodaysPotdPart([problem], new Date(2026, 8, 14, 12), [entry]);
		expect(todayParts[0].tracks[0].name).toBe('September 14, 2026');

		const pastParts = getPastPotdPart([problem], new Date(2026, 8, 15, 12), [entry]);
		expect(pastParts[0].tracks[0].name).toBe('September 14, 2026');
	});
});

describe('why the date is built by hand', () => {
	it('new Date("YYYY-MM-DD") lands on the previous day west of UTC', async () => {
		await loadIn('America/New_York');
		expect(new Date('2026-09-14').getDate()).toBe(13);
	});
});
