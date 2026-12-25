import { potdEntries } from '$data/potd';
import { questionsById, type GeneratedQuestion } from '$processes/ide-content/curriculum-index';
import { absoluteUrl } from './absolute-url';
import { buildBreadcrumbJsonLd } from './build-breadcrumb-json-ld';
import { buildTitle } from './build-title';
import { extractPlainText, leadingSentences } from './extract-plain-text';
import { latestLiveDate } from './latest-live-date';
import { detectLanguages, resolveQuestionContext, type QuestionContext } from './question-context';
import { cleanKeywords, organizationNode } from './seo-nodes';
import { SITE_NAME } from './site';
import { questionTheoryRef } from './theory-ref';
import { truncate } from './truncate';
import { withSiteName } from './with-site-name';

export interface QuestionSeo {
	title: string;
	description: string;
	path: string;
	// False for a slug that is in the curriculum list but has no authored
	// content yet: that page renders a "not published yet" state, which
	// would count as a thin, near-duplicate page if indexed.
	indexable: boolean;
	jsonLd: object[];
	imageAlt?: string;
	keywords?: string[];
}

const DESCRIPTION_MAX = 160;
// A longer title would leave too little of the description for the statement itself.
const MAX_NAMED_TITLE = 50;

/**
 * Whether /ide/<slug> belongs in search results and the sitemap: it has authored content and is not a
 * Problem of the Day scheduled for a future date (kept out of search until a build on or after that
 * date, so it is not surfaced before its day).
 */
export function isQuestionIndexable(slug: string, today: string = latestLiveDate()): boolean {
	if (!questionsById.has(slug)) return false;
	return !potdEntries.some((entry) => entry.questionId === slug && entry.date > today);
}

/** Where a question lives for titles and descriptions: SQL problems say SQL, not the subject they sit in. */
function questionLabel(context: QuestionContext, languages: string[]): string {
	return languages[0] === 'SQL' ? 'SQL' : context.label;
}

function languageText(languages: string[]): { long: string; short: string } {
	if (languages.length === 1) return { long: languages[0], short: languages[0] };
	return {
		long: `${languages.slice(0, -1).join(', ')} or ${languages[languages.length - 1]}`,
		short: `${languages.length} languages`
	};
}

/**
 * A description in the searcher's terms: the opening sentence(s) of the problem statement, then what
 * kind of problem it is and in which language, as much of that as fits 160 characters.
 */
function buildDescription(
	question: GeneratedQuestion,
	context: QuestionContext,
	languages: string[]
): string {
	const level = question.difficulty;
	const lang = languageText(languages);
	const label = questionLabel(context, languages);
	const kind = `${level} ${label} problem`;
	const inLang = label === lang.long ? '' : ` in ${lang.long}`;
	const tails = [
		`${kind}${inLang}. Free, runs in your browser.`,
		`${kind}${inLang}.`,
		`${level} problem in ${lang.short}.`
	];
	const prose = extractPlainText(question.statementMarkdown);
	// Statements often open on a fragment shared with their neighbours ("nums is sorted ..."), so the
	// title leads: it is what makes the description specific to this problem.
	const named =
		question.title.length > MAX_NAMED_TITLE ||
		prose.toLowerCase().includes(question.title.toLowerCase())
			? ''
			: `${question.title}: `;
	for (const prefix of named ? [named, ''] : ['']) {
		for (const tail of tails) {
			const lead = leadingSentences(prose, DESCRIPTION_MAX - tail.length - prefix.length - 1);
			if (lead) return `${prefix}${lead} ${tail}`;
		}
	}
	// No whole sentence fits beside any tail: the statement's opening, cut at a word boundary, says more
	// than a fragment followed by a label.
	if (prose) return truncate(`${named}${prose}`, DESCRIPTION_MAX);
	return truncate(
		`${question.title}: a ${level.toLowerCase()} ${label} practice problem in ${lang.long}. Write it and run the tests in your browser, free.`,
		DESCRIPTION_MAX
	);
}

export function buildQuestionSeo(slug: string, today: string = latestLiveDate()): QuestionSeo {
	const path = `/ide/${slug}`;
	const authored = questionsById.get(slug);

	if (!authored) {
		return {
			title: withSiteName('Question not published yet'),
			description: `This ${SITE_NAME} question is not published yet.`,
			path,
			indexable: false,
			jsonLd: []
		};
	}

	const context = resolveQuestionContext(authored);
	const languages = detectLanguages(authored);
	const label = questionLabel(context, languages);
	const description = buildDescription(authored, context, languages);
	const keywords = cleanKeywords([
		...authored.tags,
		label,
		authored.track.replace(/-/g, ' '),
		...(languages.length === 1 ? languages : [])
	]);
	const theory = questionTheoryRef(authored);
	const references = (authored.references ?? []).filter((ref) => ref.url);

	const resource = {
		'@context': 'https://schema.org',
		'@type': 'LearningResource',
		'@id': `${absoluteUrl(path)}#resource`,
		name: authored.title,
		description,
		url: absoluteUrl(path),
		inLanguage: 'en',
		isAccessibleForFree: true,
		educationalLevel: authored.difficulty,
		learningResourceType: 'Practice problem',
		educationalUse: 'Practice',
		interactivityType: 'active',
		programmingLanguage: languages.length === 1 ? languages[0] : languages,
		...(keywords.length > 0 && { about: keywords, keywords: keywords.join(', ') }),
		provider: organizationNode(),
		publisher: organizationNode(),
		isPartOf: {
			'@type': context.parent.type,
			name: context.parent.name,
			url: absoluteUrl(context.parent.path),
			provider: organizationNode()
		},
		...(theory && {
			isBasedOn: { '@type': 'LearningResource', name: theory.name, url: absoluteUrl(theory.path) }
		}),
		...(references.length > 0 && {
			citation: references.map((ref) => ({
				'@type': 'CreativeWork',
				name: ref.title,
				url: ref.url
			}))
		})
	};

	return {
		title: buildTitle(authored.title, [` — ${label} Practice Problem`, ` — ${label} Problem`]),
		description,
		path,
		indexable: isQuestionIndexable(slug, today),
		imageAlt: `${authored.title}: a ${label} practice problem on ${SITE_NAME}`,
		keywords,
		jsonLd: [resource, buildBreadcrumbJsonLd([...context.trail, { name: authored.title, path }])]
	};
}
