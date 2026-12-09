import { describe, expect, it } from 'vitest';
import { buildFaqJsonLd, landingFaq } from './landing-faq';

describe('landing FAQ', () => {
	const items = landingFaq(1234);

	it('has no empty questions or answers', () => {
		expect(items.length).toBeGreaterThanOrEqual(5);
		for (const item of items) {
			expect(item.question.trim()).not.toBe('');
			expect(item.answer.trim()).not.toBe('');
		}
	});

	it('states the problem count it is given', () => {
		expect(items.some((i) => i.answer.includes('1,234'))).toBe(true);
	});

	it('repeats every question and answer word for word in the structured data', () => {
		const ld = buildFaqJsonLd(items);
		expect(ld['@type']).toBe('FAQPage');
		expect(ld.mainEntity).toHaveLength(items.length);
		ld.mainEntity.forEach((entry, i) => {
			expect(entry.name).toBe(items[i].question);
			expect(entry.acceptedAnswer.text).toBe(items[i].answer);
		});
	});
});
