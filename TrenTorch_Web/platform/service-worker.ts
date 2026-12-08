/// <reference types="@sveltejs/kit" />
/// <reference lib="webworker" />

import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { asset } from '$app/paths';
import type { AssetPath } from '$app/types';
import { isLazyFile, shouldPrecache } from './service-worker-paths';

// Two jobs:
//  1. App shell: precache this build's hashed JS/CSS/fonts on install and
//     serve them cache-first. They're content-hashed, so a cache hit is
//     always correct; a returning visitor fetches nothing from the host.
//     HTML/navigations use stale-while-revalidate: instant from cache,
//     refreshed in the background.
//  2. Pyodide runtime (CPython + NumPy, ~7.8 MB from jsDelivr): a
//     dedicated, version-pinned cache so it's a genuine one-time download
//     that survives HTTP-cache eviction and works offline.
//  3. Large files that only some questions need, hosted on this site: the Python wheels
//     (seaborn, plotly, narwhals under /wheels/) and plotly.js (under /vendor/). Not
//     precached, since most visitors never need them, but cached the first time one is
//     fetched, so later visits and offline use are local.
// Anything else passes straight through to the network.

const sw = self as unknown as ServiceWorkerGlobalScope;

const APP_CACHE = `app-${version}`;
const PYODIDE_CACHE = 'pyodide-v0.27.2';
const PYODIDE_ORIGIN = 'https://cdn.jsdelivr.net';
const PYODIDE_PATH = '/pyodide/v0.27.2/';
const WHEELS_CACHE = 'wheels-v1';

// Large files that only some questions need are left out of the install-time precache (see
// service-worker-paths.ts). Without this, every first-time visitor downloaded about 100 MB of runtimes in the
// background.
// The manifest lists paths relative to the site root, with no leading slash, so each is resolved with `asset()`.
const toUrl = (path: string) => asset(path.replace(/^\//, '') as AssetPath);
const PRECACHE = [
	...immutable.map(({ path }) => toUrl(path)),
	...assets.map(({ path }) => toUrl(path)).filter(shouldPrecache)
];

const isLocalhost = sw.location.hostname === 'localhost' || sw.location.hostname === '127.0.0.1';

sw.addEventListener('install', (event) => {
	if (isLocalhost) {
		event.waitUntil(sw.skipWaiting());
		return;
	}
	event.waitUntil(
		caches
			.open(APP_CACHE)
			.then((cache) => cache.addAll(PRECACHE))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) {
				// On localhost, wipe all app-* caches so stale HTML/chunks never linger across rebuilds.
				if (key.startsWith('app-') && (isLocalhost || key !== APP_CACHE)) {
					await caches.delete(key);
				}
				if (key.startsWith('pyodide-') && key !== PYODIDE_CACHE) await caches.delete(key);
				if (key.startsWith('wheels-') && key !== WHEELS_CACHE) await caches.delete(key);
			}
			await sw.clients.claim();
			if (isLocalhost) await sw.registration.unregister();
		})()
	);
});

sw.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);

	// Never intercept or serve stale caches on local dev/preview hosts (`localhost`, `127.0.0.1`):
	// rebuilding `build/` changes every hashed chunk, so serving a cached HTML shell crashes hydration.
	if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return;

	// 1a. Pyodide CDN -> cache-first in its own pinned cache.
	if (url.origin === PYODIDE_ORIGIN && url.pathname.startsWith(PYODIDE_PATH)) {
		event.respondWith(
			(async () => {
				const cache = await caches.open(PYODIDE_CACHE);
				const hit = await cache.match(req);
				if (hit) return hit;
				const res = await fetch(req);
				if (res.ok) cache.put(req, res.clone());
				return res;
			})()
		);
		return;
	}

	// Only handle our own origin past this point.
	if (url.origin !== sw.location.origin) return;

	// 1a'. Self-hosted wheels and plotly.js -> cache-first, filled on first use.
	if (isLazyFile(url.pathname) && /\.(whl|js)$/.test(url.pathname)) {
		event.respondWith(
			caches.open(WHEELS_CACHE).then(async (cache) => {
				const hit = await cache.match(req);
				if (hit) return hit;
				const res = await fetch(req);
				if (res.ok) cache.put(req, res.clone());
				return res;
			})
		);
		return;
	}

	// 1b. Hashed build assets -> cache-first (immutable, hit is always correct).
	if (url.pathname.startsWith('/_app/immutable/')) {
		event.respondWith(
			caches.open(APP_CACHE).then(async (cache) => {
				const hit = await cache.match(req);
				if (hit) return hit;
				const res = await fetch(req);
				if (res.ok) cache.put(req, res.clone());
				return res;
			})
		);
		return;
	}

	// 1c. Navigations / prerendered HTML -> network-first so a fresh deploy is seen
	// immediately and its HTML always matches the live hashed chunks, falling back to cache offline.
	if (req.mode === 'navigate' || req.destination === 'document') {
		event.respondWith(
			caches.open(APP_CACHE).then(async (cache) => {
				try {
					const res = await fetch(req);
					if (res.ok) cache.put(req, res.clone());
					return res;
				} catch {
					const hit = await cache.match(req);
					if (hit) return hit;
					throw new Error('Network error and no cached page available');
				}
			})
		);
	}
});

export {};
