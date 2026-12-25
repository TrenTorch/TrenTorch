import { AI_SYSTEMS_META } from '../../platform/lib/curriculum';
import { listAllAisysChapters } from '$processes/aisys-theory/read-theory';
import { listCudaChapters } from '$processes/cuda/read-course';
import { listTheorySteps } from '$processes/dsa-theory/read-theory';
import { listInferenceChapters } from '$processes/inference/read-theory';
import { paperLevel } from '$processes/papers/summaries';
import type { LlmsData } from './build-llms-txt';
import { listIndexableQuestions } from './list-questions';
import { cachedPaperTopics } from './paper-index';

/** Gathers the real site content (build time only) in the shape the pure llms.txt builders take. */
export function collectLlmsData(): LlmsData {
	const subjects = AI_SYSTEMS_META.map((m) => ({
		name: m.short,
		path: `/modules/aisys/${m.slug}`
	}));
	return {
		subjects,
		topics: cachedPaperTopics().map((topic) => ({
			slug: topic.slug,
			title: topic.title,
			description: topic.description,
			papers: topic.papers.map((paper) => ({
				slug: paper.slug,
				title: paper.title,
				authors: paper.authors,
				year: paper.year,
				arxivId: paper.arxivId,
				summary: paper.summary,
				level: paperLevel(paper),
				readMinutes: paper.guide?.readMinutes ?? null,
				exercises: paper.implementations.map(({ slug, title, difficulty }) => ({
					slug,
					title,
					difficulty
				}))
			}))
		})),
		theory: [
			{
				name: 'ML theory',
				path: '/modules/aisys',
				chapters: listAllAisysChapters().map((c) => ({
					title: `${c.id}: ${c.title}`,
					path: `/modules/aisys/${c.subject}/theory/${c.step}`
				}))
			},
			{
				name: 'Inference theory',
				path: '/modules/inference',
				chapters: listInferenceChapters().map((c) => ({
					title: `${c.id}: ${c.title}`,
					path: `/modules/inference/theory/${c.step}`
				}))
			},
			{
				name: 'GPU programming and CUDA theory',
				path: '/modules/gpu',
				chapters: listCudaChapters().map((c) => ({
					title: `${c.id}: ${c.title}`,
					path: `/modules/gpu/theory/${c.step}`
				}))
			},
			{
				name: 'DSA sheet theory',
				path: '/modules/software',
				chapters: listTheorySteps().map((s) => ({
					title: s.title,
					path: `/modules/software/theory/${s.step}`
				}))
			}
		],
		questions: listIndexableQuestions()
	};
}
