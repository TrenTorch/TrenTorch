import type { QuestionSeo } from '$processes/seo/build-question-seo';
import { absoluteUrl } from '$processes/seo/absolute-url';
import { buildBreadcrumbJsonLd } from '$processes/seo/build-breadcrumb-json-ld';
import { buildTitle } from '$processes/seo/build-title';
import { cleanKeywords, organizationNode } from '$processes/seo/seo-nodes';
import { SITE_NAME } from '$processes/seo/site';
import { cudaTheoryRef } from '$processes/seo/theory-ref';
import { truncate } from '$processes/seo/truncate';
import { findCudaProblem, type CudaProblem } from './read-problems';

export const CUDA_LANGUAGES = ['CUDA', 'C++'];

// SEO for one CUDA problem: same shape as the curriculum questions' (processes/seo/build-question-seo.ts).
export function buildCudaProblemSeo(p: CudaProblem): QuestionSeo {
	const path = `/ide/${p.ideId}`;
	const description = truncate(
		`${p.title} (${p.id}): a ${p.difficulty.toLowerCase()} CUDA kernel exercise on ${SITE_NAME}. ${p.lesson} Write CUDA C++ and run it free in your browser on a virtual NVIDIA A100.`,
		160
	);
	const keywords = cleanKeywords(['CUDA', 'GPU programming', ...p.topics]);
	const theory = cudaTheoryRef(p.id);
	return {
		title: buildTitle(p.title, [' — CUDA Practice Problem', ' — CUDA Problem', ' (CUDA)']),
		description,
		path,
		indexable: true,
		imageAlt: `${p.title}: a CUDA practice problem on ${SITE_NAME}`,
		keywords,
		jsonLd: [
			{
				'@context': 'https://schema.org',
				'@type': 'LearningResource',
				'@id': `${absoluteUrl(path)}#resource`,
				name: p.title,
				description,
				url: absoluteUrl(path),
				inLanguage: 'en',
				isAccessibleForFree: true,
				educationalLevel: p.difficulty,
				learningResourceType: 'Practice problem',
				educationalUse: 'Practice',
				interactivityType: 'active',
				programmingLanguage: CUDA_LANGUAGES,
				about: keywords,
				keywords: keywords.join(', '),
				teaches: p.lesson,
				provider: organizationNode(),
				publisher: organizationNode(),
				isPartOf: {
					'@type': 'Course',
					name: 'GPU Programming',
					url: absoluteUrl('/modules/gpu'),
					provider: organizationNode()
				},
				...(theory && {
					isBasedOn: {
						'@type': 'LearningResource',
						name: theory.name,
						url: absoluteUrl(theory.path)
					}
				})
			},
			buildBreadcrumbJsonLd([
				{ name: 'Home', path: '/' },
				{ name: 'Modules', path: '/modules' },
				{ name: 'GPU Programming', path: '/modules/gpu' },
				{ name: p.title, path }
			])
		]
	};
}

export function buildCudaSeo(ideId: string): QuestionSeo | null {
	const p = findCudaProblem(ideId);
	return p ? buildCudaProblemSeo(p) : null;
}
