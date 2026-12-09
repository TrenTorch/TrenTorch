import { browser } from '$app/env';

// Live GitHub star count: read from the GitHub API, cached for an hour in
// localStorage so we stay under its rate limit, shown as "951+" (with a "k"
// above 1000). The fallback is the number at the time of the redesign, used
// when the API can't be reached.
const REPO_URL = 'https://api.github.com/repos/TrenTorch/TrenTorch';
const CACHE_KEY = 'tt-stars';
const CACHE_MS = 36e5;
export const FALLBACK_STARS = 951;

export function formatStars(n: number): string {
	const text =
		n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k` : String(n);
	return `${text}+`;
}

function readCache(): number | null {
	try {
		const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
		if (cached && Date.now() - cached.t < CACHE_MS && typeof cached.n === 'number') return cached.n;
	} catch {
		// unreadable cache: fetch fresh
	}
	return null;
}

class GithubStars {
	count = $state(FALLBACK_STARS);
	#started = false;

	/** Call once from the client (e.g. onMount). Safe to call repeatedly. */
	load() {
		if (!browser || this.#started) return;
		this.#started = true;
		const cached = readCache();
		if (cached !== null) {
			this.count = cached;
			return;
		}
		fetch(REPO_URL, { headers: { Accept: 'application/vnd.github+json' } })
			.then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
			.then((d) => {
				if (typeof d.stargazers_count !== 'number') return;
				this.count = d.stargazers_count;
				try {
					localStorage.setItem(CACHE_KEY, JSON.stringify({ n: d.stargazers_count, t: Date.now() }));
				} catch {
					// storage unavailable: just don't cache
				}
			})
			.catch(() => {});
	}
}

export const githubStars = new GithubStars();
