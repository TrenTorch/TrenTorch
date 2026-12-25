import { SUBJECT_BY_PART_ID } from '../../platform/lib/curriculum';
import type { GeneratedQuestion } from '$processes/ide-content/curriculum-index';
import { isSqlQuestion } from '$processes/ide-content/sql-question';
import type { BreadcrumbItem } from './build-breadcrumb-json-ld';
import { findQuestionLocation } from './find-question-location';
import { findPaperForExercise } from './paper-index';

export const DSA_LANGUAGES = ['Python', 'JavaScript', 'C++', 'Java', 'Go', 'Rust'];

export type QuestionKind = 'ml' | 'inference' | 'dsa' | 'problemset' | 'paper';

/** The Course / CollectionPage / paper a question belongs to, as the page links to it. */
export interface QuestionParent {
	/** schema.org type(s) of the parent. */
	type: string | string[];
	name: string;
	path: string;
}

export interface QuestionContext {
	kind: QuestionKind;
	/** Short name of where the question lives ("Deep Learning", "Inference", "DSA"), for titles and descriptions. */
	label: string;
	/** Breadcrumb items above the question itself, starting at Home. */
	trail: BreadcrumbItem[];
	parent: QuestionParent;
}

const HOME: BreadcrumbItem = { name: 'Home', path: '/' };
const MODULES: BreadcrumbItem = { name: 'Modules', path: '/modules' };

/** Languages a learner can answer the question in, as schema.org programmingLanguage names. */
export function detectLanguages(question: GeneratedQuestion): string[] {
	if (isSqlQuestion(question.tags, question.id)) return ['SQL'];
	if (question.root === 'dsa-sheet' || question.languageSolutions) return [...DSA_LANGUAGES];
	return ['Python'];
}

/** Where the question lives, from its real position in the curriculum (never assumed to be ML). */
export function resolveQuestionContext(question: GeneratedQuestion): QuestionContext {
	const course = (name: string, path: string): QuestionParent => ({ type: 'Course', name, path });

	if (question.root === 'research-papers') {
		const found = findPaperForExercise(question.id);
		if (found) {
			const { paper, topic } = found;
			return {
				kind: 'paper',
				label: 'Research Paper',
				trail: [
					HOME,
					{ name: 'Research Papers', path: '/papers' },
					{ name: topic.title, path: `/papers/${topic.slug}` },
					{ name: paper.title, path: `/papers/${paper.slug}` }
				],
				parent: {
					type: ['ScholarlyArticle', 'LearningResource'],
					name: paper.title,
					path: `/papers/${paper.slug}`
				}
			};
		}
	}

	if (question.root === 'inference') {
		return {
			kind: 'inference',
			label: 'Inference',
			trail: [HOME, MODULES, { name: 'Inference', path: '/modules/inference' }],
			parent: course('Inference', '/modules/inference')
		};
	}

	if (question.root === 'dsa-sheet' || question.kind === 'dsa') {
		return {
			kind: 'dsa',
			label: 'DSA',
			trail: [HOME, MODULES, { name: 'DSA Sheet', path: '/modules/software' }],
			parent: course('DSA Sheet', '/modules/software')
		};
	}

	if (question.root === 'problemset' || question.kind === 'problemset') {
		return {
			kind: 'problemset',
			label: 'Problemset',
			trail: [HOME, { name: 'Problemset', path: '/problemset' }],
			parent: { type: 'CollectionPage', name: 'Problemset', path: '/problemset' }
		};
	}

	// The ML curriculum: the part is the subject page it is taught on.
	const partId = findQuestionLocation(question.id)?.part.id ?? `part-${question.root}`;
	const subject = SUBJECT_BY_PART_ID.get(partId);
	const partTitle = findQuestionLocation(question.id)?.part.title ?? subject?.short ?? 'ML';
	const partPath = subject ? `/modules/aisys/${subject.slug}` : `/modules/aisys?part=${partId}`;
	return {
		kind: 'ml',
		label: subject?.short ?? partTitle,
		trail: [
			HOME,
			MODULES,
			{ name: 'ML', path: '/modules/aisys' },
			{ name: partTitle, path: partPath }
		],
		parent: course(partTitle, partPath)
	};
}
