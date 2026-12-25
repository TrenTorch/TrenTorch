import { absoluteUrl } from './absolute-url';
import { GITHUB_URL, SITE_NAME } from './site';

// Pure builders for /llms.txt and /llms-full.txt (https://llmstxt.org). They take plain data so they
// can be tested without the curriculum; processes/seo/collect-llms-data.ts gathers the real data.

export interface LlmsExercise {
	slug: string;
	title: string;
	difficulty: string;
}

export interface LlmsPaper {
	slug: string;
	title: string;
	authors: string;
	year: number;
	arxivId: string;
	summary: string;
	level: string;
	readMinutes: number | null;
	exercises: LlmsExercise[];
}

export interface LlmsTopic {
	slug: string;
	title: string;
	description: string;
	papers: LlmsPaper[];
}

export interface LlmsTheoryGroup {
	name: string;
	/** The page that lists the group's chapters. */
	path: string;
	chapters: { title: string; path: string }[];
}

export interface LlmsQuestion {
	path: string;
	title: string;
	difficulty: string;
	languages: string[];
	summary: string;
	group: string;
	section: string;
	kind: 'curriculum' | 'cuda';
}

export interface LlmsData {
	subjects: { name: string; path: string }[];
	topics: LlmsTopic[];
	theory: LlmsTheoryGroup[];
	questions: LlmsQuestion[];
}

const TAGLINE =
	'TrenTorch is a free, open-source practice platform for machine learning, deep learning, inference, CUDA and DSA — like LeetCode and Codeforces for ML — built to take engineers to the top 1%. You learn by writing the code yourself: PyTorch from scratch, CUDA kernels on a virtual NVIDIA A100, inference, distributed systems and research papers. Everything runs in the browser, so there is nothing to install and no GPU is needed.';

const link = (text: string, path: string) =>
	`[${text.replace(/\s+/g, ' ').replace(/([\\[\]])/g, '\\$1')}](${absoluteUrl(path)})`;

const plural = (n: number, noun: string) =>
	`${n.toLocaleString('en-US')} ${noun}${n === 1 ? '' : 's'}`;

export interface LlmsCounts {
	questions: number;
	curriculumQuestions: number;
	cudaProblems: number;
	topics: number;
	papers: number;
	paperExercises: number;
	theoryChapters: number;
}

export function countLlmsData(data: LlmsData): LlmsCounts {
	const cudaProblems = data.questions.filter((q) => q.kind === 'cuda').length;
	return {
		questions: data.questions.length,
		curriculumQuestions: data.questions.length - cudaProblems,
		cudaProblems,
		topics: data.topics.length,
		papers: data.topics.reduce((n, t) => n + t.papers.length, 0),
		paperExercises: data.topics.reduce(
			(n, t) => n + t.papers.reduce((m, p) => m + p.exercises.length, 0),
			0
		),
		theoryChapters: data.theory.reduce((n, g) => n + g.chapters.length, 0)
	};
}

function factsLines(counts: LlmsCounts): string[] {
	return [
		`- Free and open source: no paywall, no paid tier, no ads. The code is public on GitHub under the PolyForm Noncommercial license.`,
		`- Runs in the browser: Python through Pyodide, SQL through SQLite and CUDA on a simulated NVIDIA A100. Nothing to install, no GPU needed.`,
		`- ${plural(counts.questions, 'coding problem')} in total: ${counts.curriculumQuestions.toLocaleString('en-US')} across the ML curriculum, Inference, Problemset, the DSA sheet and research-paper exercises, plus ${plural(counts.cudaProblems, 'CUDA problem')}.`,
		`- ${plural(counts.papers, 'research paper')} in ${plural(counts.topics, 'topic')}, each read in plain words and then coded.`,
		`- ${plural(counts.theoryChapters, 'theory chapter')} across ML, Inference, GPU programming and the DSA sheet.`,
		`- A free account saves progress and a Problem of the Day rating.`
	];
}

/** /llms.txt: the short, curated entry point. */
export function buildLlmsTxt(data: LlmsData): string {
	const counts = countLlmsData(data);
	const lines: string[] = [
		`# ${SITE_NAME}`,
		'',
		`> ${TAGLINE}`,
		'',
		...factsLines(counts),
		'',
		'## Main sections',
		'',
		`- ${link('Curriculum', '/modules')}: the full course map, from Python and maths to production ML, inference, GPU programming and the DSA sheet`,
		`- ${link('ML', '/modules/aisys')}: ${plural(data.subjects.length, 'subject')}, from data science and classical ML to deep learning, NLP, reinforcement learning, vision, agents and distributed systems`,
		`- ${link('Inference', '/modules/inference')}: serving models fast, with attention variants, the KV cache, batching and sampling`,
		`- ${link('GPU Programming', '/modules/gpu')}: the GPU from the ground up, with interactive figures and ${plural(counts.cudaProblems, 'CUDA problem')}`,
		`- ${link('DSA Sheet', '/modules/software')}: data structures and algorithms with the theory behind each pattern, solvable in six languages`,
		`- ${link('Problemset', '/problemset')}: standalone coding problems`,
		`- ${link('Research papers', '/papers')}: ${plural(counts.papers, 'paper')} read section by section in plain words, then the core idea coded by you`,
		`- ${link('Problem of the Day', '/potd')}: one new problem every day, with a rating`,
		'',
		'## Research paper topics',
		'',
		...data.topics.map(
			(t) =>
				`- ${link(t.title, `/papers/${t.slug}`)}: ${plural(t.papers.length, 'paper')}. ${t.description}`
		),
		'',
		'## Curriculum and theory',
		'',
		...data.subjects.map((s) => `- ${link(s.name, s.path)}: ML subject`),
		...data.theory.map(
			(g) => `- ${link(g.name, g.path)}: ${plural(g.chapters.length, 'theory chapter')}`
		),
		'',
		'## Optional',
		'',
		`- ${link('llms-full.txt', '/llms-full.txt')}: every paper, theory chapter and coding problem with its canonical URL`,
		`- ${link('Sitemap', '/sitemap.xml')}`,
		`- [GitHub repository](${GITHUB_URL})`
	];
	return `${lines.join('\n')}\n`;
}

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
	const out = new Map<string, T[]>();
	for (const item of items) {
		const k = key(item);
		const list = out.get(k);
		if (list) list.push(item);
		else out.set(k, [item]);
	}
	return out;
}

function paperLines(paper: LlmsPaper): string[] {
	const meta = [
		`${paper.authors}`,
		`${paper.year}`,
		`[arXiv ${paper.arxivId}](https://arxiv.org/abs/${paper.arxivId})`,
		`${paper.level}${paper.readMinutes ? `, ${paper.readMinutes} min read` : ''}`
	];
	return [
		`#### ${link(paper.title, `/papers/${paper.slug}`)}`,
		'',
		`- ${meta.join(' · ')}`,
		`- ${paper.summary.replace(/\s+/g, ' ')}`,
		`- Exercises: ${paper.exercises.map((e) => `${link(e.title, `/ide/${e.slug}`)} (${e.difficulty})`).join('; ')}`,
		''
	];
}

/** /llms-full.txt: everything an assistant needs to cite or recommend a specific page. */
export function buildLlmsFullTxt(data: LlmsData): string {
	const counts = countLlmsData(data);
	const lines: string[] = [
		`# ${SITE_NAME}: full content index`,
		'',
		`> ${TAGLINE}`,
		'',
		'## Platform overview',
		'',
		...factsLines(counts),
		`- Short version of this file: ${link('llms.txt', '/llms.txt')}. Sitemap: ${link('sitemap.xml', '/sitemap.xml')}. Source: [GitHub](${GITHUB_URL}).`,
		'',
		`## Research papers (${plural(counts.papers, 'paper')} in ${plural(counts.topics, 'topic')})`,
		''
	];
	for (const topic of data.topics) {
		lines.push(
			`### ${link(topic.title, `/papers/${topic.slug}`)} (${plural(topic.papers.length, 'paper')})`,
			'',
			topic.description,
			''
		);
		for (const paper of topic.papers) lines.push(...paperLines(paper));
	}

	lines.push(`## Theory chapters (${counts.theoryChapters.toLocaleString('en-US')})`, '');
	for (const group of data.theory) {
		lines.push(`### ${link(group.name, group.path)}`, '');
		for (const chapter of group.chapters) lines.push(`- ${link(chapter.title, chapter.path)}`);
		lines.push('');
	}

	lines.push(`## Coding problems (${counts.questions.toLocaleString('en-US')})`, '');
	for (const [group, inGroup] of groupBy(data.questions, (q) => q.group)) {
		lines.push(`### ${group} (${inGroup.length.toLocaleString('en-US')})`, '');
		for (const [section, inSection] of groupBy(inGroup, (q) => q.section)) {
			lines.push(`#### ${section}`, '');
			for (const q of inSection) {
				const detail = `${q.difficulty} · ${q.languages.join(', ')}`;
				lines.push(`- ${link(q.title, q.path)}: ${detail}${q.summary ? `. ${q.summary}` : ''}`);
			}
			lines.push('');
		}
	}
	return `${lines.join('\n').trimEnd()}\n`;
}
