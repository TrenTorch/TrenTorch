import { GITHUB_URL } from './site';

export interface FaqItem {
	question: string;
	answer: string;
}

// Plain-text answers. The landing page shows them as written and the FAQPage structured data repeats
// the same words, so what a search engine or an AI assistant reads is exactly what a visitor sees.
export function landingFaq(problemCount: number): FaqItem[] {
	return [
		{
			question: 'What is TrenTorch?',
			answer:
				'TrenTorch is a free platform for learning machine learning, CUDA and the AI stack by writing the code yourself. Each chapter explains the idea, and each problem is code you write and run in your browser against hidden tests.'
		},
		{
			question: 'Who is it for?',
			answer:
				'Engineers who want to keep up with the frontier, whether they study at a university or work at a company. You write attention, optimisers, KV caches and CUDA kernels yourself instead of only calling a library.'
		},
		{
			question: 'Is TrenTorch really free?',
			answer: `Yes. There is no paywall and no paid tier. The source code is public on GitHub (${GITHUB_URL}) under the PolyForm Noncommercial license.`
		},
		{
			question: 'Do I need a GPU or any installs?',
			answer:
				'No. Python runs in your browser, and CUDA C++ runs on a virtual NVIDIA A100, so you can write and test kernels without owning a GPU.'
		},
		{
			question: 'What can I learn on TrenTorch?',
			answer: `Python and maths for ML, data science, classical ML, deep learning, modern NLP and LLMs, reinforcement learning, computer vision, agents, distributed systems and production, plus inference, GPU programming, a DSA sheet and research papers read section by section. There are ${problemCount.toLocaleString('en-US')} practice problems in the problemset and the CUDA course alone.`
		},
		{
			question: 'How is my work checked and saved?',
			answer:
				'Every problem has tests that run in your browser. A free account saves your progress, your code and your Problem of the Day rating across devices.'
		}
	];
}

export function buildFaqJsonLd(items: FaqItem[]) {
	return {
		'@context': 'https://schema.org',
		'@type': 'FAQPage',
		mainEntity: items.map((item) => ({
			'@type': 'Question',
			name: item.question,
			acceptedAnswer: { '@type': 'Answer', text: item.answer }
		}))
	};
}
