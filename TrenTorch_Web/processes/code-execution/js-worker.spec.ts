import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ExternalPlan } from './external-protocol';

const postMessage = vi.fn();
const worker: {
	location: { origin: string };
	postMessage: typeof postMessage;
	onmessage: (event: MessageEvent) => Promise<void>;
} = {
	location: { origin: 'https://trentorch.test' },
	postMessage,
	onmessage: async () => {}
};

describe('the JavaScript worker console', () => {
	beforeAll(async () => {
		vi.stubGlobal('self', worker);
		await import('./js-worker');
	});

	afterAll(() => vi.unstubAllGlobals());

	const code = `
		function answer() { return 9007199254740993n; }
		console.log(answer(), [-1n]);
	`;
	const output = '9007199254740993 [\n  -1\n]';

	it('prints BigInts during Run', async () => {
		await worker.onmessage(new MessageEvent('message', { data: { id: 1, action: 'run', code } }));
		expect(postMessage).toHaveBeenCalledWith(
			expect.objectContaining({ type: 'run_result', success: true, output })
		);
	});

	it('prints BigInts and reports the exact answer during Submit', async () => {
		const plan: ExternalPlan = {
			function: { name: 'answer', params: [], returns: 'int' },
			compare: 'exact',
			calls: [
				{
					key: 'example:0',
					case: 'example',
					index: 0,
					args: [],
					limitMs: 1000,
					perf: false,
					reads: false,
					batch: false
				}
			]
		};
		await worker.onmessage(
			new MessageEvent('message', { data: { action: 'external', code, plan } })
		);
		expect(postMessage).toHaveBeenCalledWith({ type: 'external_stdout', text: output + '\n' });
		expect(postMessage).toHaveBeenCalledWith({
			type: 'external_record',
			key: 'example:0',
			record: expect.objectContaining({ outJson: '9007199254740993' })
		});
		expect(postMessage).toHaveBeenCalledWith({ type: 'external_done' });
	});
});
