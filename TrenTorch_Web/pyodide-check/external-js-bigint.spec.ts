import { beforeAll, describe, expect, it } from 'vitest';
import { curriculum } from 'virtual:curriculum/bundle';
import {
	MAX_INT,
	type ExternalOutputs,
	type ExternalPlan
} from '$processes/code-execution/external-protocol';
import { runJsCalls } from '$processes/code-execution/run-js-calls';
import { buildTestHarness } from '$processes/ide-content/build-test-harness';
import { judge, prepare, startPyodide } from './external-kit';

const questions = curriculum.roots.flatMap((root) =>
	root.sections.flatMap((section) => section.tracks.flatMap((track) => track.questions))
);
const ids = [
	'sheet-count-pairs',
	'sheet-largest-n-for-budget',
	'sheet-nth-fibonacci',
	'sheet-lcm-of-list',
	'sheet-lowest-set-bit'
];

function answer(source: string, plan: ExternalPlan): ExternalOutputs {
	const outputs: ExternalOutputs = {};
	runJsCalls({
		source,
		plan,
		now: () => 0, // Exercise grading independently of benchmark timing.
		log: () => {},
		emit: (key, record) => {
			outputs[key] = record;
		}
	});
	return outputs;
}

describe('JavaScript BigInt grading in Pyodide', () => {
	beforeAll(startPyodide, 120_000);

	it.each(ids)('%s passes all runnable tests with the shipped JavaScript solution', async (id) => {
		const question = questions.find((item) => item.id === id)!;
		const source = question.languageSolutions?.javascript;
		expect(source).toBeTruthy();
		const harness = buildTestHarness(question);
		const plan = await prepare(harness, String(MAX_INT.javascript), '', true);
		const outputs = answer(source!, plan);
		const result = await judge(harness, outputs);
		expect(result.error).toBeNull();
		expect(result.results.filter((test) => !test.passed)).toEqual([]);
		expect(result.results.some((test) => !test.skipped)).toBe(true);
	});

	it('runs cases with oversized answers and still skips oversized inputs', async () => {
		const maxInt = String(MAX_INT.javascript);
		const countPairs = buildTestHarness(questions.find((q) => q.id === 'sheet-count-pairs')!);
		const lowestBit = buildTestHarness(questions.find((q) => q.id === 'sheet-lowest-set-bit')!);
		const jsPairs = await prepare(countPairs, maxInt, '', true);
		expect(jsPairs.calls.find((call) => call.key === 'perf_1:0')).not.toHaveProperty('unsupported');
		expect(
			(await prepare(countPairs, maxInt)).calls.find((call) => call.key === 'perf_1:0')
		).toHaveProperty('unsupported');
		expect(
			(await prepare(lowestBit, maxInt, '', true)).calls.find((call) => call.key === 'case_13:0')
		).toHaveProperty('unsupported');
	});

	it('keeps a decimal string answer distinct from an integer', async () => {
		const question = questions.find((q) => q.id === 'sheet-nth-fibonacci')!;
		const harness = buildTestHarness(question);
		const plan = await prepare(harness, String(MAX_INT.javascript), '1', true);
		const result = await judge(
			harness,
			answer('function nthFibonacci() { return "55"; }', plan),
			'1'
		);
		expect(result.error).toBeNull();
		expect(result.results).toMatchObject([
			{ passed: false, error: expect.stringContaining('Got: "55"') }
		]);
	});
});
