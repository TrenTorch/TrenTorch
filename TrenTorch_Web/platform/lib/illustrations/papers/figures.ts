// Pen-and-ink figures for the research-papers pages: one family per topic, each drawn from a
// seed (the paper slug) so no two papers share a figure. Plain SVG strings with SMIL, like the
// rest of the illustration library. Colours are the prototype's fixed hexes, which the global
// repaint rules map to theme variables; nothing here animates a colour.
//
//   topicFigure(topicSlug)           wide strip for the /papers track page (one per topic)
//   heroFigure(topicSlug, paperSlug) the paper header figure, seeded by the paper slug
//
// Motion: every animation is SMIL, driven by the `pfLive` action (live.ts), which pauses on
// hover/focus and freezes a still frame under prefers-reduced-motion.

export type Family =
	'nn' | 'opt' | 'transformer' | 'classical' | 'rl' | 'unsup' | 'cv' | 'agent' | 'infra' | 'seq';

const C = {
	ink: '#171820',
	ink2: '#4A4B55',
	ink3: '#8A8780',
	ultra: '#D11F1F',
	grid: '#E9E3D8',
	paper: '#FBF9F5',
	stone: '#E7E1D6'
};
const MONO = "'Geist Mono', ui-monospace, monospace";
const SERIF = "'Instrument Serif', 'Times New Roman', serif";
const f = (n: number) => +n.toFixed(1);

const FAMILY_BY_KEY: [string, Family][] = [
	['neural-network', 'nn'],
	['optimization', 'opt'],
	['transformers', 'transformer'],
	['classical', 'classical'],
	['reinforcement', 'rl'],
	['unsupervised', 'unsup'],
	['vision', 'cv'],
	['agentic', 'agent'],
	['inference', 'infra'],
	['sequence', 'seq']
];
export const familyOf = (topicSlug: string): Family =>
	FAMILY_BY_KEY.find(([key]) => topicSlug.includes(key))?.[1] ?? 'nn';

/* ------------------------------------------------------------------ seeded randomness */
function hash(s: string) {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}
function mulberry(seed: number) {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

interface Ctx {
	R: () => number;
	ri: (a: number, b: number) => number;
	pick: <T>(a: T[]) => T;
	W: number;
	H: number;
	hero: boolean;
	x0: number;
	x1: number;
	y0: number;
	y1: number;
	X: (u: number) => number;
	Y: (v: number) => number;
	seed: string;
}
interface Out {
	body: string;
	label: string;
	note: string;
	/** Seconds into the timeline to freeze at for reduced motion. */
	still?: number;
}

/* ------------------------------------------------------------------ drawing helpers */
type O = { c?: string; w?: number; op?: number; dash?: string; fill?: string; inner?: string };
const ln = (x1: number, y1: number, x2: number, y2: number, o: O = {}) =>
	`<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" fill="none" stroke="${o.c ?? C.ink}" stroke-width="${o.w ?? 1}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op !== undefined ? ` opacity="${o.op}"` : ''} stroke-linecap="round">${o.inner ?? ''}</path>`;
const circ = (x: number, y: number, r: number, o: O & { stroke?: string } = {}) =>
	`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${o.fill ?? C.paper}" stroke="${o.stroke ?? C.ink}" stroke-width="${o.w ?? 1.1}"${o.op !== undefined ? ` opacity="${o.op}"` : ''}>${o.inner ?? ''}</circle>`;
const rect = (
	x: number,
	y: number,
	w: number,
	h: number,
	o: O & { stroke?: string; rx?: number } = {}
) =>
	`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${o.rx ?? 0}" fill="${o.fill ?? C.paper}" stroke="${o.stroke ?? C.ink}" stroke-width="${o.w ?? 1.1}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op !== undefined ? ` opacity="${o.op}"` : ''}>${o.inner ?? ''}</rect>`;
const text = (
	x: number,
	y: number,
	s: string,
	o: {
		anchor?: string;
		serif?: boolean;
		size?: number;
		fill?: string;
		ls?: string;
		op?: number;
	} = {}
) =>
	`<text x="${f(x)}" y="${f(y)}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''} font-family="${o.serif ? SERIF : MONO}"${o.serif ? ' font-style="italic"' : ''} font-size="${o.size ?? (o.serif ? 19 : 10.5)}" fill="${o.fill ?? (o.serif ? C.ink : C.ink2)}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.op !== undefined ? ` opacity="${o.op}"` : ''}>${s}</text>`;

type AnimO = { kt?: string; begin?: number; calc?: string; ks?: string };
const an = (attr: string, values: string, dur: number, o: AnimO = {}) =>
	`<animate attributeName="${attr}" values="${values}" dur="${f(dur)}s"${o.kt ? ` keyTimes="${o.kt}"` : ''}${o.begin !== undefined ? ` begin="${o.begin}s"` : ''}${o.calc ? ` calcMode="${o.calc}"` : ''}${o.ks ? ` keySplines="${o.ks}"` : ''} repeatCount="indefinite"/>`;
/** Fades its element in for slot k of n (the element carries opacity="0"). */
const slot = (k: number, n: number, total: number, peak = 1) => {
	const a = k / n;
	const b = (k + 1) / n;
	const fd = Math.min(0.04, (b - a) / 4);
	const kt = [0, a, a + fd, b - fd, b, 1].map((x) => +x.toFixed(4)).join(';');
	return an('opacity', `0;0;${peak};${peak};0;0`, total, { kt });
};
const motion = (path: string, dur: number, ease = true, begin = 0) =>
	`<animateMotion dur="${f(dur)}s" repeatCount="indefinite" path="${path}"${begin ? ` begin="${begin}s"` : ''}${ease ? ' calcMode="spline" keyTimes="0;1" keySplines=".45 0 .25 1"' : ''}/>`;
const shift = (values: string, dur: number, o: AnimO = {}) =>
	`<animateTransform attributeName="transform" type="translate" values="${values}" dur="${f(dur)}s"${o.kt ? ` keyTimes="${o.kt}"` : ''}${o.begin !== undefined ? ` begin="${o.begin}s"` : ''}${o.calc ? ` calcMode="${o.calc}"` : ''} repeatCount="indefinite"/>`;

const WORDS = [
	'the',
	'cat',
	'sat',
	'on',
	'a',
	'mat',
	'it',
	'was',
	'warm',
	'and',
	'soft',
	'model',
	'reads',
	'token',
	'of',
	'to'
];
const ARROW = (x: number, y: number, dx: number, c = C.ink2) =>
	`<path d="M${f(x - 5 * Math.sign(dx))} ${f(y - 3.5)}L${f(x)} ${f(y)}L${f(x - 5 * Math.sign(dx))} ${f(y + 3.5)}" fill="none" stroke="${c}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>`;

/* ------------------------------------------------------------------ families */

/** Neural network foundations: a layered net, one activation path lit layer by layer. */
function nn(c: Ctx): Out {
	const { R, ri, X, Y, hero } = c;
	const L = hero ? ri(3, 5) : ri(4, 6);
	const widths = Array.from({ length: L }, () => ri(3, hero ? 7 : 5));
	const pos = widths.map((n, k) =>
		Array.from({ length: n }, (_, i) => [X(k / (L - 1)), Y((i + 0.5) / n)] as [number, number])
	);
	let links = '';
	for (let k = 0; k < L - 1; k++)
		for (const a of pos[k])
			for (const b of pos[k + 1]) links += ln(a[0], a[1], b[0], b[1], { op: 0.16 });
	const r = hero ? 5 + R() * 3 : 3.5 + R() * 2;
	let nodes = '';
	for (const layer of pos) for (const [x, y] of layer) nodes += circ(x, y, r);
	const path = widths.map((n) => ri(0, n - 1));
	const total = (L - 1) * 0.9 + 0.9;
	let lit = '';
	for (let k = 0; k < L - 1; k++) {
		const [ax, ay] = pos[k][path[k]];
		const [bx, by] = pos[k + 1][path[k + 1]];
		lit += ln(ax, ay, bx, by, { c: C.ultra, w: 2.2, op: 0, inner: slot(k, L - 1, total) });
		lit += circ(bx, by, r + 0.5, {
			fill: C.ultra,
			stroke: C.ultra,
			op: 0,
			inner: slot(k, L - 1, total)
		});
	}
	const [sx, sy] = pos[0][path[0]];
	lit += circ(sx, sy, r + 0.5, {
		fill: C.ultra,
		stroke: C.ultra,
		op: 0,
		inner: slot(0, L - 1, total)
	});
	return {
		body: links + nodes + lit,
		label: `MLP · ${widths.join('-')}`,
		note: 'a = σ(Wx + b), layer by layer',
		still: 0.6
	};
}

/** Optimization: a loss curve and a ball rolling down it. */
function opt(c: Ctx): Out {
	const { R, X, Y, ri, hero } = c;
	const k1 = 2 + R() * 2.4;
	const k2 = 5 + R() * 4;
	const p1 = R() * 6.28;
	const p2 = R() * 6.28;
	const raw: number[] = [];
	const N = 90;
	for (let i = 0; i <= N; i++) {
		const u = i / N;
		raw.push(
			0.5 -
				0.26 * Math.cos(u * Math.PI * k1 + p1) -
				0.1 * Math.cos(u * Math.PI * k2 + p2) +
				0.55 * (1 - u)
		);
	}
	const lo = Math.min(...raw);
	const hi = Math.max(...raw);
	const pts = raw.map(
		(v, i) => [X(i / N), Y(0.06 + 0.88 * ((v - lo) / (hi - lo)))] as [number, number]
	);
	const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
	const axis =
		ln(X(0), Y(1) + 6, X(1), Y(1) + 6, { c: C.ink3, w: 0.8 }) +
		ln(X(0) - 6, Y(0), X(0) - 6, Y(1) + 6, { c: C.ink3, w: 0.8 }) +
		text(X(1), Y(1) + 20, 'steps', { anchor: 'end', fill: C.ink3, size: 9.5 }) +
		text(X(0) - 12, Y(0) + 4, 'L', { anchor: 'end', serif: true, size: 15 });
	const dur = 5 + R() * 3;
	const ball = (r: number, fill: string, stroke: string, begin: number, d2: number) =>
		`<g>${circ(0, 0, r, { fill, stroke, w: 1.4 })}${motion(d, d2, true, begin)}</g>`;
	const eta = `η = ${ri(1, 9)}e-${ri(2, 4)}`;
	return {
		body:
			axis +
			`<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="1.5" stroke-linejoin="round"/>` +
			ball(hero ? 7 : 5, C.ultra, C.ultra, 0, dur) +
			ball(hero ? 5 : 3.5, C.paper, C.ink, 0, dur * 1.3),
		label: `LOSS L(θ) · ${eta}`,
		note: 'θ ← θ − η ∇L(θ), two optimizers racing',
		still: 0
	};
}

/** Transformers: a row of tokens, one query attending over the rest at a time. */
function transformer(c: Ctx): Out {
	const { R, ri, pick, Y, x0, x1, y0, hero } = c;
	const T = hero ? ri(6, 9) : ri(7, 10);
	const words = Array.from({ length: T }, () => pick(WORDS));
	const raw = words.map((w) => 22 + w.length * 6.6 + R() * 8);
	const gap = hero ? 8 : 6;
	const scale = Math.min(1.35, (x1 - x0 - gap * (T - 1)) / raw.reduce((a, b) => a + b, 0));
	const wd = raw.map((v) => v * scale);
	const th = hero ? 28 : 20;
	const ty = Y(hero ? 0.9 : 0.86) - th;
	let cur = x0;
	const mid: number[] = [];
	let toks = '';
	words.forEach((w, i) => {
		toks +=
			rect(cur, ty, wd[i], th, { rx: 4 }) +
			text(cur + wd[i] / 2, ty + th / 2 + 3.5, w, { anchor: 'middle', size: hero ? 11 : 9.5 });
		mid.push(cur + wd[i] / 2);
		cur += wd[i] + gap;
	});
	const total = T * 1.15;
	let arcs = '';
	for (let q = 0; q < T; q++) {
		const w = Array.from({ length: T }, (_, k) =>
			k === q ? 0 : R() ** 3 + (Math.abs(k - q) === 1 ? 0.25 : 0)
		);
		const s = w.reduce((a, b) => a + b, 0) || 1;
		let g = '';
		for (let k = 0; k < T; k++) {
			if (k === q) continue;
			const weight = w[k] / s;
			if (weight < 0.04) continue;
			const dx = Math.abs(mid[k] - mid[q]);
			const top = ty - Math.min(ty - y0 - 6, 14 + dx * (hero ? 0.55 : 0.34));
			g += `<path d="M${f(mid[q])} ${f(ty)}Q${f((mid[q] + mid[k]) / 2)} ${f(top)} ${f(mid[k])} ${f(ty)}" fill="none" stroke="${C.ultra}" stroke-width="${f(0.7 + weight * 7)}" opacity="${f(0.3 + weight * 1.4)}" stroke-linecap="round"/>`;
		}
		g += rect(mid[q] - wd[q] / 2 - 2, ty - 2, wd[q] + 4, th + 4, {
			rx: 5,
			stroke: C.ultra,
			fill: 'none',
			w: 1.6
		});
		arcs += `<g opacity="0">${g}${slot(q, T, total)}</g>`;
	}
	const d = [16, 32, 64, 128][ri(0, 3)];
	return {
		body: toks + arcs,
		label: `SELF-ATTENTION · ${T} TOKENS · d = ${d}`,
		note: 'softmax(QKᵀ / √d) V, one query at a time',
		still: 0.4
	};
}

/** Classical ML & theory: two classes, a margin that sways, support vectors ringed. */
function classical(c: Ctx): Out {
	const { R, x0, x1, y0, y1, hero } = c;
	const n = hero ? 15 : 11;
	const tilt = (R() - 0.5) * 36;
	const cx = (x0 + x1) / 2 + (R() - 0.5) * (x1 - x0) * 0.1;
	const cy = (y0 + y1) / 2;
	const sx = (x1 - x0) * 0.2;
	const sy = (y1 - y0) * 0.3;
	const blob = (mx: number, cls: number) => {
		let s = '';
		for (let i = 0; i < n; i++) {
			const px = mx + (R() + R() - 1) * sx;
			const py = cy + (R() + R() - 1) * sy * 1.6;
			const r = hero ? 5 : 3.6;
			s += cls
				? circ(px, py, r, { fill: C.paper, w: 1.3 })
				: circ(px, py, r, { fill: C.ink, stroke: C.ink, w: 1 });
		}
		return s;
	};
	const m = (x1 - x0) * 0.1 + R() * 10;
	const ext = (y1 - y0) / 2 + 14;
	const sway = 4 + R() * 6;
	const sep = `<g transform="rotate(${f(tilt)} ${f(cx)} ${f(cy)})"><g>${ln(cx, cy - ext, cx, cy + ext, { c: C.ultra, w: 1.8 })}${ln(cx - m, cy - ext, cx - m, cy + ext, { c: C.ultra, w: 0.9, dash: '4 5', op: 0.7 })}${ln(cx + m, cy - ext, cx + m, cy + ext, { c: C.ultra, w: 0.9, dash: '4 5', op: 0.7 })}<animateTransform attributeName="transform" type="rotate" values="${-sway} ${f(cx)} ${f(cy)};${sway} ${f(cx)} ${f(cy)};${-sway} ${f(cx)} ${f(cy)}" dur="${f(5 + R() * 3)}s" calcMode="spline" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/></g></g>`;
	const ring = [-1, 1]
		.map((s) =>
			circ(cx + s * (m + 14 + R() * 10), cy + (R() - 0.5) * sy, hero ? 9 : 7, {
				fill: 'none',
				stroke: C.ultra,
				w: 1.2
			})
		)
		.join('');
	return {
		body: blob(cx - (x1 - x0) * 0.27, 0) + blob(cx + (x1 - x0) * 0.27, 1) + sep + ring,
		label: `MARGIN CLASSIFIER · ${n * 2} POINTS`,
		note: 'maximise 2 / ‖w‖  subject to  yᵢ(w·xᵢ + b) ≥ 1',
		still: 1
	};
}

/** RL & alignment: a gridworld, an agent walking to the goal, the visited path drawn behind it. */
function rl(c: Ctx): Out {
	const { R, ri, x0, x1, y0, y1, hero } = c;
	const cols = hero ? ri(6, 8) : ri(11, 14);
	const rows = hero ? ri(4, 6) : 3;
	const cs = Math.min((x1 - x0) / cols, (y1 - y0) / rows);
	const ox = (x0 + x1) / 2 - (cs * cols) / 2;
	const oy = (y0 + y1) / 2 - (cs * rows) / 2;
	const cell = (i: number, j: number) =>
		[ox + (i + 0.5) * cs, oy + (j + 0.5) * cs] as [number, number];
	// a monotone-in-x walk with vertical wiggles
	let row = ri(0, rows - 1);
	const route: [number, number][] = [[0, row]];
	for (let i = 1; i < cols; i++) {
		const step = ri(-1, 1);
		const nr = Math.max(0, Math.min(rows - 1, row + step));
		if (nr !== row) route.push([i - 1, nr]);
		row = nr;
		route.push([i, row]);
	}
	const onRoute = new Set(route.map(([i, j]) => `${i},${j}`));
	let g = '';
	for (let i = 0; i < cols; i++)
		for (let j = 0; j < rows; j++) {
			const wall = !onRoute.has(`${i},${j}`) && R() < 0.2 && i > 0 && i < cols - 1;
			g += rect(ox + i * cs, oy + j * cs, cs, cs, {
				fill: wall ? C.stone : C.paper,
				w: 0.8,
				stroke: C.ink3
			});
			if (hero && !wall) {
				const [qx, qy] = cell(i, j);
				g += text(qx, qy + 3.5, (R() * 0.9).toFixed(2), {
					anchor: 'middle',
					size: 9,
					fill: C.ink3
				});
			}
		}
	const pts = route.map(([i, j]) => cell(i, j));
	const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
	const dur = 3 + route.length * 0.35;
	const [gx, gy] = pts[pts.length - 1];
	const trail = `<path d="${d}" pathLength="1" fill="none" stroke="${C.ultra}" stroke-width="2" stroke-dasharray="1" stroke-linecap="round" stroke-linejoin="round" opacity=".55"><animate attributeName="stroke-dashoffset" values="1;0;0" keyTimes="0;.85;1" dur="${f(dur)}s" repeatCount="indefinite"/></path>`;
	const agent = `<g><circle r="${f(cs * 0.24)}" fill="${C.ultra}" stroke="${C.ultra}"/>${motion(d, dur, false)}</g>`;
	const goal =
		circ(gx, gy, cs * 0.3, { fill: 'none', stroke: C.ultra, w: 1.5 }) +
		circ(gx, gy, cs * 0.12, { fill: C.ultra, stroke: C.ultra });
	return {
		body: g + trail + goal + agent,
		label: `GRIDWORLD · ${cols} × ${rows} · γ = ${(0.9 + R() * 0.09).toFixed(2)}`,
		note: 'Q(s, a) ← r + γ max Q(s′, a′)',
		still: dur * 0.5
	};
}

/** Unsupervised: scattered samples fall into clusters and drift back out. */
function unsup(c: Ctx): Out {
	const { R, ri, x0, x1, y0, y1, hero } = c;
	const k = ri(2, 4);
	const n = hero ? 54 : 40;
	const centres = Array.from({ length: k }, (_, i) => [
		x0 + ((i + 0.5) / k) * (x1 - x0) + (R() - 0.5) * 20,
		(y0 + y1) / 2 + (R() - 0.5) * (y1 - y0) * 0.45
	]);
	const dur = 7 + R() * 3;
	const kt = '0;.35;.65;1';
	let pts = '';
	for (let i = 0; i < n; i++) {
		const [mx, my] = centres[i % k];
		const ex = mx + (R() + R() - 1) * (x1 - x0) * 0.055;
		const ey = my + (R() + R() - 1) * (y1 - y0) * 0.14;
		const sx = x0 + R() * (x1 - x0);
		const sy = y0 + R() * (y1 - y0);
		const filled = i % k === 0;
		pts += `<circle cx="${f(ex)}" cy="${f(ey)}" r="${hero ? 3.4 : 2.7}" fill="${filled ? C.ink : C.paper}" stroke="${C.ink}" stroke-width="1">${an('cx', `${f(ex)};${f(sx)};${f(sx)};${f(ex)}`, dur, { kt })}${an('cy', `${f(ey)};${f(sy)};${f(sy)};${f(ey)}`, dur, { kt })}</circle>`;
	}
	const rings = centres
		.map(([mx, my]) =>
			circ(mx, my, (hero ? 36 : 24) + R() * 8, {
				fill: 'none',
				stroke: C.ultra,
				w: 1.2,
				op: 0,
				inner: an('opacity', '.9;0;0;.9', dur, { kt })
			}).replace('fill="none"', 'fill="none" stroke-dasharray="3 5"')
		)
		.join('');
	return {
		body: rings + pts,
		label: `LATENT SPACE · ${k} CLUSTERS · ${n} SAMPLES`,
		note: 'z = enc(x),   x̂ = dec(z)',
		still: 0
	};
}

/** Computer vision: a kernel slides over an image, one weighted sum per stop. */
function cv(c: Ctx): Out {
	const { R, ri, x0, x1, y0, y1, hero } = c;
	const K = R() < 0.3 ? 5 : 3;
	const N = K === 5 ? ri(8, 9) : hero ? ri(7, 9) : 7;
	const M = N - K + 1;
	const cs = Math.min((y1 - y0) / N, ((x1 - x0) * 0.4) / N);
	const ix = x0 + ((x1 - x0) * 0.5 - cs * N) / 2 + (hero ? 0 : 20);
	const iy = (y0 + y1) / 2 - (cs * N) / 2;
	const os = cs * Math.min(1.6, N / M);
	const ox = x0 + (x1 - x0) * 0.72 - (os * M) / 2;
	const oy = (y0 + y1) / 2 - (os * M) / 2;
	const shades = [C.paper, C.stone, '#C9C2B4', C.ink3];
	const phase = R() * 3;
	let img = '';
	for (let i = 0; i < N; i++)
		for (let j = 0; j < N; j++) {
			const v =
				Math.abs(Math.sin(i * 1.3 + phase) * Math.cos(j * 0.9 + phase * 0.7)) +
				(i > 1 && i < N - 2 && j > 1 && j < N - 2 ? 0.3 : 0);
			img += rect(ix + j * cs, iy + i * cs, cs, cs, {
				fill: shades[Math.min(3, Math.floor(v * 2.4))],
				w: 0.6,
				stroke: C.ink3
			});
		}
	let out = '';
	for (let i = 0; i < M; i++)
		for (let j = 0; j < M; j++)
			out += rect(ox + j * os, oy + i * os, os, os, { w: 0.8, stroke: C.ink3 });
	const stops: [number, number][] = [];
	for (let r = 0; r < M; r++) for (let q = 0; q < M; q++) stops.push([q, r]);
	const dur = stops.length * 0.55;
	const kt = stops.map((_, i) => f(i / stops.length)).join(';');
	const kvals = stops.map(([q, r]) => `${f(q * cs)} ${f(r * cs)}`).join(';');
	const ovals = stops.map(([q, r]) => `${f(q * os)} ${f(r * os)}`).join(';');
	const kern = `<g transform="translate(${f(ix)} ${f(iy)})"><g>${rect(0, 0, K * cs, K * cs, { fill: 'none', stroke: C.ultra, w: 2 })}${shift(kvals, dur, { kt, calc: 'discrete' })}</g></g>`;
	const cell = `<g transform="translate(${f(ox)} ${f(oy)})"><g>${rect(0, 0, os, os, { fill: C.ultra, stroke: C.ultra })}${shift(ovals, dur, { kt, calc: 'discrete' })}</g></g>`;
	const mid = (x0 + (x1 - x0) * 0.5 + ox) / 2 + (hero ? 0 : 10);
	const arrow =
		ln(mid - 20, (y0 + y1) / 2, mid + 14, (y0 + y1) / 2, { c: C.ink2, w: 1.1 }) +
		ARROW(mid + 14, (y0 + y1) / 2, 1);
	return {
		body: img + out + arrow + kern + cell,
		label: `CONV ${K} × ${K} · IMAGE ${N} × ${N} → MAP ${M} × ${M}`,
		note: 'y[i, j] = Σ x[i + m, j + n] · w[m, n]',
		still: dur * 0.3
	};
}

/** Agentic systems: a plan, act, observe loop with a signal travelling around it. */
function agent(c: Ctx): Out {
	const { R, ri, x0, x1, y0, y1, hero } = c;
	const names = ['plan', 'tool call', 'observe', 'reflect', 'memory', 'act', 'retrieve', 'verify'];
	const n = hero ? ri(4, 6) : ri(5, 7);
	const start = ri(0, names.length - 1);
	const steps = Array.from({ length: n }, (_, i) => names[(start + i * 3) % names.length]);
	const cx = (x0 + x1) / 2;
	const cy = (y0 + y1) / 2;
	const rx = (x1 - x0) / 2 - (hero ? 40 : 54);
	const ry = (y1 - y0) / 2 - 4;
	const at = (t: number) => [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] as [number, number];
	const rot = R() * 6.28;
	const orbit = `M${f(cx + rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 1 ${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 1 ${f(cx + rx)} ${f(cy)}Z`;
	const total = n * 1.3;
	let boxes = '';
	for (let i = 0; i < n; i++) {
		const [x, y] = at(rot + (i / n) * Math.PI * 2);
		const w = steps[i].length * (hero ? 7.6 : 6.4) + 20;
		const h = hero ? 26 : 20;
		boxes +=
			rect(x - w / 2, y - h / 2, w, h, { rx: h / 2 }) +
			text(x, y + 3.5, steps[i], { anchor: 'middle', size: hero ? 11 : 9.5 });
		boxes += `<g opacity="0">${rect(x - w / 2, y - h / 2, w, h, { rx: h / 2, fill: 'none', stroke: C.ultra, w: 2 })}${slot(i, n, total)}</g>`;
	}
	const dot = `<g>${circ(0, 0, hero ? 5 : 4, { fill: C.ultra, stroke: C.ultra })}<animateMotion dur="${f(total)}s" repeatCount="indefinite" path="${orbit}" rotate="0"/></g>`;
	const path = `<path d="${orbit}" fill="none" stroke="${C.ink3}" stroke-width="1" stroke-dasharray="3 5"/>`;
	return {
		body: path + boxes + dot,
		label: `AGENT LOOP · ${n} STEPS`,
		note: 'while not done: plan → act → observe',
		still: 0.5
	};
}

/** Inference, distributed & production: requests batch up and flow into the servers. */
function infra(c: Ctx): Out {
	const { R, ri, X, Y, x0, x1, y0, y1, hero } = c;
	const lanes = hero ? ri(3, 5) : ri(2, 3);
	const sq = hero ? 14 : 11;
	const bx = X(0.5);
	const sw = hero ? 64 : 54;
	const sx0 = x1 - sw;
	const dur = 4 + R() * 2;
	const per = hero ? ri(4, 6) : ri(5, 7);
	let q = '';
	for (let l = 0; l < lanes; l++) {
		const y = Y((l + 0.5) / lanes) - sq / 2;
		q += ln(x0, y + sq / 2, bx + 24, y + sq / 2, { c: C.ink3, w: 0.6, op: 0.5, dash: '2 4' });
		for (let i = 0; i < per; i++) {
			const span = bx - x0 - 8;
			q += `<g>${rect(0, y, sq, sq, { rx: 2, fill: i % 4 === 0 ? C.ultra : C.paper, stroke: i % 4 === 0 ? C.ultra : C.ink, inner: an('opacity', '0;1;1;0', dur, { kt: '0;.12;.85;1', begin: -((i / per) * dur + R() * 0.4) }) })}${shift(`${f(x0)} 0;${f(x0 + span)} 0`, dur, { begin: -((i / per) * dur + R() * 0.4) })}</g>`;
		}
	}
	// squares are drawn at x=0, translated along the lane; fade handled by clipping at the batcher
	const batch = rect(bx + 6, y0 - 4, 20, y1 - y0 + 8, {
		fill: 'none',
		stroke: C.ultra,
		dash: '4 4',
		w: 1.3
	});
	const servers = ri(2, 3);
	let sv = '';
	for (let s = 0; s < servers; s++) {
		const h = (y1 - y0) / servers - 8;
		const y = y0 + s * ((y1 - y0) / servers) + 4;
		const fill1 = (h - 24) * (0.3 + R() * 0.3);
		const fill2 = (h - 24) * (0.65 + R() * 0.3);
		sv +=
			rect(sx0, y, sw, h, { rx: 4 }) +
			`<rect x="${f(sx0 + 6)}" y="${f(y + h - 6 - fill1)}" width="${f(sw - 12)}" height="${f(fill1)}" fill="${C.ultra}" opacity=".85">${an('height', `${f(fill1)};${f(fill2)};${f(fill1)}`, dur, { begin: -s })}${an('y', `${f(y + h - 6 - fill1)};${f(y + h - 6 - fill2)};${f(y + h - 6 - fill1)}`, dur, { begin: -s })}</rect>` +
			text(sx0 + sw / 2, y + 12, `gpu${s}`, { anchor: 'middle', size: 9, fill: C.ink3 });
	}
	const mid = (bx + 26 + sx0) / 2;
	const arrow =
		ln(bx + 30, (y0 + y1) / 2, sx0 - 8, (y0 + y1) / 2, { c: C.ink2, w: 1.1 }) +
		ARROW(sx0 - 8, (y0 + y1) / 2, 1);
	const bsz = ri(4, 32);
	return {
		body:
			q +
			batch +
			arrow +
			sv +
			text(mid, y0 - 8, 'batch', { anchor: 'middle', size: 9.5, fill: C.ultra }),
		label: `SERVING · ${lanes} STREAMS → ${servers} GPUS`,
		note: `continuous batching · batch = ${bsz} · p99 < ${ri(80, 400)} ms`,
		still: 0
	};
}

/** Sequence models & attention: an unrolled recurrent chain with a hidden-state pulse. */
function seq(c: Ctx): Out {
	const { ri, X, Y, hero } = c;
	const T = hero ? ri(5, 7) : ri(6, 9);
	const bw = Math.min(hero ? 62 : 52, ((X(1) - X(0)) / T) * 0.62);
	const bh = hero ? 44 : 30;
	const cy = Y(0.5);
	const step = (X(1) - X(0)) / T;
	const cxs = Array.from({ length: T }, (_, i) => X(0) + step * (i + 0.5));
	let g = '';
	const total = T * 0.9 + 0.8;
	cxs.forEach((x, i) => {
		g +=
			rect(x - bw / 2, cy - bh / 2, bw, bh, { rx: 6 }) +
			text(x, cy + 4, `h${i + 1}`, { anchor: 'middle', size: hero ? 12 : 10.5 });
		g +=
			ln(x, cy + bh / 2, x, Y(1), { c: C.ink3, w: 0.9 }) +
			`<path d="M${f(x - 3.5)} ${f(cy + bh / 2 + 7)}L${f(x)} ${f(cy + bh / 2 + 2)}L${f(x + 3.5)} ${f(cy + bh / 2 + 7)}" fill="none" stroke="${C.ink3}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>`;
		g += circ(x, Y(1) + 6, 3.5, { fill: C.ink, stroke: C.ink });
		g += ln(x, Y(0), x, cy - bh / 2, { c: C.ink3, w: 0.9, dash: '2 3' });
		if (i < T - 1)
			g +=
				ln(x + bw / 2, cy, cxs[i + 1] - bw / 2, cy, { c: C.ink2, w: 1.1 }) +
				ARROW(cxs[i + 1] - bw / 2, cy, 1);
		g += `<g opacity="0">${rect(x - bw / 2, cy - bh / 2, bw, bh, { rx: 6, fill: 'none', stroke: C.ultra, w: 2 })}${slot(i, T, total)}</g>`;
	});
	const path = `M${f(cxs[0])} ${f(cy)}L${f(cxs[T - 1])} ${f(cy)}`;
	g += `<g>${circ(0, 0, hero ? 5 : 4, { fill: C.ultra, stroke: C.ultra })}${motion(path, total, false)}</g>`;
	// the attention skip: the last state looks back at earlier ones
	const last = cxs[T - 1];
	const looks = Array.from({ length: Math.min(3, T - 1) }, () => ri(0, T - 2));
	for (const k of new Set(looks)) {
		const top = Y(0) - 2;
		g += `<path d="M${f(last)} ${f(cy - bh / 2)}C${f(last)} ${f(top - 10)} ${f(cxs[k])} ${f(top - 10)} ${f(cxs[k])} ${f(cy - bh / 2)}" fill="none" stroke="${C.ultra}" stroke-width="1.1" stroke-dasharray="3 4" opacity=".7"/>`;
	}
	return {
		body: g,
		label: `UNROLLED OVER ${T} STEPS`,
		note: 'hₜ = f(hₜ₋₁, xₜ), then attend over every earlier hₛ',
		still: total * 0.3
	};
}

const MAKE: Record<Family, (c: Ctx) => Out> = {
	nn,
	opt,
	transformer,
	classical,
	rl,
	unsup,
	cv,
	agent,
	infra,
	seq
};
const TITLE: Record<Family, string> = {
	nn: 'a layered neural network with an activation path lighting up layer by layer',
	opt: 'a loss curve with two optimizers rolling down it',
	transformer: 'a row of tokens with attention arcs from one query token at a time',
	classical: 'two classes of points separated by a swaying margin classifier',
	rl: 'an agent walking a gridworld to its goal',
	unsup: 'samples gathering into clusters in a latent space',
	cv: 'a convolution kernel sliding over an image and filling a feature map',
	agent: 'an agent loop of plan, act and observe steps',
	infra: 'requests batching into GPU servers',
	seq: 'an unrolled recurrent chain with a hidden-state pulse'
};

function render(family: Family, seed: string, hero: boolean): string {
	const R = mulberry(hash(`${family}:${seed}`));
	const W = hero ? 640 : 740;
	const H = hero ? 400 : 190;
	const m = hero ? 40 : 28;
	const x0 = m;
	const x1 = W - m;
	const y0 = hero ? 64 : 38;
	const y1 = H - (hero ? 58 : 36);
	const c: Ctx = {
		R,
		ri: (a, b) => a + Math.floor(R() * (b - a + 1)),
		pick: (arr) => arr[Math.floor(R() * arr.length)],
		W,
		H,
		hero,
		x0,
		x1,
		y0,
		y1,
		X: (u) => x0 + u * (x1 - x0),
		Y: (v) => y0 + v * (y1 - y0),
		seed
	};
	const out = MAKE[family](c);
	const gid = `pg-${hash(`${family}${seed}${hero}`).toString(36)}`;
	const grid = `<defs><pattern id="${gid}" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="${C.grid}" stroke-width="1"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#${gid})" opacity=".9"/>`;
	const frame =
		text(m, hero ? 30 : 20, out.label, { ls: '.08em', size: hero ? 11 : 10 }) +
		text(m, H - (hero ? 20 : 12), out.note, { serif: true, size: hero ? 20 : 17 });
	const dot = `<rect x="${W - m - 7}" y="${hero ? 23 : 13}" width="7" height="7" fill="${C.ultra}"/>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" class="pf" viewBox="0 0 ${W} ${H}" role="img" aria-label="${TITLE[family]}" data-still="${out.still ?? 1}">${grid}${out.body}${frame}${dot}</svg>`;
}

/** The wide strip shown with each topic on the /papers track page. */
export function topicFigure(topicSlug: string): string {
	const family = familyOf(topicSlug);
	return render(family, `topic-${topicSlug}`, false);
}

/** The paper header figure: the topic's family, drawn from the paper's slug. */
export function heroFigure(topicSlug: string, paperSlug: string): string {
	return render(familyOf(topicSlug), paperSlug, true);
}
