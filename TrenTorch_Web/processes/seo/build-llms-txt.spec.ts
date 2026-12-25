import { describe, expect, it } from 'vitest';
import { buildLlmsFullTxt, buildLlmsTxt, countLlmsData, type LlmsData } from './build-llms-txt';

const data: LlmsData = {
	subjects: [{ name: 'Deep Learning', path: '/modules/aisys/deep-learning' }],
	topics: [
		{
			slug: 'transformers-llms',
			title: 'Transformers & LLMs',
			description: 'The transformer and pretraining.',
			papers: [
				{
					slug: 'attention',
					title: 'Attention [Is] All You Need',
					authors: 'A. Vaswani, N. Shazeer',
					year: 2017,
					arxivId: '1706.03762',
					summary: 'Replaces recurrence with self-attention.',
					level: 'Intermediate',
					readMinutes: 40,
					exercises: [
						{ slug: 'research-attention-scores', title: 'Attention scores', difficulty: 'Beginner' }
					]
				}
			]
		}
	],
	theory: [
		{
			name: 'ML theory',
			path: '/modules/aisys',
			chapters: [{ title: 'DL1: Tensors', path: '/modules/aisys/deep-learning/theory/tensors' }]
		},
		{
			name: 'DSA sheet theory',
			path: '/modules/software',
			chapters: [{ title: 'Basics', path: '/modules/software/theory/basics' }]
		}
	],
	questions: [
		{
			path: '/ide/dl-relu',
			title: 'ReLU',
			difficulty: 'Beginner',
			languages: ['Python'],
			summary: 'Apply max(0, x).',
			group: 'Deep Learning',
			section: 'Activations',
			kind: 'curriculum'
		},
		{
			path: '/ide/cuda-vector-addition',
			title: 'Vector Addition',
			difficulty: 'Beginner',
			languages: ['CUDA', 'C++'],
			summary: 'Global indexing.',
			group: 'GPU Programming (CUDA)',
			section: 'Stage 1',
			kind: 'cuda'
		}
	]
};

describe('countLlmsData', () => {
	it('counts questions, CUDA problems, papers and chapters', () => {
		expect(countLlmsData(data)).toEqual({
			questions: 2,
			curriculumQuestions: 1,
			cudaProblems: 1,
			topics: 1,
			papers: 1,
			paperExercises: 1,
			theoryChapters: 2
		});
	});
});

describe('buildLlmsTxt', () => {
	const txt = buildLlmsTxt(data);

	it('follows the llms.txt layout: H1, blockquote summary, then H2 sections', () => {
		const lines = txt.split('\n');
		expect(lines[0]).toBe('# TrenTorch');
		expect(lines[2].startsWith('> ')).toBe(true);
		expect(txt).toContain('## Main sections');
		expect(txt).toContain('## Research paper topics');
		expect(txt).toContain('## Optional');
	});

	it('states the key facts with real counts', () => {
		expect(txt).toContain('PolyForm Noncommercial');
		expect(txt).toContain('2 coding problems');
		expect(txt).toContain('1 CUDA problem');
		expect(txt).toContain('1 research paper in 1 topic');
		expect(txt).toContain('2 theory chapters');
	});

	it('links topics, the full index, the sitemap and GitHub with canonical URLs', () => {
		expect(txt).toContain(
			'[Transformers & LLMs](https://trentorch.com/papers/transformers-llms): 1 paper.'
		);
		expect(txt).toContain('(https://trentorch.com/llms-full.txt)');
		expect(txt).toContain('(https://trentorch.com/sitemap.xml)');
		expect(txt).toContain('https://github.com/TrenTorch/TrenTorch');
		expect(txt).not.toContain('www.trentorch.com');
	});
});

describe('buildLlmsFullTxt', () => {
	const txt = buildLlmsFullTxt(data);

	it('lists each paper with authors, year, arXiv link, summary and exercises', () => {
		expect(txt).toContain(
			'#### [Attention \\[Is\\] All You Need](https://trentorch.com/papers/attention)'
		);
		expect(txt).toContain(
			'- A. Vaswani, N. Shazeer · 2017 · [arXiv 1706.03762](https://arxiv.org/abs/1706.03762) · Intermediate, 40 min read'
		);
		expect(txt).toContain('- Replaces recurrence with self-attention.');
		expect(txt).toContain(
			'- Exercises: [Attention scores](https://trentorch.com/ide/research-attention-scores) (Beginner)'
		);
	});

	it('escapes backslashes and brackets in link text', () => {
		const tricky: LlmsData = {
			...data,
			topics: [
				{
					...data.topics[0],
					papers: [{ ...data.topics[0].papers[0], title: 'Path C:\\dir [x] \\[y\\]' }]
				}
			]
		};
		expect(buildLlmsFullTxt(tricky)).toContain(
			'#### [Path C:\\\\dir \\[x\\] \\\\\\[y\\\\\\]](https://trentorch.com/papers/attention)'
		);
	});

	it('lists theory chapters by group', () => {
		expect(txt).toContain('### [ML theory](https://trentorch.com/modules/aisys)');
		expect(txt).toContain('- [Basics](https://trentorch.com/modules/software/theory/basics)');
	});

	it('groups problems by track and section with difficulty, language and summary', () => {
		expect(txt).toContain('### Deep Learning (1)');
		expect(txt).toContain('#### Activations');
		expect(txt).toContain(
			'- [ReLU](https://trentorch.com/ide/dl-relu): Beginner · Python. Apply max(0, x).'
		);
		expect(txt).toContain('### GPU Programming (CUDA) (1)');
		expect(txt).toContain('Beginner · CUDA, C++. Global indexing.');
	});

	it('ends with a single newline and has no empty-link artefacts', () => {
		expect(txt.endsWith('\n')).toBe(true);
		expect(txt.endsWith('\n\n')).toBe(false);
		expect(txt).not.toContain('[]()');
	});
});
