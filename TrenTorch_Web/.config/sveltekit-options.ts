import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import type { sveltekit } from '@sveltejs/kit/vite';

// SvelteKit 3 has no svelte.config.js: all project config is passed to
// sveltekit() in the Vite config, with the former `kit.*` options at the top
// level and any other option handed through to vite-plugin-svelte. Shared by
// vite.config.ts and vitest.pyodide.config.ts so both resolve the same routes,
// aliases and compiler options.
export const kitOptions: NonNullable<Parameters<typeof sveltekit>[0]> = {
	preprocess: vitePreprocess(),
	// Repo root is split into data/ (curriculum content), processes/
	// (feature logic), and platform/ (everything that runs the site).
	// These paths point SvelteKit's routing/static/service-worker
	// conventions at platform/ instead of the default src/.
	files: {
		routes: 'platform/routes',
		assets: 'platform/static',
		appTemplate: 'platform/app.html',
		serviceWorker: 'platform/service-worker'
	},
	// The `#lib` import (package.json "imports") replaces `$lib`; these
	// are the other repo-root compartments, importable the same way.
	alias: {
		$data: 'data',
		'$data/*': 'data/*',
		$processes: 'processes',
		'$processes/*': 'processes/*',
		$components: 'platform/components',
		'$components/*': 'platform/components/*',
		$assets: 'platform/assets',
		'$assets/*': 'platform/assets/*',
		$fonts: 'platform/fonts',
		'$fonts/*': 'platform/fonts/*'
	},
	// Fully static output (every route is prerendered) -- no server, no
	// edge function, nothing to invoke. `fallback` emits a 404.html
	// carrying the client router, so an unmatched URL (e.g. a mistyped
	// /ide/<slug>) still boots the app and resolves to the right page or
	// a proper in-app 404 instead of the host's bare error page.
	adapter: adapter({ fallback: '404.html' }),
	prerender: {
		// Every route is prerendered, including all /ide/<slug> pages
		// (entries listed in ide/[id]/+page.ts). This guard is defensive:
		// if a question ever links to a slug outside the curriculum list,
		// the crawler hitting that 404 shouldn't fail the whole build.
		handleHttpError: ({ path, message }) => {
			if (path.startsWith('/ide/')) return;
			throw new Error(message);
		},
		// /blogs/[slug] has one page per post folder, and until the first post is written it has none.
		handleUnseenRoutes: ({ routes, message }) => {
			if (routes.every((route) => route === '/blogs/[slug]')) return;
			throw new Error(message);
		}
	},
	compilerOptions: {
		// Force runes mode for the project, except for libraries. Can be
		// removed in Svelte 6.
		runes: ({ filename }) =>
			filename.split(/[/\\]/).includes('node_modules') ? undefined : true
	}
};
