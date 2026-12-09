import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, it, expect, vi } from 'vitest';
import GpuPage from './+page.svelte';
import type { CudaListEntry } from '$processes/cuda/cuda-course-index';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/modules/gpu') } }));
vi.mock('$app/paths', () => ({
	resolve: (path: string, params?: Record<string, string>) => {
		let out = path.startsWith('/') ? path : `/${path}`;
		if (params) {
			for (const [k, v] of Object.entries(params)) out = out.replace(`[${k}]`, v);
		}
		return out;
	}
}));
vi.mock('$app/env', () => ({ browser: true }));
vi.mock('$processes/progress-tracking/solved.svelte', () => ({
	solved: { slugs: new Set<string>(), isSolved: () => false }
}));
vi.mock('$processes/progress-tracking/attempted.svelte', () => ({
	attempted: { slugs: new Set<string>() }
}));

const chapter = (part: string, n: number, problems: string[] = []) => ({
	step: `chapter-${part}-${n}`,
	id: `${part}${n}`,
	title: `Chapter ${part}${n}`,
	part,
	estMinutes: 10,
	problems
});

const filterProblems: CudaListEntry[] = [
	{
		id: 'cuda-vector-add',
		number: 'CU-001',
		title: 'Vector add',
		difficulty: 'Beginner',
		stage: 1,
		topics: ['map']
	},
	{
		id: 'cuda-fused-attention',
		number: 'CU-002',
		title: 'Fused attention',
		difficulty: 'Advanced',
		stage: 7,
		topics: ['shared-memory']
	}
];

const props = {
	data: {
		problems: filterProblems,
		chapters: [
			chapter('A', 1, ['CU-001']),
			chapter('B', 1, ['CU-002']),
			chapter('C', 1),
			chapter('D', 1),
			chapter('E', 1)
		],
		workbookSections: []
	},
	params: {},
	form: null
} as never;

describe('GPU Programming page', () => {
	afterEach(cleanup);

	it('renders the Parts A-G chapters and theory links', () => {
		render(GpuPage, props);
		expect(screen.getByRole('heading', { name: 'GPU Programming' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'GPU Foundations' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'The Programming Model' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: /A1 · Chapter A1/ })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Vector add/ })).toHaveAttribute(
			'href',
			'/ide/cuda-vector-add?returnTo=%2Fmodules%2Fgpu%23ch-1-1'
		);
	});

	it('filters problems by difficulty and search query', async () => {
		render(GpuPage, props);
		await fireEvent.click(screen.getByRole('button', { name: 'Advanced' }));
		expect(screen.getByRole('link', { name: /Fused attention/ }).closest('li')).not.toHaveAttribute(
			'hidden'
		);
		expect(
			screen.getByRole('link', { name: /Vector add/, hidden: true }).closest('li')
		).toHaveAttribute('hidden');

		await fireEvent.click(
			screen.getByRole('group', { name: 'Difficulty' }).querySelector('button')!
		);
		await fireEvent.input(screen.getByPlaceholderText('Search problems on this page'), {
			target: { value: 'vector' }
		});
		expect(screen.getByRole('link', { name: /Vector add/ }).closest('li')).not.toHaveAttribute(
			'hidden'
		);
		expect(
			screen.getByRole('link', { name: /Fused attention/, hidden: true }).closest('li')
		).toHaveAttribute('hidden');
	});
});
