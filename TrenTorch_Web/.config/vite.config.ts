import path from 'node:path';
import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { kitOptions } from './sveltekit-options.ts';
import { curriculumPlugin } from '../processes/curriculum-build/vite-plugin-curriculum.mjs';

// Config now lives one level below the repo root. Vite defaults `root`
// to the directory containing this file, which would otherwise make it
// look for src/, static/, etc. inside .config/ itself -- point it back
// at the real project root explicitly.
const projectRoot = path.resolve(import.meta.dirname, '..');

// vitest's projects[].extends resolves relative to `root` (set above to
// the real project root), not relative to this config file's own
// directory -- a bare './vite.config.ts' self-reference would resolve to
// a file at the repo root that no longer exists. Absolute path
// sidesteps that, same fix as prettier.config.js's tailwindStylesheet.
const thisConfigFile = path.resolve(import.meta.dirname, 'vite.config.ts');

export default defineConfig({
	root: projectRoot,
	server: {
		fs: {
			// SvelteKit's dev-server allow-list is derived from `files`
			// (the options in sveltekit-options.ts), which only remaps `routes` and `lib` off the
			// repo root -- `platform/assets` and `platform/fonts` (this repo's
			// other platform/ subdirectories, referenced via the `$assets`/
			// `$fonts` aliases) never made it onto that list, so the dev server
			// 403s every logo and self-hosted-font request. Allowing the whole
			// project root directly is the actual fix, not another one-off
			// entry: any future platform/* subdirectory needs this too.
			allow: [projectRoot]
		}
	},
	plugins: [
		// Curriculum content (data/app_data) as virtual modules, rebuilt on edit.
		curriculumPlugin(),
		tailwindcss(),
		sveltekit(kitOptions)
	],
	// Client environment only: SvelteKit 3 builds the service worker as a single chunk, which rolldown rejects
	// in combination with manualChunks.
	environments: {
		client: {
			build: {
				rollupOptions: {
					output: {
						// The editor is one dynamic import (CodeEditor.svelte), but
						// CodeMirror is ~10 packages -- left alone Rollup emits a
						// dozen tiny chunks, i.e. a dozen requests, every time the IDE
						// route mounts. Fold the whole editor stack into one chunk.
						manualChunks(id) {
							if (
								/[\\/]node_modules[\\/](@?codemirror|@lezer|crelt|style-mod|w3c-keyname)[\\/]/.test(
									id
								)
							)
								return 'codemirror';
						}
					}
				}
			}
		}
	},
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: thisConfigFile,
				test: {
					name: 'server',
					environment: 'node',
					include: [
						'platform/**/*.{test,spec}.{js,ts}',
						'processes/**/*.{test,spec}.{js,ts}',
						'data/**/*.{test,spec}.{js,ts}',
						'supabase/**/*.{test,spec}.{js,ts}'
					],
					exclude: [
						'platform/**/*.svelte.{test,spec}.{js,ts}',
						'processes/**/*.svelte.{test,spec}.{js,ts}'
					]
				}
			},
			{
				extends: thisConfigFile,
				resolve: { conditions: ['browser'] },
				test: {
					name: 'client',
					environment: 'jsdom',
					include: [
						'platform/**/*.svelte.{test,spec}.{js,ts}',
						'processes/**/*.svelte.{test,spec}.{js,ts}'
					],
					setupFiles: [path.resolve(import.meta.dirname, 'vitest-setup-client.ts')]
				}
			},
			{
				extends: thisConfigFile,
				test: {
					name: 'smoke',
					environment: 'node',
					include: ['e2e/**/*.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
