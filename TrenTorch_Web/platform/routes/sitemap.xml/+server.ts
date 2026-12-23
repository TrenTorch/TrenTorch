import { listCudaChapters } from '$processes/cuda/read-course';
import { listAllAisysChapters } from '$processes/aisys-theory/read-theory';
import { listInferenceChapters } from '$processes/inference/read-theory';
import { readBlogPosts } from '$processes/blogs/read-blogs';
import { readPaperTopics } from '$processes/papers/read-papers';
import { buildSitemap } from '$processes/seo/build-sitemap';
import { AI_SYSTEMS_META } from '../../lib/curriculum';
import type { RequestHandler } from './$types';

export const prerender = true;

// Every public page that is real content. Account, IDE and other signed-in pages are left out on purpose.
export const GET: RequestHandler = () => {
	const topics = readPaperTopics();
	const paths = [
		'/',
		'/modules',
		'/modules/aisys',
		'/modules/inference',
		'/modules/gpu',
		'/modules/gpu/glossary',
		'/modules/software',
		'/problemset',
		'/papers',
		'/potd',
		'/blogs',
		'/contact',
		...AI_SYSTEMS_META.map((m) => `/modules/aisys/${m.slug}`),
		...listCudaChapters().map((c) => `/modules/gpu/theory/${c.step}`),
		...listInferenceChapters().map((c) => `/modules/inference/theory/${c.step}`),
		...listAllAisysChapters().map((c) => `/modules/aisys/${c.subject}/theory/${c.step}`),
		...topics.flatMap((t) => [`/papers/${t.slug}`, ...t.papers.map((p) => `/papers/${p.slug}`)]),
		...readBlogPosts().map((p) => `/blogs/${p.slug}`)
	];
	return new Response(buildSitemap(paths), {
		headers: { 'Content-Type': 'application/xml; charset=utf-8' }
	});
};
