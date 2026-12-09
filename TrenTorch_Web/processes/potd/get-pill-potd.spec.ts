import { describe, expect, it } from 'vitest';
import { potdEntries } from '$data/potd';
import { getPillPotd } from './get-todays-potd';
import type { PotdSummary } from './potd-summary';

const summaries = potdEntries.map(
	(e) =>
		({
			id: e.questionId,
			title: e.questionId,
			difficulty: 'Medium',
			tags: [],
			root: 'x',
			section: 'x',
			track: 'x',
			topic: 'x',
			tools: []
		}) as unknown as PotdSummary
);

describe('getPillPotd', () => {
	it('returns the scheduled problem on its own day', () => {
		const first = potdEntries[0];
		const result = getPillPotd(summaries, new Date(`${first.date}T06:00:00Z`));
		expect(result?.question.slug).toBe(first.questionId);
	});

	it('falls back to the latest earlier problem on a day with no entry', () => {
		const last = [...potdEntries].sort((a, b) => a.date.localeCompare(b.date)).at(-1)!;
		const result = getPillPotd(summaries, new Date('2031-01-01T06:00:00Z'));
		expect(result?.question.slug).toBe(last.questionId);
	});

	it('uses the earliest problem when every entry is in the future', () => {
		const first = [...potdEntries].sort((a, b) => a.date.localeCompare(b.date))[0];
		const result = getPillPotd(summaries, new Date('2000-01-01T06:00:00Z'));
		expect(result?.question.slug).toBe(first.questionId);
	});

	it('returns nothing without summaries', () => {
		expect(getPillPotd([], new Date())).toBeUndefined();
	});
});
