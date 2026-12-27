// Real-browser verification that switching IDE colour themes in CodeEditor
// preserves the live .cm-editor DOM node, visual theme change, scrollTop on a
// genuinely scrollable long document, non-collapsed selection, and document
// content.
//
// Prerequisites:
//   1. Build the static site once (or run `npm run preview` / `vite dev`):
//        npx dotenvx run -f .env.test -- npm run build
//   2. Ensure playwright-core and a Chromium/Chrome browser are available
//      (install playwright-core or point PLAYWRIGHT_CORE at a playwright-core
//      package directory or entry file; override browser via CHROME_PATH or --chrome).
//
// Usage (from TrenTorch_Web/):
//   node processes/browser-tests/code-editor-theme-scroll.mjs
//   PLAYWRIGHT_CORE=/path/to/playwright-core node processes/browser-tests/code-editor-theme-scroll.mjs
//
// Options:
//   --url <baseUrl>   Test against an already-running server instead of serving build/
//   --slug <id>       IDE route slug to open (default: first slug in build/ide/)
//   --chrome <path>   Path to Chrome binary (default: CHROME_PATH, /usr/bin/google-chrome, PATH lookup, or Playwright default)
//   --expect-fail     Exit 0 only when preservation fails (for verifying pre-fix builds via --url)
//   --help            Show this help text

import {
	accessSync,
	constants,
	createReadStream,
	existsSync,
	readdirSync,
	statSync
} from 'node:fs';
import { createServer } from 'node:http';
import { delimiter, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MIME_TYPES = {
	'.css': 'text/css; charset=utf-8',
	'.html': 'text/html; charset=utf-8',
	'.ico': 'image/x-icon',
	'.jpeg': 'image/jpeg',
	'.jpg': 'image/jpeg',
	'.js': 'text/javascript; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.png': 'image/png',
	'.svg': 'image/svg+xml',
	'.ttf': 'font/ttf',
	'.txt': 'text/plain; charset=utf-8',
	'.wasm': 'application/wasm',
	'.webp': 'image/webp',
	'.woff': 'font/woff',
	'.woff2': 'font/woff2',
	'.xml': 'application/xml; charset=utf-8'
};

const LIGHT_THEME_NAMES = new Set(['Porcelain', 'Paper']);
const CHROME_PATH_CANDIDATES = ['google-chrome-stable', 'chromium', 'chromium-browser'];

class PreservationError extends Error {
	constructor(message) {
		super(message);
		this.name = 'PreservationError';
	}
}

function parseArgs(argv) {
	const opts = {
		url: process.env.BASE_URL || '',
		slug: '',
		chrome: process.env.CHROME_PATH?.trim() || '',
		expectFail: false,
		help: false
	};
	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];
		if (arg === '--help' || arg === '-h') {
			opts.help = true;
		} else if (arg === '--expect-fail') {
			opts.expectFail = true;
		} else if (arg === '--url' && i + 1 < argv.length) {
			opts.url = argv[++i];
		} else if (arg === '--slug' && i + 1 < argv.length) {
			opts.slug = argv[++i];
		} else if (arg === '--chrome' && i + 1 < argv.length) {
			opts.chrome = argv[++i];
		} else {
			throw new Error(`Unknown or incomplete argument: ${arg}`);
		}
	}
	return opts;
}

function assert(condition, message) {
	if (!condition) {
		throw new Error(message);
	}
}

function assertPreservation(condition, message) {
	if (!condition) {
		throw new PreservationError(message);
	}
}

function resolveChromeExecutablePath(explicitChrome) {
	if (explicitChrome) {
		return explicitChrome;
	}
	const defaultLinuxChrome = '/usr/bin/google-chrome';
	if (existsSync(defaultLinuxChrome)) {
		return defaultLinuxChrome;
	}
	const pathEntries = (process.env.PATH || '').split(delimiter).filter(Boolean);
	for (const dir of pathEntries) {
		for (const binaryName of CHROME_PATH_CANDIDATES) {
			const candidate = join(dir, binaryName);
			if (!existsSync(candidate)) continue;
			try {
				if (!statSync(candidate).isFile()) continue;
				accessSync(candidate, constants.X_OK);
				return candidate;
			} catch {
				// Ignore unreadable or non-executable entries on PATH.
			}
		}
	}
	return undefined;
}

function findFirstIdeSlug(buildDir) {
	const ideDir = join(buildDir, 'ide');
	if (!existsSync(ideDir)) {
		throw new Error(
			`Prerendered IDE directory not found at ${ideDir}. Run "npm run build" first or pass --url and --slug.`
		);
	}
	const htmlFile = readdirSync(ideDir)
		.filter((name) => name.endsWith('.html'))
		.sort()[0];
	if (!htmlFile) {
		throw new Error(`No prerendered .html pages found in ${ideDir}`);
	}
	return htmlFile.slice(0, -'.html'.length);
}

function resolveStaticFile(buildDir, pathname) {
	const cleanPath = decodeURIComponent(pathname).replace(/^\/+/, '');
	const candidate = resolve(buildDir, cleanPath);
	if (candidate !== buildDir && !candidate.startsWith(buildDir + sep)) {
		return null;
	}

	const tryFile = (filePath) => {
		if (!existsSync(filePath)) return null;
		const stat = statSync(filePath);
		return stat.isFile() ? filePath : null;
	};

	if (cleanPath === '') {
		return tryFile(join(buildDir, 'index.html'));
	}

	return (
		tryFile(candidate) || tryFile(`${candidate}.html`) || tryFile(join(candidate, 'index.html'))
	);
}

async function startStaticServer(buildDir) {
	const server = createServer((req, res) => {
		const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
		const filePath = resolveStaticFile(buildDir, reqUrl.pathname);
		if (filePath) {
			const ext = extname(filePath);
			res.writeHead(200, {
				'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
			});
			createReadStream(filePath).pipe(res);
			return;
		}
		const notFoundPath = join(buildDir, '404.html');
		if (existsSync(notFoundPath)) {
			res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
			createReadStream(notFoundPath).pipe(res);
			return;
		}
		res.writeHead(404);
		res.end('Not found');
	});

	await new Promise((resolveListen, rejectListen) => {
		server.once('error', rejectListen);
		server.listen(0, '127.0.0.1', resolveListen);
	});
	const address = server.address();
	if (!address || typeof address === 'string') {
		throw new Error('Failed to bind static server port');
	}
	return {
		baseUrl: `http://127.0.0.1:${address.port}`,
		close: () => new Promise((resolveClose) => server.close(() => resolveClose()))
	};
}

async function loadPlaywrightCore() {
	const customPath = process.env.PLAYWRIGHT_CORE?.trim();
	if (customPath) {
		const resolved = resolve(customPath);
		if (!existsSync(resolved)) {
			throw new Error(
				`PLAYWRIGHT_CORE path does not exist: ${resolved}. Point PLAYWRIGHT_CORE to a playwright-core package directory or entry file, or unset it to use standard module resolution.`
			);
		}
		const stat = statSync(resolved);
		let entry;
		if (stat.isDirectory()) {
			const mjsEntry = join(resolved, 'index.mjs');
			const jsEntry = join(resolved, 'index.js');
			entry = existsSync(mjsEntry) ? mjsEntry : existsSync(jsEntry) ? jsEntry : '';
			if (!entry) {
				throw new Error(
					`playwright-core entry file (index.mjs or index.js) not found in directory ${resolved}.`
				);
			}
		} else if (stat.isFile()) {
			entry = resolved;
		} else {
			throw new Error(`PLAYWRIGHT_CORE must be a file or directory: ${resolved}`);
		}
		try {
			return await import(pathToFileURL(entry).href);
		} catch (err) {
			throw new Error(
				`Failed to load playwright-core from PLAYWRIGHT_CORE=${customPath} (${entry}): ${err instanceof Error ? err.message : String(err)}`,
				{ cause: err }
			);
		}
	}

	try {
		return await import('playwright-core');
	} catch (err) {
		throw new Error(
			'Could not resolve "playwright-core" via standard module resolution. Install playwright-core (e.g. npm install --no-save playwright-core) or set PLAYWRIGHT_CORE=/path/to/playwright-core.',
			{ cause: err }
		);
	}
}

async function waitFrames(page, count = 2) {
	await page.evaluate(
		(frames) =>
			new Promise((resolveFrames) => {
				let remaining = frames;
				const step = () => {
					remaining -= 1;
					if (remaining <= 0) resolveFrames();
					else requestAnimationFrame(step);
				};
				requestAnimationFrame(step);
			}),
		count
	);
}

async function switchThemeAndAssert(page, before, visibleLineText) {
	await page.getByRole('button', { name: 'Appearance: theme and text size' }).click();
	const dialog = page.getByRole('dialog', { name: 'Appearance' });
	await dialog.waitFor({ state: 'visible', timeout: 5000 });

	const activeThemeText = await dialog.locator('[role="radio"][aria-checked="true"]').innerText();
	const activeThemeName = activeThemeText.split(/\r?\n/)[0].trim();
	const activeIsLight = LIGHT_THEME_NAMES.has(activeThemeName);
	const targetThemeName = activeIsLight ? 'Charcoal' : 'Porcelain';

	const targetNamePattern = new RegExp(`^${targetThemeName}\\b`);
	const targetRadio = dialog.getByRole('radio', { name: targetNamePattern });
	const expectedBgColor = await targetRadio.evaluate((radio) => {
		const swatch = radio.querySelector('span[aria-hidden="true"]');
		return swatch ? getComputedStyle(swatch).backgroundColor : null;
	});
	assert(expectedBgColor, `Could not read theme swatch colour for ${targetThemeName}`);

	await targetRadio.click();
	await dialog
		.getByRole('radio', { name: targetNamePattern, checked: true })
		.waitFor({ state: 'visible', timeout: 5000 });
	await waitFrames(page, 2);

	// Close the Appearance popover and re-focus .cm-content without scrolling so
	// CodeMirror syncs its internal selection back to DOM window.getSelection().
	await page.keyboard.press('Escape');
	await dialog.waitFor({ state: 'hidden', timeout: 5000 });
	await waitFrames(page, 2);

	const preFocusAfter = await page.evaluate(() => {
		const editors = document.querySelectorAll('.cm-editor');
		const editor = editors[0];
		const scroller = editor?.querySelector('.cm-scroller');
		const content = editor?.querySelector('.cm-content');
		if (!editor || !scroller || !content) {
			return { editorCount: editors.length, hasRequiredParts: false };
		}
		const result = {
			editorCount: editors.length,
			hasRequiredParts: true,
			sameElement: editor.__pwEditorIdentity === 'live-editor-instance',
			bgColor: getComputedStyle(editor).backgroundColor,
			scrollTop: scroller.scrollTop,
			selectionRectCount: editor.querySelectorAll('.cm-selectionBackground').length,
			visibleLinesText: [...editor.querySelectorAll('.cm-line')]
				.map((line) => line.textContent || '')
				.join('\n')
		};
		content.focus({ preventScroll: true });
		return result;
	});
	await waitFrames(page, 3);
	const postFocusAfter = await page.evaluate(() => {
		const scroller = document.querySelector('.cm-editor .cm-scroller');
		return {
			scrollTop: scroller ? scroller.scrollTop : null,
			selectedText: window.getSelection()?.toString() || ''
		};
	});

	assert(preFocusAfter, 'Failed to read post-switch editor state');
	assertPreservation(
		preFocusAfter.editorCount === 1,
		`Expected 1 .cm-editor after switch, found ${preFocusAfter.editorCount}`
	);
	assert(
		preFocusAfter.hasRequiredParts,
		'Post-switch .cm-editor is missing .cm-scroller or .cm-content'
	);
	assert(postFocusAfter.scrollTop !== null, 'Failed to re-read post-focus .cm-scroller scrollTop');

	const after = {
		...preFocusAfter,
		postFocusScrollTop: postFocusAfter.scrollTop,
		selectedText: postFocusAfter.selectedText
	};
	assertPreservation(after.sameElement, '.cm-editor DOM element was replaced during theme switch');
	assertPreservation(
		after.bgColor !== before.bgColor,
		`Expected .cm-editor backgroundColor to change (stayed ${after.bgColor})`
	);
	assertPreservation(
		after.bgColor === expectedBgColor,
		`Expected ${targetThemeName} backgroundColor ${expectedBgColor}, got ${after.bgColor}`
	);

	const preFocusScrollDelta = Math.abs(after.scrollTop - before.scrollTop);
	assertPreservation(
		preFocusScrollDelta <= 2 && after.scrollTop > 50,
		`Pre-focus scroll position not preserved (before=${before.scrollTop}, after=${after.scrollTop})`
	);
	const postFocusScrollDelta = Math.abs(after.postFocusScrollTop - before.scrollTop);
	assertPreservation(
		postFocusScrollDelta <= 2 && after.postFocusScrollTop > 50,
		`Post-focus scroll position not preserved (before=${before.scrollTop}, postFocus=${after.postFocusScrollTop})`
	);
	assertPreservation(
		after.selectionRectCount > 0 && after.selectedText === before.selectedText,
		`Selection not preserved (before="${before.selectedText}", after="${after.selectedText}")`
	);
	assertPreservation(
		after.visibleLinesText.includes(visibleLineText.trim()),
		'Expected edited visible line to remain present after theme switch'
	);

	return {
		targetThemeName,
		bgBefore: before.bgColor,
		bgAfter: after.bgColor,
		scrollTopBefore: before.scrollTop,
		scrollTopAfter: after.postFocusScrollTop,
		selectedText: after.selectedText
	};
}

async function runCheck(opts) {
	const webRoot = resolve(fileURLToPath(import.meta.url), '..', '..', '..');
	const buildDir = join(webRoot, 'build');
	const slug = opts.slug || findFirstIdeSlug(buildDir);
	const server = opts.url ? null : await startStaticServer(buildDir);
	const baseUrl = (opts.url || server.baseUrl).replace(/\/+$/, '');
	const targetUrl = `${baseUrl}/ide/${slug}`;

	const { chromium } = await loadPlaywrightCore();
	const executablePath = resolveChromeExecutablePath(opts.chrome);
	let browser;

	try {
		browser = await chromium.launch({
			headless: true,
			args: ['--no-sandbox'],
			...(executablePath ? { executablePath } : {})
		});
		const context = await browser.newContext({
			viewport: { width: 1280, height: 800 }
		});
		const page = await context.newPage();

		const pageErrors = [];
		page.on('pageerror', (err) => pageErrors.push(err.message));

		await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
		await page.locator('.cm-editor .cm-content').waitFor({ state: 'visible', timeout: 15000 });
		await waitFrames(page, 3);

		// Replace editor contents with a long multi-line document so the scroller overflows.
		const lineCount = 140;
		const longDoc = Array.from(
			{ length: lineCount },
			(_, i) => `line_${String(i + 1).padStart(3, '0')} = ${i + 1}  # theme preservation check`
		).join('\n');

		await page.locator('.cm-editor .cm-content').click();
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.insertText(longDoc);
		await waitFrames(page, 4);

		// Confirm the editor actually overflows and scroll down to a non-zero offset.
		const scrollMetrics = await page.evaluate(() => {
			const scroller = document.querySelector('.cm-editor .cm-scroller');
			if (!scroller) return null;
			return {
				scrollHeight: scroller.scrollHeight,
				clientHeight: scroller.clientHeight
			};
		});
		assert(scrollMetrics, 'Missing .cm-scroller inside .cm-editor');
		assert(
			scrollMetrics.scrollHeight > scrollMetrics.clientHeight + 100,
			`Expected genuinely scrollable document (scrollHeight=${scrollMetrics.scrollHeight}, clientHeight=${scrollMetrics.clientHeight})`
		);

		const targetScrollTop = Math.max(
			150,
			Math.floor((scrollMetrics.scrollHeight - scrollMetrics.clientHeight) * 0.45)
		);
		await page.evaluate((top) => {
			const scroller = document.querySelector('.cm-editor .cm-scroller');
			scroller.scrollTop = top;
			scroller.dispatchEvent(new Event('scroll'));
		}, targetScrollTop);
		await waitFrames(page, 4);

		// Click a visible line in the scrolled viewport and select a non-collapsed range.
		const visibleLinePoint = await page.evaluate(() => {
			const scroller = document.querySelector('.cm-editor .cm-scroller');
			const scrollerRect = scroller.getBoundingClientRect();
			const lines = [...document.querySelectorAll('.cm-editor .cm-line')];
			const targetLine = lines.find((line) => {
				const rect = line.getBoundingClientRect();
				return (
					rect.height > 0 &&
					rect.top >= scrollerRect.top + 40 &&
					rect.bottom <= scrollerRect.bottom - 40 &&
					(line.textContent || '').trim().length > 20
				);
			});
			if (!targetLine) return null;
			const rect = targetLine.getBoundingClientRect();
			return {
				x: rect.left + 20,
				y: rect.top + rect.height / 2,
				text: targetLine.textContent
			};
		});
		assert(visibleLinePoint, 'Could not find a visible line in the scrolled viewport');

		await page.mouse.click(visibleLinePoint.x, visibleLinePoint.y);
		await page.keyboard.press('Home');
		for (let i = 0; i < 18; i += 1) {
			await page.keyboard.press('Shift+ArrowRight');
		}
		await waitFrames(page, 2);

		// Capture pre-switch state on the live DOM.
		const readState = () =>
			page.evaluate(() => {
				const editors = document.querySelectorAll('.cm-editor');
				const editor = editors[0];
				const scroller = editor?.querySelector('.cm-scroller');
				if (!editor || !scroller) return null;
				if (!editor.__pwEditorIdentity) {
					editor.__pwEditorIdentity = 'live-editor-instance';
				}
				return {
					editorCount: editors.length,
					bgColor: getComputedStyle(editor).backgroundColor,
					scrollTop: scroller.scrollTop,
					scrollHeight: scroller.scrollHeight,
					clientHeight: scroller.clientHeight,
					selectedText: window.getSelection()?.toString() || ''
				};
			});

		const beforeFirst = await readState();
		assert(beforeFirst, 'Failed to read pre-switch editor state');
		assert(
			beforeFirst.editorCount === 1,
			`Expected 1 .cm-editor, found ${beforeFirst.editorCount}`
		);
		assert(
			beforeFirst.scrollTop > 50,
			`Expected non-zero scrollTop before switch, got ${beforeFirst.scrollTop}`
		);
		assert(
			beforeFirst.selectedText.length >= 10,
			`Expected non-collapsed selection before switch, got "${beforeFirst.selectedText}"`
		);

		// Switch opposite mode twice so both light->dark and dark->light transitions are verified.
		const firstSwitch = await switchThemeAndAssert(page, beforeFirst, visibleLinePoint.text);
		const beforeSecond = await readState();
		assert(beforeSecond, 'Failed to read editor state before second switch');
		const secondSwitch = await switchThemeAndAssert(page, beforeSecond, visibleLinePoint.text);

		// Verify start and end of the long document survived (CodeMirror virtualizes offscreen lines).
		await page.evaluate(() => {
			const scroller = document.querySelector('.cm-editor .cm-scroller');
			scroller.scrollTop = 0;
			scroller.dispatchEvent(new Event('scroll'));
		});
		await waitFrames(page, 3);
		const topText = await page.locator('.cm-editor .cm-content').innerText();
		assertPreservation(
			topText.includes('line_001 = 1'),
			'Document start (line_001) missing after theme switch'
		);

		await page.evaluate(() => {
			const scroller = document.querySelector('.cm-editor .cm-scroller');
			scroller.scrollTop = scroller.scrollHeight;
			scroller.dispatchEvent(new Event('scroll'));
		});
		await waitFrames(page, 3);
		const bottomText = await page.locator('.cm-editor .cm-content').innerText();
		assertPreservation(
			bottomText.includes(`line_${String(lineCount).padStart(3, '0')} = ${lineCount}`),
			`Document end (line_${lineCount}) missing after theme switch`
		);

		assert(pageErrors.length === 0, `Uncaught page errors: ${pageErrors.join('; ')}`);

		return {
			targetUrl,
			lineCount,
			scrollMetrics,
			firstSwitch,
			secondSwitch
		};
	} finally {
		if (browser) await browser.close();
		if (server) await server.close();
	}
}

async function main() {
	const opts = parseArgs(process.argv.slice(2));
	if (opts.help) {
		console.log(
			[
				'Usage: node processes/browser-tests/code-editor-theme-scroll.mjs [options]',
				'',
				'Options:',
				'  --url <baseUrl>   Serve/target an existing URL instead of TrenTorch_Web/build',
				'  --slug <id>       IDE slug to open (default: first prerendered slug in build/ide/)',
				'  --chrome <path>   Chrome executable path (default: CHROME_PATH, /usr/bin/google-chrome, PATH lookup, or Playwright default)',
				'  --expect-fail     Exit 0 only when preservation fails (pre-fix check via --url)',
				'  --help            Show this help'
			].join('\n')
		);
		return;
	}

	try {
		const summary = await runCheck(opts);
		if (opts.expectFail) {
			console.error('FAIL: Expected preservation check to fail under --expect-fail, but it passed');
			process.exitCode = 1;
			return;
		}
		console.log('PASS: Real-browser CodeEditor theme switch preserved editor state');
		console.log(`  URL: ${summary.targetUrl}`);
		console.log(
			`  Switch 1 -> ${summary.firstSwitch.targetThemeName}: ${summary.firstSwitch.bgBefore} -> ${summary.firstSwitch.bgAfter}, scrollTop ${summary.firstSwitch.scrollTopBefore} -> ${summary.firstSwitch.scrollTopAfter}`
		);
		console.log(
			`  Switch 2 -> ${summary.secondSwitch.targetThemeName}: ${summary.secondSwitch.bgBefore} -> ${summary.secondSwitch.bgAfter}, scrollTop ${summary.secondSwitch.scrollTopBefore} -> ${summary.secondSwitch.scrollTopAfter}`
		);
		console.log(
			`  Scroller: scrollHeight=${summary.scrollMetrics.scrollHeight}, clientHeight=${summary.scrollMetrics.clientHeight}`
		);
		console.log(`  Selection preserved: ${JSON.stringify(summary.secondSwitch.selectedText)}`);
		console.log('  Same .cm-editor DOM node: true');
		console.log(`  Document lines 001..${summary.lineCount}: preserved`);
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		if (opts.expectFail) {
			if (err instanceof PreservationError) {
				console.log(`PASS (expected failure): ${message}`);
				return;
			}
			console.error(`FAIL (unexpected non-preservation error under --expect-fail): ${message}`);
			process.exitCode = 1;
			return;
		}
		console.error(`FAIL: ${message}`);
		process.exitCode = 1;
	}
}

main();
