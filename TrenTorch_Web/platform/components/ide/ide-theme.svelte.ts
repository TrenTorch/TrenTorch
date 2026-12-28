import { browser } from '$app/env';
import {
	DEFAULT_DARK_THEME,
	DEFAULT_LIGHT_THEME,
	IDE_THEMES,
	getTheme,
	type IdeTheme
} from './ide-themes';

const STORAGE_KEY = 'trentorch-ide-theme';

// The chosen IDE theme, remembered in this browser. A first-time visitor gets
// Ember on a dark site and Paper on a light one; after that their pick wins.
class IdeThemeState {
	id = $state(DEFAULT_DARK_THEME);
	current = $derived<IdeTheme>(getTheme(this.id) ?? IDE_THEMES[0]);

	private applySiteMode(theme: IdeTheme) {
		if (!browser) return;

		const isDark = theme.mode === 'dark';
		const root = document.documentElement;

		root.classList.toggle('dark', isDark);
		root.dataset.theme = isDark ? 'dark' : 'light';
		root.style.colorScheme = isDark ? 'dark' : 'light';

		try {
			localStorage.setItem('theme', isDark ? 'dark' : 'light');
		} catch {
			// Theme still applies for this visit if storage is unavailable.
		}
	}

	init() {
		if (!browser) return;

		let saved: IdeTheme | undefined;

		try {
			saved = getTheme(localStorage.getItem(STORAGE_KEY));
		} catch {
			// storage blocked: fall through to the site's mode
		}

		if (saved) {
			this.id = saved.id;
		} else {
			const root = document.documentElement;
			const isDark = root.dataset.theme === 'dark' || root.classList.contains('dark');
			this.id = isDark ? DEFAULT_DARK_THEME : DEFAULT_LIGHT_THEME;
		}

		this.applySiteMode(this.current);
	}

	set(id: string) {
		const theme = getTheme(id);
		if (!theme) return;

		this.id = id;
		this.applySiteMode(theme);

		try {
			localStorage.setItem(STORAGE_KEY, id);
		} catch {
			// not remembered, still applied for this visit
		}
	}

	syncFromSiteMode(isDark: boolean) {
		if (isDark && this.current.mode === 'light') {
			this.set(DEFAULT_DARK_THEME);
		} else if (!isDark && this.current.mode === 'dark') {
			this.set(DEFAULT_LIGHT_THEME);
		}
	}
}

export const ideTheme = new IdeThemeState();
