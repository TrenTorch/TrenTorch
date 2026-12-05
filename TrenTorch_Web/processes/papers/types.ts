export type PaperKind = 'foundational' | 'breakthrough';

export interface PaperImplementation {
	slug: string;
	title: string;
	difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
}

export type GuideLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export interface GuidePrerequisite {
	id: string;
	title: string;
	revision: string;
	context: string | null;
	sectionId: string | null;
}

export interface GuideTerm {
	term: string;
	abbr: string | null;
	definition: string;
	why: string | null;
}

export interface GuideSymbol {
	name: string;
	tex: string;
	meaning: string;
	shape: string;
	analogy: string;
}

export interface GuideEquation {
	number: number;
	caption: string;
	tex: string;
	plain: string;
	symbols: string[];
	inPaper: string;
}

export interface GuideSection {
	id: string;
	title: string;
	paragraphs: string[];
	equation: string | null;
	callout: string | null;
}

/** The optional guide.json next to a paper's meta.json. */
export interface PaperGuide {
	readMinutes: number | null;
	level: GuideLevel | null;
	summary: string;
	problem: string;
	idea: string;
	result: string;
	prerequisites: GuidePrerequisite[];
	glossary: Record<string, GuideTerm>;
	symbols: Record<string, GuideSymbol>;
	equations: Record<string, GuideEquation>;
	sections: GuideSection[];
}

export interface Paper {
	slug: string;
	title: string;
	authors: string;
	year: number;
	kind: PaperKind;
	summary: string;
	arxivId: string;
	implementations: PaperImplementation[];
	/** Slug of the topic this paper sits in. */
	topicSlug: string;
	guide: PaperGuide | null;
}

export interface PaperTopic {
	slug: string;
	title: string;
	description: string;
	caption: string | null;
	papers: Paper[];
}
