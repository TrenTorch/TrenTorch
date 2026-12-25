import { curriculum } from '$data/questions';
import { questionsById } from '$processes/ide-content/curriculum-index';
import { listCudaProblems } from '$processes/cuda/read-problems';
import { isQuestionIndexable } from './build-question-seo';
import { summarizeMarkdown } from './extract-plain-text';
import { latestLiveDate } from './latest-live-date';
import { detectLanguages } from './question-context';
import { findPaperForExercise } from './paper-index';
import { CUDA_LANGUAGES } from '$processes/cuda/build-cuda-seo';

export interface CatalogQuestion {
	id: string;
	path: string;
	title: string;
	difficulty: string;
	languages: string[];
	/** One plain-text line from the statement (CUDA: the problem's key lesson). */
	summary: string;
	/** Where the question sits: "Deep Learning", "DSA Sheet", "GPU Programming (CUDA)" ... */
	group: string;
	/** The section inside the group: "Tensors", "Dynamic programming" ... */
	section: string;
	kind: 'curriculum' | 'cuda';
}

const SUMMARY_MAX = 140;
const GROUP_OVERRIDES: Record<string, string> = {
	problemset: 'Problemset',
	'dsa-sheet': 'DSA Sheet',
	'research-papers': 'Research Paper Exercises'
};

const titleCase = (slug: string) =>
	slug
		.split('-')
		.map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
		.join(' ');

let partTitles: Map<string, string>;
function groupName(root: string): string {
	partTitles ??= new Map(curriculum.map((part) => [part.id, part.title]));
	return GROUP_OVERRIDES[root] ?? partTitles.get(`part-${root}`) ?? titleCase(root);
}

/** The ids of every authored question that is indexable on `today` (the sitemap and llms-full.txt use this). */
export function indexableQuestionIds(today: string = latestLiveDate()): string[] {
	return [...questionsById.keys()].filter((id) => isQuestionIndexable(id, today));
}

/**
 * Every question that gets a public, indexable /ide page: the authored curriculum (unpublished stubs
 * and not-yet-live Problems of the Day excluded) followed by the CUDA problems.
 */
export function listIndexableQuestions(today: string = latestLiveDate()): CatalogQuestion[] {
	const curriculumQuestions = indexableQuestionIds(today).map((id): CatalogQuestion => {
		const q = questionsById.get(id)!;
		const paper = q.root === 'research-papers' ? findPaperForExercise(id) : undefined;
		return {
			id,
			path: `/ide/${id}`,
			title: q.title,
			difficulty: q.difficulty,
			languages: detectLanguages(q),
			summary: summarizeMarkdown(q.statementMarkdown, SUMMARY_MAX),
			group: groupName(q.root),
			section: paper ? paper.topic.title : titleCase(q.section),
			kind: 'curriculum'
		};
	});
	const cudaQuestions = listCudaProblems().map((p): CatalogQuestion => ({
		id: p.ideId,
		path: `/ide/${p.ideId}`,
		title: p.title,
		difficulty: p.difficulty,
		languages: CUDA_LANGUAGES,
		summary: summarizeMarkdown(p.lesson, SUMMARY_MAX),
		group: 'GPU Programming (CUDA)',
		section: `Stage ${p.stage}`,
		kind: 'cuda'
	}));
	return [...curriculumQuestions, ...cudaQuestions];
}
