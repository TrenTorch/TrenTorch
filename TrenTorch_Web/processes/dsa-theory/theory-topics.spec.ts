import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { listTheoryStepsIn } from './read-theory';
import { theoryTopics, topicsFromMarkdown } from './theory-topics';

describe('topicsFromMarkdown', () => {
	it('keeps the headings that teach something, in order, and drops the boilerplate ones', () => {
		const md = [
			'# Title',
			'## A model reads numbers, not words',
			'text',
			'## Common mistakes',
			'## What counts as one token',
			'## Check yourself'
		].join('\n');
		expect(topicsFromMarkdown(md)).toEqual([
			'A model reads numbers, not words',
			'What counts as one token'
		]);
	});

	it('ignores headings inside code fences and strips Markdown and numbering', () => {
		const md = [
			'```',
			'## not a heading',
			'```',
			'## 2. The `softmax` trick',
			'## B3: Occupancy'
		].join('\n');
		expect(topicsFromMarkdown(md)).toEqual(['The softmax trick', 'Occupancy']);
	});

	it('stops at max', () => {
		const md = ['## a', '## b', '## c'].join('\n');
		expect(topicsFromMarkdown(md, 2)).toEqual(['a', 'b']);
	});

	it('gives every real inference chapter at least two topics', () => {
		for (const step of listTheoryStepsIn(join('data', 'inference', 'theory'))) {
			expect(theoryTopics(step.file).length, step.step).toBeGreaterThanOrEqual(2);
		}
	});
});
