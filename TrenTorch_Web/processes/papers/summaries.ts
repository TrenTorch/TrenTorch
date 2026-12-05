// Slimmed-down views of the papers for the list pages, so a guide's full text is not shipped
// to a page that only shows a title and a level.
import type { GuideLevel, Paper, PaperKind, PaperTopic } from './types';

const ORDER: GuideLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

export interface PaperRow {
	slug: string;
	title: string;
	authors: string;
	year: number;
	kind: PaperKind;
	level: GuideLevel;
	readMinutes: number | null;
	exerciseSlugs: string[];
}

export interface TopicSummary {
	slug: string;
	title: string;
	description: string;
	caption: string | null;
	papers: PaperRow[];
}

/** The guide's level if there is one, otherwise the easiest exercise's difficulty. */
export function paperLevel(paper: Paper): GuideLevel {
	if (paper.guide?.level) return paper.guide.level;
	const ranks = paper.implementations.map((impl) => ORDER.indexOf(impl.difficulty));
	return ORDER[Math.min(...ranks)] ?? 'Beginner';
}

export function paperRow(paper: Paper): PaperRow {
	return {
		slug: paper.slug,
		title: paper.title,
		authors: paper.authors,
		year: paper.year,
		kind: paper.kind,
		level: paperLevel(paper),
		readMinutes: paper.guide?.readMinutes ?? null,
		exerciseSlugs: paper.implementations.map((impl) => impl.slug)
	};
}

export function topicSummary(topic: PaperTopic): TopicSummary {
	return {
		slug: topic.slug,
		title: topic.title,
		description: topic.description,
		caption: topic.caption,
		papers: topic.papers.map(paperRow)
	};
}
