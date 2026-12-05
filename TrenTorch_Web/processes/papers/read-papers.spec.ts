import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderGuide } from './render-guide';
import { PAPERS_DIR, readPaperTopics, readPapers } from './read-papers';

const paperMeta = (overrides: Record<string, unknown> = {}) => ({
	title: 'Dropout',
	paper: {
		title: 'Improving neural networks by preventing co-adaptation of feature detectors',
		authors: 'G. Hinton',
		year: 2012,
		kind: 'foundational',
		summary: 'Randomly drop units.',
		arxivId: '1207.0580',
		...overrides
	}
});

const readme = (name: string, title: string, difficulty = 'Beginner') =>
	`---\nname: ${name}\ntitle: '${title}'\ntags: [research-papers]\ndifficulty: ${difficulty}\n---\n\n## Statement\n`;

interface PaperSpec {
	folder: string;
	meta?: object;
	guide?: object;
	exercises?: { folder: string; readme: string }[];
}

let dirs: string[] = [];
afterEach(() => {
	for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
	dirs = [];
});

// Builds a throw-away copy of the papers folder layout.
function build(topics: { folder: string; meta?: object; papers: PaperSpec[] }[]): string {
	const base = mkdtempSync(join(tmpdir(), 'papers-'));
	dirs.push(base);
	const root = join(base, PAPERS_DIR);
	mkdirSync(root, { recursive: true });
	for (const topic of topics) {
		const topicDir = join(root, topic.folder);
		mkdirSync(topicDir, { recursive: true });
		writeFileSync(
			join(topicDir, 'meta.json'),
			JSON.stringify(topic.meta ?? { title: 'Topic', description: 'A topic.' })
		);
		for (const paper of topic.papers) {
			const paperDir = join(topicDir, paper.folder);
			mkdirSync(paperDir, { recursive: true });
			writeFileSync(join(paperDir, 'meta.json'), JSON.stringify(paper.meta ?? paperMeta()));
			if (paper.guide) writeFileSync(join(paperDir, 'guide.json'), JSON.stringify(paper.guide));
			for (const ex of paper.exercises ?? [
				{
					folder: '01-forward',
					readme: readme('research-dropout-forward', 'Dropout: The Forward Pass')
				}
			]) {
				mkdirSync(join(paperDir, ex.folder), { recursive: true });
				writeFileSync(join(paperDir, ex.folder, 'README.md'), ex.readme);
			}
		}
	}
	return base;
}

describe('readPaperTopics', () => {
	it('reads topics, papers and exercises from the folders, in folder order', () => {
		const base = build([
			{
				folder: '01-second',
				meta: { title: 'Second', description: 'b' },
				papers: [
					{
						folder: '01-x',
						meta: paperMeta({ arxivId: '1111.1111' }),
						exercises: [{ folder: '01-a', readme: readme('ex-x', 'X: Thing') }]
					}
				]
			},
			{
				folder: '00-first',
				meta: { title: 'First', description: 'a' },
				papers: [
					{ folder: '02-dropout' },
					{
						folder: '01-adam',
						meta: paperMeta({ arxivId: '1412.6980' }),
						exercises: [
							{ folder: '02-b', readme: readme('ex-adam-b', 'Adam: Second', 'Advanced') },
							{ folder: '01-a', readme: readme('ex-adam-a', 'Adam: First') }
						]
					}
				]
			}
		]);
		const topics = readPaperTopics(base);
		expect(topics.map((t) => t.slug)).toEqual(['first', 'second']);
		expect(topics[0].papers.map((p) => p.slug)).toEqual(['adam', 'dropout']);
		expect(topics[0].papers[0].implementations).toEqual([
			{ slug: 'ex-adam-a', title: 'First', difficulty: 'Beginner' },
			{ slug: 'ex-adam-b', title: 'Second', difficulty: 'Advanced' }
		]);
	});

	it('lets a paper keep a slug that differs from its folder name', () => {
		const base = build([
			{
				folder: '00-t',
				papers: [{ folder: '01-folder-name', meta: paperMeta({ slug: 'url-name' }) }]
			}
		]);
		expect(readPapers(base).map((p) => p.slug)).toEqual(['url-name']);
	});

	it('skips an empty topic folder', () => {
		const base = build([{ folder: '00-empty', papers: [] }]);
		expect(readPaperTopics(base)).toEqual([]);
	});

	it.each([
		['a missing field', { summary: '' }, /"summary"/],
		['an unknown kind', { kind: 'famous' }, /"kind"/],
		['a non-numeric year', { year: '2012' }, /"year"/],
		['an arXiv id with a prefix', { arxivId: 'arXiv:1207.0580' }, /"arxivId"/],
		['a bad slug', { slug: 'Not A Slug' }, /slug/]
	])('rejects %s with a message that names the file', (_label, bad, message) => {
		const base = build([{ folder: '00-t', papers: [{ folder: '01-p', meta: paperMeta(bad) }] }]);
		expect(() => readPaperTopics(base)).toThrow(message);
		expect(() => readPaperTopics(base)).toThrow(/meta\.json/);
	});

	it('rejects a paper with no exercises', () => {
		const base = build([{ folder: '00-t', papers: [{ folder: '01-p', exercises: [] }] }]);
		expect(() => readPaperTopics(base)).toThrow(/no exercise folders/);
	});

	it('rejects an exercise with an unknown difficulty', () => {
		const base = build([
			{
				folder: '00-t',
				papers: [
					{ folder: '01-p', exercises: [{ folder: '01-a', readme: readme('ex', 'T', 'Hard') }] }
				]
			}
		]);
		expect(() => readPaperTopics(base)).toThrow(/difficulty/);
	});

	it('rejects duplicate paper slugs and duplicate exercise names', () => {
		const dupPaper = build([
			{
				folder: '00-t',
				papers: [{ folder: '01-same' }, { folder: '02-other', meta: paperMeta({ slug: 'same' }) }]
			}
		]);
		expect(() => readPaperTopics(dupPaper)).toThrow(/Paper slug "same"/);
		const dupExercise = build([
			{ folder: '00-t', papers: [{ folder: '01-a' }, { folder: '02-b' }] }
		]);
		expect(() => readPaperTopics(dupExercise)).toThrow(/Exercise name "research-dropout-forward"/);
	});

	it('tells the author when a meta.json is missing', () => {
		const base = build([{ folder: '00-t', papers: [{ folder: '01-p' }] }]);
		rmSync(join(base, PAPERS_DIR, '00-t', '01-p', 'meta.json'));
		expect(() => readPaperTopics(base)).toThrow(/Missing .*meta\.json/);
	});
});

const richSection = {
	id: 'rich',
	title: 'Rich',
	ref: '§3.2',
	depth: 2,
	simple: 'Gist.',
	blocks: [
		{ type: 'p', text: 'A {{term|word}}.' },
		{ type: 'eq', id: 'eq' },
		{ type: 'list', ordered: true, items: ['one $p$', 'two'] },
		{ type: 'table', caption: 'Cap', head: ['a', 'b'], rows: [['1', '{{term}}']] },
		{ type: 'example', title: 'T', steps: ['s1', 's2'] },
		{ type: 'callout', kind: 'intuition', text: 'i' },
		{ type: 'figure', caption: 'Figure 1', text: 'desc' }
	]
};

const guide = (overrides: Record<string, unknown> = {}) => ({
	readMinutes: 10,
	level: 'Beginner',
	summary: 'One sentence.',
	problem: 'p',
	idea: 'i',
	result: 'r',
	prerequisites: [{ id: 'coin', title: 'Coin', revision: 'Two. Sentences.' }],
	glossary: { term: { term: 'Term', abbr: null, definition: 'A word.', why: null } },
	symbols: { p: { name: 'p', tex: 'p', meaning: 'm', shape: 'scalar', analogy: 'a' } },
	equations: {
		eq: { number: 1, caption: 'Cap', tex: 'p', plain: 'x', symbols: ['p'], inPaper: 'y' }
	},
	sections: [
		{
			id: 'one',
			title: 'One',
			paragraphs: ['A {{term|word}} here.'],
			equation: 'eq',
			callout: null
		}
	],
	...overrides
});

describe('guide.json', () => {
	const one = (g: object) => build([{ folder: '00-t', papers: [{ folder: '01-p', guide: g }] }]);

	it('is optional, and parsed when present', () => {
		const plain = readPapers(build([{ folder: '00-t', papers: [{ folder: '01-p' }] }]));
		expect(plain[0].guide).toBeNull();
		expect(plain[0].topicSlug).toBe('t');
		const [paper] = readPapers(one(guide()));
		expect(paper.guide?.sections[0].blocks).toEqual([
			{ type: 'p', text: 'A {{term|word}} here.' },
			{ type: 'eq', id: 'eq' }
		]);
		expect(paper.guide?.level).toBe('Beginner');
	});

	it('normalises the old shape: paragraphs, then equation, then callout as a tip', () => {
		const [paper] = readPapers(
			one(
				guide({
					sections: [{ id: 'a', title: 'A', paragraphs: ['x', 'y'], equation: 'eq', callout: 'c' }]
				})
			)
		);
		const [section] = paper.guide!.sections;
		expect(section).toMatchObject({ depth: 1, ref: null, simple: null });
		expect(section.blocks.map((b) => b.type)).toEqual(['p', 'p', 'eq', 'callout']);
		expect(section.blocks[3]).toEqual({ type: 'callout', kind: 'tip', text: 'c' });
	});

	it('parses the new block shape', () => {
		const [paper] = readPapers(one(guide({ sections: [richSection] })));
		const [section] = paper.guide!.sections;
		expect(section).toMatchObject({ ref: '§3.2', depth: 2, simple: 'Gist.' });
		expect(section.blocks.map((b) => b.type)).toEqual([
			'p',
			'eq',
			'list',
			'table',
			'example',
			'callout',
			'figure'
		]);
	});

	const sectionWith = (patch: Record<string, unknown>) =>
		guide({ sections: [{ ...richSection, ...patch }] });
	const withBlock = (block: object) => sectionWith({ blocks: [block] });

	it.each([
		['an unknown block type', withBlock({ type: 'video' }), /\.type" must be one of/],
		['a missing eq id', withBlock({ type: 'eq', id: 'nope' }), /equation "nope"/],
		[
			'a bad table row length',
			withBlock({ type: 'table', head: ['a', 'b'], rows: [['1']] }),
			/rows\[0\]" has 1 cells/
		],
		[
			'an unknown term in a list item',
			withBlock({ type: 'list', items: ['ok', '{{nope}}'] }),
			/term "nope"/
		],
		[
			'an unknown term in a table cell',
			withBlock({ type: 'table', head: ['a'], rows: [['{{nope}}']] }),
			/term "nope"/
		],
		[
			'an unknown term in an example step',
			withBlock({ type: 'example', title: 't', steps: ['{{nope}}'] }),
			/term "nope"/
		],
		['an unknown term in simple', sectionWith({ simple: '{{nope}}' }), /term "nope"/],
		['blocks and paragraphs together', sectionWith({ paragraphs: ['x'] }), /use one shape/],
		['empty blocks', sectionWith({ blocks: [] }), /empty "blocks"/],
		['a bad depth', sectionWith({ depth: 3 }), /\.depth" must be 1 or 2/],
		[
			'a bad callout kind',
			withBlock({ type: 'callout', kind: 'danger', text: 'x' }),
			/\.kind" must be one of/
		],
		['an empty ref', sectionWith({ ref: '' }), /\.ref"/]
	])('rejects %s', (_label, bad, message) => {
		const base = one(bad);
		expect(() => readPapers(base)).toThrow(message);
		expect(() => readPapers(base)).toThrow(/guide\.json/);
	});

	it.each([
		[
			'a term missing from the glossary',
			{ sections: [{ id: 'a', title: 'A', paragraphs: ['{{nope}}'], equation: null }] },
			/term "nope"/
		],
		[
			'an equation that does not exist',
			{ sections: [{ id: 'a', title: 'A', paragraphs: ['x'], equation: 'zzz' }] },
			/equation "zzz"/
		],
		[
			'a symbol that does not exist',
			{
				equations: {
					eq: { number: 1, caption: 'c', tex: 'p', plain: 'x', symbols: ['q'], inPaper: 'y' }
				}
			},
			/symbol "q"/
		],
		['a bad level', { level: 'Expert' }, /"level"/],
		[
			'duplicate section ids',
			{
				sections: [
					{ id: 'a', title: 'A', paragraphs: ['x'], equation: null },
					{ id: 'a', title: 'B', paragraphs: ['y'], equation: null }
				]
			},
			/used twice/
		]
	])('rejects %s with a message that names the file', (_label, bad, message) => {
		const base = one(guide(bad));
		expect(() => readPapers(base)).toThrow(message);
		expect(() => readPapers(base)).toThrow(/guide\.json/);
	});

	it('rejects a topic slug that equals a paper slug', () => {
		const base = build([
			{ folder: '00-same', papers: [{ folder: '01-a' }] },
			{
				folder: '01-other',
				papers: [
					{
						folder: '01-same',
						meta: paperMeta({ arxivId: '1111.1111' }),
						exercises: [{ folder: '01-a', readme: readme('ex-same', 'Same: Thing') }]
					}
				]
			}
		]);
		expect(() => readPaperTopics(base)).toThrow(/Topic slug "same"/);
	});
});

describe('the real papers folder', () => {
	const topics = readPaperTopics();
	const papers = topics.flatMap((t) => t.papers);

	it('parses, with unique paper slugs and exercise names', () => {
		expect(topics.length).toBeGreaterThan(0);
		expect(new Set(papers.map((p) => p.slug)).size).toBe(papers.length);
		const exercises = papers.flatMap((p) => p.implementations.map((i) => i.slug));
		expect(new Set(exercises).size).toBe(exercises.length);
	});

	it('renders every guide.json to KaTeX without errors', () => {
		for (const paper of papers) {
			if (!paper.guide) continue;
			const rendered = renderGuide(paper.guide);
			const html = JSON.stringify(rendered);
			expect(html, `${paper.slug}: KaTeX error`).not.toContain('katex-error');
		}
	});

	it('gives every paper at least one exercise', () => {
		for (const paper of papers) expect(paper.implementations.length).toBeGreaterThan(0);
	});
});
