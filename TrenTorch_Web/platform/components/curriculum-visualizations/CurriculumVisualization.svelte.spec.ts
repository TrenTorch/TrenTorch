import { cleanup, fireEvent, render, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import CurriculumVisualization from './CurriculumVisualization.svelte';
import type { CurriculumVisualizationId } from '../../lib/curriculum-visualizations';

const ids: CurriculumVisualizationId[] = [
	'python-references',
	'array-broadcast',
	'deep-forward',
	'optimizer-step',
	'tokenizer',
	'transformer-block',
	'attention',
	'rl-update',
	'rl-episode',
	'convolution',
	'cnn-pipeline',
	'agent-loop',
	'rag-retrieval',
	'all-reduce',
	'pipeline-parallel',
	'reliability',
	'drift-monitor',
	'kv-cache',
	'batch-scheduler',
	'quantization',
	'roofline',
	'sampling',
	'sql-join',
	'decision-tree'
];

afterEach(cleanup);

describe('curriculum visualizations', () => {
	it('renders a labeled SVG and controls for every registered concept', () => {
		for (const id of ids) {
			const { container, unmount } = render(CurriculumVisualization, {
				id,
				style: 'A'
			});
			const view = within(container);
			expect(view.getByRole('region'), id).toBeInTheDocument();
			expect(view.getByRole('img'), id).toBeInTheDocument();
			expect(view.getByText(/Explore the calculation/), id).toBeInTheDocument();
			unmount();
		}
	});

	it('shows calculated SGD and momentum updates as the gradient trace advances', async () => {
		const { container } = render(CurriculumVisualization, { id: 'optimizer-step', style: 'A' });
		const view = within(container);
		await fireEvent.click(view.getByRole('button', { name: 'Next gradient' }));
		expect(view.getByText(/after 1 updates/)).toBeInTheDocument();
		await fireEvent.click(view.getByRole('button', { name: 'Reset' }));
		expect(view.getByText(/after 0 updates/)).toBeInTheDocument();
	});

	it('updates the join result count between inner and left joins', async () => {
		const { container } = render(CurriculumVisualization, { id: 'sql-join', style: 'B' });
		const view = within(container);
		expect(view.getByText(/2 output rows/)).toBeInTheDocument();
		await fireEvent.change(view.getByLabelText('Join type'), { target: { value: 'left' } });
		expect(view.getByText(/3 output rows/)).toBeInTheDocument();
	});
});
