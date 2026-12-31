import { describe, expect, it } from 'vitest';
import { parseJsonExact, stringifyJsValue } from './js-json';

describe('parseJsonExact', () => {
	it('reads only the integers a number cannot hold as BigInt', () => {
		expect(
			parseJsonExact('[9007199254740991, 9007199254740992, -9007199254740993, 1.5, 1e20, -2]')
		).toEqual([9007199254740991, 9007199254740992n, -9007199254740993n, 1.5, 1e20, -2]);
	});

	it('leaves strings and property names alone', () => {
		const text = String.raw`{"9007199254740993" : "9007199254740993", "n1": ["n1", "s", "", "a\"9007199254740993", "\\"], "big": 9007199254740993}`;
		expect(parseJsonExact(text)).toEqual({
			'9007199254740993': '9007199254740993',
			n1: ['n1', 's', '', 'a"9007199254740993', '\\'],
			big: 9007199254740993n
		});
	});

	it('refuses what JSON.parse refuses', () => {
		for (const text of ['', '{9007199254740993: 1}', '09007199254740993', '[9007199254740993,]']) {
			expect(() => parseJsonExact(text)).toThrow(SyntaxError);
		}
	});

	it('reads back what stringifyJsValue writes', () => {
		const value = { a: [2n ** 64n, '\0bigint:3', 0.1], b: null, c: true };
		expect(parseJsonExact(stringifyJsValue(value).json)).toEqual(value);
	});
});
