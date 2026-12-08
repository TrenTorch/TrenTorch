import { absoluteUrl } from './absolute-url';
import { GITHUB_URL, SITE_NAME } from './site';

export function buildCourseJsonLd(name: string, description: string, path: string) {
	return {
		'@context': 'https://schema.org',
		'@type': 'Course',
		name,
		description,
		url: absoluteUrl(path),
		isAccessibleForFree: true,
		provider: {
			'@type': 'Organization',
			name: SITE_NAME,
			sameAs: GITHUB_URL
		}
	};
}
