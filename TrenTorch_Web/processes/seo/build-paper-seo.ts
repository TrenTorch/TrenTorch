import type { Paper, PaperTopic } from '$processes/papers/types';
import { paperLevel } from '$processes/papers/summaries';
import { absoluteUrl } from './absolute-url';
import { buildBreadcrumbJsonLd } from './build-breadcrumb-json-ld';
import { buildCourseJsonLd } from './build-course-json-ld';
import { buildTitle } from './build-title';
import { dedupeKeywords, organizationNode } from './seo-nodes';
import { truncate } from './truncate';
import { withSiteName } from './with-site-name';

export interface MetaTag {
	name?: string;
	property?: string;
	content: string;
}

export interface PaperSeo {
	title: string;
	description: string;
	path: string;
	imageAlt: string;
	keywords: string[];
	metaTags: MetaTag[];
	jsonLd: object[];
}

const DESCRIPTION_MAX = 160;
const KEYWORDS_MAX = 12;

/** "A, B, C and D" or "A & B" as one name each. Empty entries and "et al." are dropped. */
export function parseAuthors(authors: string): string[] {
	return authors
		.split(/\s*(?:,|;|&|\band\b)\s*/i)
		.map((name) => name.trim())
		.filter((name) => name !== '' && !/^et\.? al\.?$/i.test(name));
}

const arxivAbs = (id: string) => `https://arxiv.org/abs/${id}`;
const arxivPdf = (id: string) => `https://arxiv.org/pdf/${id}`;

/**
 * The paper's own one-line summary, kept within the description limit: the guide's when it fits, else
 * the shorter catalogue summary, else the guide's cut at a word boundary. Short summaries get the year,
 * the first author and what the page offers as long as that stays within 160 characters.
 */
function paperDescription(
	paper: Paper,
	firstAuthor: string | undefined,
	multiple: boolean
): string {
	const candidates = [paper.guide?.summary, paper.summary].filter((text): text is string => !!text);
	const base = candidates.find((text) => text.length <= DESCRIPTION_MAX) ?? candidates[0];
	if (base.length > DESCRIPTION_MAX) return truncate(base, DESCRIPTION_MAX);
	const by = firstAuthor ? `${firstAuthor}${multiple ? ' et al.' : ''}, ` : '';
	const tails = [
		`${by}${paper.year}. A plain-English walkthrough with Python exercises.`,
		`${by}${paper.year}. Plain-English guide plus Python exercises.`,
		`${paper.year} paper. Plain-English guide and Python exercises.`
	];
	const tail = tails.find((t) => base.length + 1 + t.length <= DESCRIPTION_MAX);
	return tail ? `${base} ${tail}` : base;
}

export function buildPaperSeo(paper: Paper, topic: Pick<PaperTopic, 'slug' | 'title'>): PaperSeo {
	const path = `/papers/${paper.slug}`;
	const authors = parseAuthors(paper.authors);
	const description = paperDescription(paper, authors[0], authors.length > 1);
	const level = paperLevel(paper);
	const glossary = Object.values(paper.guide?.glossary ?? {});
	const keywords = dedupeKeywords(
		[
			topic.title,
			`${paper.kind} paper`,
			`${level.toLowerCase()} level`,
			'research paper',
			...glossary.flatMap((term) => [term.term, term.abbr ?? undefined])
		],
		KEYWORDS_MAX
	);
	const readMinutes = paper.guide?.readMinutes;

	const metaTags: MetaTag[] = [
		{ name: 'citation_title', content: paper.title },
		...authors.map((name) => ({ name: 'citation_author', content: name })),
		{ name: 'citation_publication_date', content: String(paper.year) },
		...(paper.arxivId
			? [
					{ name: 'citation_arxiv_id', content: paper.arxivId },
					{ name: 'citation_pdf_url', content: arxivPdf(paper.arxivId) }
				]
			: []),
		{ property: 'article:published_time', content: String(paper.year) },
		...authors.map((name) => ({ property: 'article:author', content: name }))
	];

	const resource = {
		'@context': 'https://schema.org',
		'@type': ['ScholarlyArticle', 'LearningResource'],
		'@id': `${absoluteUrl(path)}#resource`,
		headline: paper.title,
		name: paper.title,
		description,
		url: absoluteUrl(path),
		inLanguage: 'en',
		isAccessibleForFree: true,
		datePublished: String(paper.year),
		author: authors.map((name) => ({ '@type': 'Person', name })),
		publisher: organizationNode(),
		provider: organizationNode(),
		educationalLevel: level,
		learningResourceType: 'Interactive paper guide',
		educationalUse: 'Practice',
		interactivityType: 'active',
		...(readMinutes ? { timeRequired: `PT${Math.round(readMinutes)}M` } : {}),
		isPartOf: {
			'@type': 'CollectionPage',
			name: topic.title,
			url: absoluteUrl(`/papers/${topic.slug}`)
		},
		about: keywords,
		keywords: keywords.join(', '),
		...(paper.arxivId
			? { sameAs: arxivAbs(paper.arxivId), citation: arxivAbs(paper.arxivId) }
			: {}),
		hasPart: paper.implementations.map((impl) => ({
			'@type': 'LearningResource',
			name: impl.title,
			url: absoluteUrl(`/ide/${impl.slug}`),
			educationalLevel: impl.difficulty,
			learningResourceType: 'Practice problem'
		}))
	};

	return {
		title: buildTitle(paper.title, [' Explained & Implemented', ` (${paper.year}) Explained`]),
		description,
		path,
		imageAlt: `${paper.title}: a plain-English guide and Python exercises on TrenTorch`,
		keywords,
		metaTags,
		jsonLd: [
			resource,
			buildBreadcrumbJsonLd([
				{ name: 'Home', path: '/' },
				{ name: 'Research Papers', path: '/papers' },
				{ name: topic.title, path: `/papers/${topic.slug}` },
				{ name: paper.title, path }
			])
		]
	};
}

export function buildPaperTopicSeo(topic: PaperTopic): PaperSeo {
	const path = `/papers/${topic.slug}`;
	const count = topic.papers.length;
	const tails = [
		`${count} papers explained in plain English, each with Python exercises.`,
		`${count} papers, each with Python exercises.`
	];
	const base = topic.description;
	const tail = tails.find((t) => base.length + 1 + t.length <= DESCRIPTION_MAX);
	const description = tail ? `${base} ${tail}` : truncate(base, DESCRIPTION_MAX);
	const keywords = dedupeKeywords(
		[topic.title, 'research papers', ...topic.papers.map((p) => p.title)],
		KEYWORDS_MAX
	);

	return {
		title: buildTitle(topic.title, [
			' — Research Papers Explained & Implemented',
			' — Research Papers Explained',
			': research papers'
		]),
		description,
		path,
		imageAlt: `${topic.title}: research papers explained on TrenTorch`,
		keywords,
		metaTags: [],
		jsonLd: [
			{
				'@context': 'https://schema.org',
				'@type': 'CollectionPage',
				'@id': `${absoluteUrl(path)}#collection`,
				name: topic.title,
				description,
				url: absoluteUrl(path),
				inLanguage: 'en',
				isAccessibleForFree: true,
				publisher: organizationNode(),
				isPartOf: {
					'@type': 'CollectionPage',
					name: 'Research Papers',
					url: absoluteUrl('/papers')
				},
				mainEntity: {
					'@type': 'ItemList',
					numberOfItems: count,
					itemListElement: topic.papers.map((paper, index) => ({
						'@type': 'ListItem',
						position: index + 1,
						name: paper.title,
						url: absoluteUrl(`/papers/${paper.slug}`),
						description: truncate(paper.summary, DESCRIPTION_MAX)
					}))
				}
			},
			buildBreadcrumbJsonLd([
				{ name: 'Home', path: '/' },
				{ name: 'Research Papers', path: '/papers' },
				{ name: topic.title, path }
			])
		]
	};
}

export function buildPapersIndexSeo(topics: readonly PaperTopic[]): PaperSeo {
	const total = topics.reduce((sum, topic) => sum + topic.papers.length, 0);
	const description = truncate(
		`Read ${total} landmark ML research papers in plain English, then code the core idea in Python. ${topics.length} topics, from transformers to RL. Free.`,
		DESCRIPTION_MAX
	);
	const path = '/papers';
	return {
		title: withSiteName(`${total} Research Papers Explained & Implemented`),
		description,
		path,
		imageAlt: 'TrenTorch research papers: plain-English guides and Python exercises',
		keywords: dedupeKeywords([
			'research papers',
			'machine learning papers',
			...topics.map((t) => t.title)
		]),
		metaTags: [],
		jsonLd: [
			buildBreadcrumbJsonLd([
				{ name: 'Home', path: '/' },
				{ name: 'Curriculum', path: '/modules' },
				{ name: 'Research Papers', path }
			]),
			buildCourseJsonLd('Research Papers', description, path),
			{
				'@context': 'https://schema.org',
				'@type': 'CollectionPage',
				'@id': `${absoluteUrl(path)}#collection`,
				name: 'Research Papers',
				description,
				url: absoluteUrl(path),
				inLanguage: 'en',
				mainEntity: {
					'@type': 'ItemList',
					numberOfItems: topics.length,
					itemListElement: topics.map((topic, index) => ({
						'@type': 'ListItem',
						position: index + 1,
						name: topic.title,
						url: absoluteUrl(`/papers/${topic.slug}`),
						description: truncate(topic.description, DESCRIPTION_MAX)
					}))
				}
			}
		]
	};
}
