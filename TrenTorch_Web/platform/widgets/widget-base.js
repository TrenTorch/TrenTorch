// Shared DOM and canvas helpers used by standalone interactive widgets and CanvasPlot.

/**
 * Determine whether a CSS color hex string represents a dark background.
 * @param {string} hex
 */
function isHexDark(hex) {
	const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
	if (!m) return false;
	const n = parseInt(m[1], 16);
	const r = (n >> 16) & 255;
	const g = (n >> 8) & 255;
	const b = n & 255;
	return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.45;
}

/**
 * Resolve theme-aware drawing colors from live CSS custom properties on `el` or `:root`.
 * Falls back cleanly in non-DOM / jsdom environments.
 * @param {Element | null} [el]
 */
export function getWidgetTheme(el = null) {
	let isDark = false;
	/** @type {CSSStyleDeclaration | null} */
	let css = null;
	try {
		const root = document.documentElement;
		const ideShell = el?.closest?.('.ide-shell') ?? null;
		const host = ideShell ?? el ?? root;
		css = typeof getComputedStyle === 'function' ? getComputedStyle(host) : null;
		const bgProbe =
			css?.getPropertyValue?.('--background')?.trim() ||
			css?.getPropertyValue?.('--ivory')?.trim() ||
			'';
		isDark =
			root.dataset.theme === 'dark' ||
			root.classList.contains('dark') ||
			host.closest?.('[data-theme="dark"]') !== null ||
			(bgProbe.startsWith('#') && isHexDark(bgProbe));
	} catch {
		// jsdom / SSR fallback
	}

	/** @param {string} name @param {string} fallback */
	const tok = (name, fallback) => {
		const val = css?.getPropertyValue?.(name)?.trim();
		return val || fallback;
	};

	const bg = tok('--background', tok('--ivory', isDark ? '#111111' : '#FCFCFA'));
	const paper = tok('--paper', isDark ? '#181818' : '#FFFFFF');
	const surface = tok('--muted', tok('--stone', isDark ? '#222221' : '#F1F1EE'));
	const border = tok('--border', tok('--rule', isDark ? '#2A2A28' : '#E8E8E3'));
	const borderStrong = tok('--rule-2', isDark ? '#3A3A37' : '#D3D3CD');
	const ink = tok('--foreground', tok('--ink', isDark ? '#EDEAE2' : '#171820'));
	const ink2 = tok('--ink-2', isDark ? '#A9A7A1' : '#4A4B55');
	const muted = tok('--muted-foreground', tok('--ink-3', isDark ? '#7E7C77' : '#6B6C74'));
	const accent = tok('--ultra', isDark ? '#E8473C' : '#D11F1F');

	return {
		isDark,
		bg,
		paper,
		surface,
		border,
		borderStrong,
		ink,
		ink2,
		muted,
		grid: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(18,18,17,0.08)',
		strokeSoft: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(18,18,17,0.14)',
		accent,
		accentSoft: isDark ? 'rgba(224,72,72,0.28)' : 'rgba(217,43,43,0.18)',
		// Additional series use neutral ink values. Red remains the active
		// series; green is reserved for explicit success/readiness states.
		blue: tok('--ink-2', isDark ? '#A9A7A1' : '#4A4B55'),
		green: tok('--ok', isDark ? '#5BC08E' : '#2F7A57'),
		orange: accent,
		purple: tok('--ink-3', isDark ? '#7E7C77' : '#6B6C74'),
		pink: tok('--rule-2', isDark ? '#3A3A37' : '#D3D3CD'),
		red: accent,
		warning: tok('--bad', isDark ? '#F07A62' : '#C2402A'),
		onFill: isDark ? '#09090b' : '#ffffff'
	};
}

/**
 * Keep a canvas sized cleanly to CSS pixels × DPR and redraw on resize and theme changes.
 * @param {HTMLCanvasElement} canvas
 * @param {() => void} draw
 * @returns {() => void}
 */
export function observeCanvasResize(canvas, draw) {
	const resize = () => {
		const dpr = window.devicePixelRatio || 1;
		const w = canvas.clientWidth;
		const h = canvas.clientHeight;
		if (w > 0 && h > 0) {
			canvas.width = Math.round(w * dpr);
			canvas.height = Math.round(h * dpr);
			const ctx = canvas.getContext('2d');
			if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		}
		draw();
	};

	resize();

	/** @type {ResizeObserver | undefined} */
	let ro;
	if (typeof ResizeObserver !== 'undefined') {
		ro = new ResizeObserver(resize);
		ro.observe(canvas);
	}

	/** @type {MutationObserver | undefined} */
	let mo;
	if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
		mo = new MutationObserver(() => {
			draw();
		});
		mo.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['data-theme', 'class', 'style']
		});
		const ideShell = canvas.closest?.('.ide-shell');
		if (ideShell && ideShell !== document.documentElement) {
			mo.observe(ideShell, {
				attributes: true,
				attributeFilter: ['data-theme', 'class', 'style']
			});
		}
	}

	return () => {
		ro?.disconnect();
		mo?.disconnect();
	};
}

/**
 * Bind an input range control and return its unbind callback.
 * @param {HTMLInputElement} el
 * @param {(value: string) => void} onInput
 * @returns {() => void}
 */
export function bindRange(el, onInput) {
	const handler = () => onInput(el.value);
	el.addEventListener('input', handler);
	return () => el.removeEventListener('input', handler);
}

/**
 * Format numeric readouts consistently.
 * @param {number | string} x
 * @param {number} [digits]
 */
export function fmt(x, digits = 2) {
	return Number(x).toFixed(digits);
}
