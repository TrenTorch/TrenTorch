// Where a visitor was headed when a click sent them to sign in first. Held in
// sessionStorage because OAuth sign-in leaves the page and comes back to
// /account, so in-memory state would be lost; the root layout reads it back
// once a session exists and sends them on.
const KEY = 'trentorch-after-sign-in';

export function rememberAfterSignInDestination(path: string): void {
	try {
		sessionStorage.setItem(KEY, path);
	} catch {
		// Storage blocked: after signing in they land on /account instead.
	}
}

export function clearAfterSignInDestination(): void {
	try {
		sessionStorage.removeItem(KEY);
	} catch {
		// Nothing to clear if storage is unavailable.
	}
}

// Returns the remembered path once and forgets it. Only same-site absolute
// paths are accepted, so a tampered value cannot send someone off-site.
export function takeAfterSignInDestination(): string | null {
	try {
		const value = sessionStorage.getItem(KEY);
		if (value === null) return null;
		sessionStorage.removeItem(KEY);
		const sameSite = value.startsWith('/') && !value.startsWith('//') && !value.includes('\\');
		return sameSite ? value : null;
	} catch {
		return null;
	}
}

// A fresh sign-in with no remembered destination lands on the curriculum, not
// on /account. OAuth and magic links both come back through /account, so the
// click that starts a sign-in leaves a timestamp in localStorage (a magic link
// opens in a new tab, where sessionStorage would be empty). It is read once and
// expires, so an ordinary page load of a signed-in user never triggers it.
const STARTED_KEY = 'trentorch-sign-in-started';
const STARTED_MAX_AGE_MS = 60 * 60 * 1000;

export function markSignInStarted(now: number = Date.now()): void {
	try {
		localStorage.setItem(STARTED_KEY, String(now));
	} catch {
		// Storage blocked: after signing in they stay on /account.
	}
}

// True once if a sign-in was started recently, then forgets it.
export function takeSignInStarted(now: number = Date.now()): boolean {
	try {
		const value = localStorage.getItem(STARTED_KEY);
		if (value === null) return false;
		localStorage.removeItem(STARTED_KEY);
		const startedAt = Number(value);
		return (
			Number.isFinite(startedAt) && now - startedAt >= 0 && now - startedAt < STARTED_MAX_AGE_MS
		);
	} catch {
		return false;
	}
}
