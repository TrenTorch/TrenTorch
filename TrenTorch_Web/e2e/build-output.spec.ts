import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, it, expect } from 'vitest';
import { buildCurriculum } from '../processes/curriculum-build/build.mjs';

// Same approach and same skip rule as golden-paths.spec.ts: read the real
// build/ output, no browser, and skip (not fail) when build/ does not exist
// yet. These cover what a per-route check cannot: every prerendered page, the
// size of what ships to the browser, and secrets that ended up in it.
const BUILD_DIR = join(import.meta.dirname, '..', 'build');
const buildExists = existsSync(BUILD_DIR);

// Headroom over the current total (about 3.6 MB: KaTeX, the markdown reader,
// the Supabase client, the question index and the editor) so normal growth
// passes, but a dependency or data file pulled into the client by accident does
// not. The curriculum used to be bundled and made this 5.4 MB when the app was
// about 1.5 MB, so the same mistake today would land around 7.5 MB. Raise it
// deliberately in the PR that needs more.
const JS_BUDGET_BYTES = 4_000_000;

// Third-party files served as they are from /vendor/ (plotly.js, 4.8 MB) are not part of the
// app bundle: a script tag loads one the first time a question needs it, and the service worker
// leaves it out of the install-time precache. They are kept out of the bundle budget above and
// held to their own, so an accidental second copy or a version jump is still noticed.
// /gpubox/ holds the pinned CUDA simulator engine (a Web Worker loads it only on CUDA pages): served
// as it is, so it is vendored too.
const VENDOR_DIRS = [`${sep}vendor${sep}`, `${sep}gpubox${sep}`];
const isVendored = (f: string) => VENDOR_DIRS.some((dir) => f.includes(dir));
const VENDOR_BUDGET_BYTES = 6_000_000;

// A server-only key or private key material must never appear in client output.
// sb_secret_ needs a long token after it because supabase-js itself contains
// the bare prefix (it checks the key type), which is not a leak.
const SECRET_PATTERNS = [
	/service_role/,
	/sb_secret_[A-Za-z0-9_-]{20,}/,
	/-----BEGIN [A-Z ]*PRIVATE KEY-----/
];

function walk(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		return entry.isDirectory() ? walk(path) : [path];
	});
}

const files = buildExists ? walk(BUILD_DIR) : [];
const name = (file: string) => relative(BUILD_DIR, file).split('\\').join('/');

describe.skipIf(!buildExists)('build output', () => {
	it('every prerendered page has a title and no error boilerplate', () => {
		const html = files.filter((f) => f.endsWith('.html') && name(f) !== '404.html');
		expect(html.length).toBeGreaterThan(4);

		const problems: string[] = [];
		for (const file of html) {
			const text = readFileSync(file, 'utf8');
			if (!/<title>[^<]+<\/title>/.test(text)) problems.push(`${name(file)}: no <title>`);
			if (/This page was not found|Something went wrong|Internal Error/i.test(text)) {
				problems.push(`${name(file)}: contains error boilerplate`);
			}
		}
		expect(problems).toEqual([]);
	});

	it('client JavaScript stays inside its size budget', () => {
		const total = files
			.filter((f) => f.endsWith('.js') && !isVendored(f))
			.reduce((sum, f) => sum + statSync(f).size, 0);
		expect(total, `client JS is ${total} bytes, budget ${JS_BUDGET_BYTES}`).toBeLessThan(
			JS_BUDGET_BYTES
		);
	});

	it('keeps the vendored files inside their own budget and out of the app bundle', () => {
		const vendored = files.filter((f) => f.endsWith('.js') && isVendored(f));
		const total = vendored.reduce((sum, f) => sum + statSync(f).size, 0);
		expect(total, `vendored JS is ${total} bytes, budget ${VENDOR_BUDGET_BYTES}`).toBeLessThan(
			VENDOR_BUDGET_BYTES
		);
		// The library's code must not be bundled into the app: it stays a lazily loaded script. (The small
		// loader that names the file is fine; plotly.js's own license banner marks its code.)
		const bundled = files.filter((f) => f.endsWith('.js') && !isVendored(f));
		const containsPlotly = bundled.filter((f) => readFileSync(f, 'utf8').includes('plotly.js v'));
		expect(containsPlotly.map((f) => relative(BUILD_DIR, f))).toEqual([]);
	});

	it('keeps question text out of the client JavaScript (regression: a 4 MB curriculum chunk)', () => {
		// Every question's statement, starter, solution and tests live in the
		// prerendered page data. If a client module imports the curriculum again,
		// all of it ships to every visitor. A solution line is distinctive enough to
		// find: pick one that survives JSON escaping unchanged.
		const { bundle: curriculum } = buildCurriculum();
		const questions = curriculum.roots.flatMap((root) =>
			root.sections.flatMap((section) => section.tracks.flatMap((track) => track.questions))
		);
		const probeOf = (code: string) =>
			code
				.split('\n')
				.map((line) => line.trim())
				.find((line) => line.length >= 40 && !/["'\\#]/.test(line));
		const question = questions.find((q) => probeOf(q.oracleSolutionCode));
		expect(question, 'a question with a distinctive solution line').toBeDefined();
		const probe = probeOf(question!.oracleSolutionCode)!;

		const inClient = files
			.filter((f) => f.endsWith('.js'))
			.filter((f) => readFileSync(f, 'utf8').includes(probe))
			.map(name);
		expect(inClient).toEqual([]);

		// ...and it is in the question's own page data, which is where it should be.
		const pageData = join(BUILD_DIR, 'ide', question!.id, '__data.json');
		expect(existsSync(pageData), `${question!.id} has its own __data.json`).toBe(true);
		expect(readFileSync(pageData, 'utf8')).toContain(probe);
	});

	it('ships no secrets to the browser', () => {
		const leaks: string[] = [];
		for (const file of files.filter((f) => /\.(js|html|json|txt|xml)$/.test(f))) {
			const text = readFileSync(file, 'utf8');
			for (const pattern of SECRET_PATTERNS) {
				if (pattern.test(text)) leaks.push(`${name(file)} matches ${pattern}`);
			}
		}
		expect(leaks).toEqual([]);
	});
});
