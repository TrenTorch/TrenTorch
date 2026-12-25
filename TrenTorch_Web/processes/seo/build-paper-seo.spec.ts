import { describe, expect, it } from 'vitest';
import type { Paper, PaperTopic } from '$processes/papers/types';
import {
	buildPaperSeo,
	buildPaperTopicSeo,
	buildPapersIndexSeo,
	parseAuthors
} from './build-paper-seo';
import { toJsonLdScript } from './to-json-ld-script';

function makePaper(overrides: Partial<Paper> = {}): Paper {
	return {
		slug: 'dropout',
		title: 'Dropout',
		authors: 'Geoffrey Hinton, Nitish Srivastava and Ilya Sutskever',
		year: 2012,
		kind: 'foundational',
		summary: 'Dropout randomly removes units during training, which reduces overfitting.',
		arxivId: '1207.0580',
		implementations: [
			{ slug: 'research-dropout-forward', title: 'The Forward Pass', difficulty: 'Beginner' },
			{ slug: 'research-dropout-backward', title: 'The Backward Pass', difficulty: 'Intermediate' }
		],
		topicSlug: 'neural-network-foundations',
		guide: null,
		...overrides
	};
}

const topic = { slug: 'neural-network-foundations', title: 'Neural Network Foundations' };

function guideOf(summary: string): NonNullable<Paper['guide']> {
	return {
		readMinutes: 32,
		level: 'Beginner',
		summary,
		problem: 'p',
		idea: 'i',
		result: 'r',
		prerequisites: [],
		glossary: {
			a: { term: 'Overfitting', abbr: null, definition: 'd', why: null },
			b: { term: 'Stochastic gradient descent', abbr: 'SGD', definition: 'd', why: null }
		},
		symbols: {},
		equations: {},
		sections: []
	};
}

describe('parseAuthors', () => {
	it('splits on commas, "and" and ampersands and trims', () => {
		expect(parseAuthors('A. One, B. Two and C. Three')).toEqual(['A. One', 'B. Two', 'C. Three']);
		expect(parseAuthors('A. One & B. Two')).toEqual(['A. One', 'B. Two']);
	});

	it('skips empty entries and "et al."', () => {
		expect(parseAuthors('A. One, , B. Two, et al.')).toEqual(['A. One', 'B. Two']);
		expect(parseAuthors('Single Author')).toEqual(['Single Author']);
	});
});

describe('buildPaperSeo', () => {
	it('uses the paper title with a descriptive suffix when that stays short', () => {
		const seo = buildPaperSeo(makePaper(), topic);
		expect(seo.title).toBe('Dropout Explained & Implemented | TrenTorch');
	});

	it('leaves a long paper title alone instead of stuffing it', () => {
		const long = 'Improving neural networks by preventing co-adaptation of feature detectors';
		expect(buildPaperSeo(makePaper({ title: long }), topic).title).toBe(`${long} | TrenTorch`);
	});

	it('keeps the description within 160 characters, cut at a word boundary', () => {
		const long = `${'Dropout randomly removes hidden units during training and '.repeat(6)}done.`;
		const seo = buildPaperSeo(makePaper({ guide: guideOf(long), summary: long }), topic);
		expect(seo.description.length).toBeLessThanOrEqual(160);
		expect(seo.description.endsWith('…')).toBe(true);
		expect(seo.description).not.toMatch(/\s…$/);
	});

	it('prefers the guide summary when it fits, else the shorter catalogue summary', () => {
		const fits = buildPaperSeo(makePaper({ guide: guideOf('Guide summary that fits.') }), topic);
		expect(fits.description.startsWith('Guide summary that fits.')).toBe(true);
		const tooLong = guideOf('x '.repeat(150));
		const seo = buildPaperSeo(makePaper({ guide: tooLong }), topic);
		expect(seo.description.startsWith('Dropout randomly removes units')).toBe(true);
	});

	it('adds year, first author and what the page offers to a short summary', () => {
		const seo = buildPaperSeo(makePaper({ summary: 'A short summary.' }), topic);
		expect(seo.description).toBe(
			'A short summary. Geoffrey Hinton et al., 2012. A plain-English walkthrough with Python exercises.'
		);
	});

	it('emits one Google Scholar citation_author per author and the arXiv tags', () => {
		const tags = buildPaperSeo(makePaper(), topic).metaTags;
		const authors = tags.filter((t) => t.name === 'citation_author').map((t) => t.content);
		expect(authors).toEqual(['Geoffrey Hinton', 'Nitish Srivastava', 'Ilya Sutskever']);
		expect(tags).toContainEqual({ name: 'citation_title', content: 'Dropout' });
		expect(tags).toContainEqual({ name: 'citation_publication_date', content: '2012' });
		expect(tags).toContainEqual({ name: 'citation_arxiv_id', content: '1207.0580' });
		expect(tags).toContainEqual({
			name: 'citation_pdf_url',
			content: 'https://arxiv.org/pdf/1207.0580'
		});
		expect(tags).toContainEqual({ property: 'article:published_time', content: '2012' });
		expect(tags.filter((t) => t.property === 'article:author')).toHaveLength(3);
	});

	it('omits the arXiv tags and links when there is no arXiv id', () => {
		const seo = buildPaperSeo(makePaper({ arxivId: '' }), topic);
		expect(seo.metaTags.some((t) => t.name === 'citation_arxiv_id')).toBe(false);
		expect(seo.metaTags.some((t) => t.name === 'citation_pdf_url')).toBe(false);
		const paper = seo.jsonLd[0] as Record<string, unknown>;
		expect(paper.sameAs).toBeUndefined();
		expect(paper.citation).toBeUndefined();
	});

	it('is a ScholarlyArticle and LearningResource with arXiv sameAs/citation and the exercises', () => {
		const seo = buildPaperSeo(makePaper({ guide: guideOf('Guide summary.') }), topic);
		const ld = seo.jsonLd[0] as Record<string, unknown>;
		expect(ld['@type']).toEqual(['ScholarlyArticle', 'LearningResource']);
		expect(ld.headline).toBe('Dropout');
		expect(ld.url).toBe('https://trentorch.com/papers/dropout');
		expect(ld.datePublished).toBe('2012');
		expect(ld.inLanguage).toBe('en');
		expect(ld.isAccessibleForFree).toBe(true);
		expect(ld.learningResourceType).toBe('Interactive paper guide');
		expect(ld.educationalLevel).toBe('Beginner');
		expect(ld.timeRequired).toBe('PT32M');
		expect(ld.sameAs).toBe('https://arxiv.org/abs/1207.0580');
		expect(ld.citation).toBe('https://arxiv.org/abs/1207.0580');
		expect(ld.author).toEqual([
			{ '@type': 'Person', name: 'Geoffrey Hinton' },
			{ '@type': 'Person', name: 'Nitish Srivastava' },
			{ '@type': 'Person', name: 'Ilya Sutskever' }
		]);
		expect(ld.publisher).toMatchObject({ '@type': 'Organization', name: 'TrenTorch' });
		expect(ld.isPartOf).toEqual({
			'@type': 'CollectionPage',
			name: 'Neural Network Foundations',
			url: 'https://trentorch.com/papers/neural-network-foundations'
		});
		expect(ld.hasPart).toEqual([
			{
				'@type': 'LearningResource',
				name: 'The Forward Pass',
				url: 'https://trentorch.com/ide/research-dropout-forward',
				educationalLevel: 'Beginner',
				learningResourceType: 'Practice problem'
			},
			{
				'@type': 'LearningResource',
				name: 'The Backward Pass',
				url: 'https://trentorch.com/ide/research-dropout-backward',
				educationalLevel: 'Intermediate',
				learningResourceType: 'Practice problem'
			}
		]);
	});

	it('leaves timeRequired out when the paper has no guide', () => {
		const ld = buildPaperSeo(makePaper(), topic).jsonLd[0] as Record<string, unknown>;
		expect(ld.timeRequired).toBeUndefined();
	});

	it('builds the breadcrumb Home > Research Papers > Topic > Paper', () => {
		const crumbs = buildPaperSeo(makePaper(), topic).jsonLd[1] as {
			'@type': string;
			itemListElement: { position: number; name: string; item: string }[];
		};
		expect(crumbs['@type']).toBe('BreadcrumbList');
		expect(crumbs.itemListElement.map((i) => [i.position, i.name, i.item])).toEqual([
			[1, 'Home', 'https://trentorch.com/'],
			[2, 'Research Papers', 'https://trentorch.com/papers'],
			[3, 'Neural Network Foundations', 'https://trentorch.com/papers/neural-network-foundations'],
			[4, 'Dropout', 'https://trentorch.com/papers/dropout']
		]);
	});

	it('draws keywords from the topic, kind, level and glossary, de-duplicated and capped', () => {
		const seo = buildPaperSeo(makePaper({ guide: guideOf('Guide summary.') }), topic);
		expect(seo.keywords).toContain('Neural Network Foundations');
		expect(seo.keywords).toContain('foundational paper');
		expect(seo.keywords).toContain('Overfitting');
		expect(seo.keywords).toContain('SGD');
		expect(new Set(seo.keywords.map((k) => k.toLowerCase())).size).toBe(seo.keywords.length);
		expect(seo.keywords.length).toBeLessThanOrEqual(12);
	});

	it('keeps "</script>" in a title from closing the JSON-LD script', () => {
		const seo = buildPaperSeo(makePaper({ title: 'Evil </script><b>x</b>' }), topic);
		for (const node of seo.jsonLd) {
			const script = toJsonLdScript(node);
			expect(
				script.slice('<script type="application/ld+json">'.length, -'</script>'.length)
			).not.toContain('<');
			expect(script.match(/<\/script>/g)).toHaveLength(1);
		}
	});
});

describe('buildPaperTopicSeo', () => {
	const makeTopic = (): PaperTopic => ({
		slug: 'neural-network-foundations',
		title: 'Neural Network Foundations',
		description: 'Dropout, initialisation and normalisation.',
		caption: null,
		papers: [makePaper(), makePaper({ slug: 'batchnorm', title: 'Batch Normalization' })]
	});

	it('has a short title and a description within 160 characters', () => {
		const seo = buildPaperTopicSeo(makeTopic());
		expect(seo.title).toBe('Neural Network Foundations: research papers | TrenTorch');
		expect(seo.description.length).toBeLessThanOrEqual(160);
		expect(seo.description).toContain('2 papers');
	});

	it('is a CollectionPage whose mainEntity lists every paper in order', () => {
		const [collection, crumbs] = buildPaperTopicSeo(makeTopic()).jsonLd as [
			{
				'@type': string;
				mainEntity: { '@type': string; numberOfItems: number; itemListElement: unknown[] };
			},
			{ '@type': string; itemListElement: unknown[] }
		];
		expect(collection['@type']).toBe('CollectionPage');
		expect(collection.mainEntity['@type']).toBe('ItemList');
		expect(collection.mainEntity.numberOfItems).toBe(2);
		expect(collection.mainEntity.itemListElement).toEqual([
			{
				'@type': 'ListItem',
				position: 1,
				name: 'Dropout',
				url: 'https://trentorch.com/papers/dropout',
				description: 'Dropout randomly removes units during training, which reduces overfitting.'
			},
			{
				'@type': 'ListItem',
				position: 2,
				name: 'Batch Normalization',
				url: 'https://trentorch.com/papers/batchnorm',
				description: 'Dropout randomly removes units during training, which reduces overfitting.'
			}
		]);
		expect(crumbs['@type']).toBe('BreadcrumbList');
		expect(crumbs.itemListElement).toHaveLength(3);
	});
});

describe('buildPapersIndexSeo', () => {
	it('counts topics and papers in the description and lists the topics', () => {
		const topics: PaperTopic[] = [
			{
				slug: 'a',
				title: 'Topic A',
				description: 'About A.',
				caption: null,
				papers: [makePaper()]
			},
			{
				slug: 'b',
				title: 'Topic B',
				description: 'About B.',
				caption: null,
				papers: [makePaper({ slug: 'x' }), makePaper({ slug: 'y' })]
			}
		];
		const seo = buildPapersIndexSeo(topics);
		expect(seo.description).toContain('3 landmark');
		expect(seo.description).toContain('2 topics');
		expect(seo.description.length).toBeLessThanOrEqual(160);
		const types = (seo.jsonLd as { '@type': string }[]).map((n) => n['@type']);
		expect(types).toEqual(['BreadcrumbList', 'Course', 'CollectionPage']);
		const collection = seo.jsonLd[2] as { mainEntity: { itemListElement: { url: string }[] } };
		expect(collection.mainEntity.itemListElement.map((i) => i.url)).toEqual([
			'https://trentorch.com/papers/a',
			'https://trentorch.com/papers/b'
		]);
	});
});
