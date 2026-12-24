// Pen-and-ink sketch plates for the Inference theory chapters (DESIGN.md section 6).
// Run: node processes/inference/build-figures.mjs
// Writes data/inference/theory/<chapter>/figures/<name>.svg. Output is deterministic (seeded jitter).
// Only the design-system hexes are used, so tokens.css repaints every plate in dark mode.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const C = {
	ink: '#171820',
	ink2: '#4A4B55',
	ink3: '#8A8780',
	red: '#D11F1F',
	tint: '#F8DADA',
	paper: '#FBF9F5',
	stone: '#E7E1D6',
	grid: '#E9E3D8'
};

let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const j = (a = 1.1) => (rnd() - 0.5) * 2 * a;
const f = (n) => +n.toFixed(1);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const path = (d, o = {}) =>
	`<path d="${d}" fill="none" stroke="${o.c ?? C.ink}" stroke-width="${o.w ?? 1.2}" stroke-linecap="round" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
// one hand-drawn stroke: a slightly bowed curve with jittered ends
const stroke = (x1, y1, x2, y2, o) =>
	path(
		`M${f(x1 + j())} ${f(y1 + j())}Q${f((x1 + x2) / 2 + j(2.2))} ${f((y1 + y2) / 2 + j(2.2))} ${f(x2 + j())} ${f(y2 + j())}`,
		o
	);
const line = (x1, y1, x2, y2, o = {}) =>
	stroke(x1, y1, x2, y2, o) +
	(o.dash ? '' : stroke(x1, y1, x2, y2, { ...o, w: (o.w ?? 1.2) * 0.55 }));
const box = (x, y, w, h, o = {}) => {
	let s = o.fill
		? `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${o.fill}"/>`
		: '';
	if (o.hatch)
		for (let k = 7; k < w + h; k += 8) {
			const x1 = x + Math.min(k, w);
			const y1 = y + Math.max(0, k - w);
			const x2 = x + Math.max(0, k - h);
			const y2 = y + Math.min(k, h);
			s += path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, { c: C.ink3, w: 0.7 });
		}
	if (o.noStroke) return s;
	const e = { c: o.c, w: o.w, dash: o.dash };
	return (
		s +
		line(x, y, x + w, y, e) +
		line(x + w, y, x + w, y + h, e) +
		line(x + w, y + h, x, y + h, e) +
		line(x, y + h, x, y, e)
	);
};
const arrow = (x1, y1, x2, y2, o = {}) => {
	const a = Math.atan2(y2 - y1, x2 - x1);
	const head = (d) => `${f(x2 - Math.cos(a + d) * 8)} ${f(y2 - Math.sin(a + d) * 8)}`;
	return line(x1, y1, x2, y2, o) + path(`M${head(0.45)}L${f(x2)} ${f(y2)}L${head(-0.45)}`, o);
};
const text = (x, y, s, o = {}) =>
	`<text x="${f(x)}" y="${f(y)}" text-anchor="${o.a ?? 'middle'}" fill="${o.c ?? C.ink}" font-family="${o.serif ? "'Instrument Serif', serif" : "'Geist Mono', ui-monospace, monospace"}"${o.serif ? ' font-style="italic"' : ''} font-size="${o.s ?? (o.serif ? 17 : 11)}">${esc(s)}</text>`;
const note = (x, y, s, o = {}) => text(x, y, s, { serif: true, c: C.ink2, ...o });
const label = (x, y, w, h, s, o = {}) =>
	box(x, y, w, h, o) +
	text(x + w / 2, y + h / 2 + 4, s, { s: o.s, c: o.tc ?? (o.fill === C.red ? C.paper : C.ink) });

const W = 720;
function plate(h, alt, body) {
	let grid = '';
	for (let x = 24; x < W; x += 24) grid += `M${x} 0V${h}`;
	for (let y = 24; y < h; y += 24) grid += `M0 ${y}H${W}`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(alt)}"><path d="${grid}" fill="none" stroke="${C.grid}" stroke-width="1"/>${body()}</svg>\n`;
}

// Figures are keyed by the chapter folder's number.
const F = {};
const fig = (ch, name, h, alt, body) => ((F[`${ch}/${name}`] = { h, alt, body }), undefined);

fig(
	'01',
	'bpe-merges',
	270,
	'BPE merges characters of the word newest into larger subwords',
	() => {
		const rows = [
			['start', ['n', 'e', 'w', 'e', 's', 't']],
			['merge e+s', ['n', 'e', 'w', 'es', 't']],
			['merge es+t', ['n', 'e', 'w', 'est']],
			['merge n+e, ne+w', ['new', 'est']]
		];
		let s = '';
		rows.forEach(([name, toks], r) => {
			const y = 22 + r * 52;
			s += text(150, y + 21, name, { a: 'end', c: C.ink3 });
			let x = 176;
			toks.forEach((t) => {
				const w = 24 + t.length * 22;
				const merged = t.length > 1;
				s += label(x, y, w, 32, t, { fill: merged ? C.tint : C.paper, s: 13 });
				x += w + 8;
			});
			s += text(600, y + 21, `${toks.length} tokens`, { c: C.ink2 });
		});
		return s + note(360, 250, 'each merge is one rule, learned from corpus pair counts');
	}
);

fig('01', 'utf8-stream', 232, 'A four byte emoji split across three tokens', () => {
	let s = text(96, 45, 'bytes', { a: 'end', c: C.ink3 });
	['F0', '9F', '98', '80'].forEach((b, i) => (s += label(116 + i * 90, 24, 78, 34, b, { s: 13 })));
	s += text(96, 117, 'tokens', { a: 'end', c: C.ink3 });
	s += label(116, 96, 168, 34, 'id 9468', { fill: C.stone });
	s += label(296, 96, 78, 34, 'id 250', { fill: C.stone });
	s += label(386, 96, 78, 34, 'id 222', { fill: C.stone });
	s += arrow(200, 62, 200, 92) + arrow(335, 62, 335, 92) + arrow(425, 62, 425, 92);
	s += text(96, 182, 'screen', { a: 'end', c: C.ink3 });
	s += label(116, 162, 168, 34, 'hold', { dash: '4 4' });
	s += label(296, 162, 78, 34, 'hold', { dash: '4 4' });
	s += label(386, 162, 78, 34, '\u{1F600}', { fill: C.tint, s: 18 });
	return (
		s +
		note(590, 120, 'nothing is printable') +
		note(590, 142, 'until byte four arrives') +
		note(590, 182, '(token ids illustrative)')
	);
});

fig(
	'02',
	'architectures',
	280,
	'Attention masks for encoder only, encoder decoder and decoder only',
	() => {
		let s = '';
		const grid = (x, title, fn) => {
			s += text(x + 80, 30, title, { s: 12 });
			for (let r = 0; r < 6; r++)
				for (let c = 0; c < 6; c++) {
					const on = fn(r, c);
					s += box(x + c * 27, 48 + r * 27, 24, 24, { fill: on ? C.tint : C.stone, w: 0.8 });
				}
		};
		grid(48, 'encoder-only', () => true);
		grid(280, 'cross-attention', () => true);
		grid(512, 'decoder-only', (r, c) => c <= r);
		s += note(128, 236, 'every token reads all') + note(360, 236, 'target rows read source');
		s += note(592, 236, 'row i reads columns 0..i');
		return s + note(360, 265, 'rows are queries, columns are keys');
	}
);

fig(
	'02',
	'forward-pass',
	250,
	'Token ids pass through embedding, L transformer blocks and unembedding to logits',
	() => {
		let s = label(20, 92, 92, 44, 'ids [T]', { fill: C.paper });
		s += label(146, 92, 104, 44, 'embed E', { fill: C.paper });
		s += box(300, 62, 168, 104, { fill: C.paper }) + box(292, 54, 168, 104, { fill: C.paper });
		s += label(308, 68, 136, 32, 'attention') + label(308, 110, 136, 32, 'MLP');
		s += label(502, 92, 82, 44, 'norm') + label(618, 92, 82, 44, 'logits', { fill: C.tint });
		s += arrow(114, 114, 143, 114) + arrow(252, 114, 289, 114) + arrow(470, 114, 499, 114);
		s += arrow(586, 114, 615, 114);
		s += text(376, 186, 'x L layers') + text(198, 160, '|V| x d', { c: C.ink3 });
		s += text(660, 160, '[T, |V|]', { c: C.ink3 });
		return s + note(360, 226, 'only the last row of logits chooses the next token');
	}
);

fig(
	'03',
	'phases',
	280,
	'Prefill multiplies the weights by many tokens at once, decode by one',
	() => {
		let s = '';
		const panel = (x, title, rows, sub) => {
			s += text(x + 150, 28, title, { s: 13 });
			s += label(x + 20, 52, 130, 130, 'W  (d x d)', { fill: C.stone });
			s += text(x + 172, 122, '×', { s: 20 });
			for (let i = 0; i < rows; i++)
				s += box(x + 194 + i * 9, 52, 7, 130, { fill: C.tint, w: 0.8 });
			s += note(x + 150, 218, sub);
		};
		panel(20, 'prefill: P tokens', 12, 'one weight read, P results');
		panel(380, 'decode: 1 token', 1, 'one weight read, one result');
		s += line(360, 20, 360, 232, { dash: '4 5', c: C.ink3 });
		return s + note(360, 262, 'the red columns are the only useful work per read of W');
	}
);

fig(
	'03',
	'roofline',
	320,
	'Roofline chart with batch one decode on the slope and prefill on the flat roof',
	() => {
		const X = (v) => 90 + (Math.log10(v) + 0.3) * 150;
		const Y = (v) => 260 - (Math.log10(v) - 0) * 66;
		let s = arrow(90, 262, 690, 262) + arrow(90, 262, 90, 24);
		s += text(390, 302, 'arithmetic intensity (FLOP / byte, log)', { c: C.ink3 });
		s += text(96, 18, 'TFLOP/s (log)', { a: 'start', c: C.ink3 });
		s += line(X(0.6), Y(2.0), X(295), Y(989), { w: 2 });
		s += line(X(295), Y(989), X(2000), Y(989), { w: 2 });
		s += line(X(295), Y(989), X(295), 262, { dash: '3 4', c: C.ink3 });
		s += text(X(295), 278, '295');
		for (const [v, name] of [
			[1, '1'],
			[32, '32'],
			[1024, '1024']
		])
			s += text(X(v), 278, name);
		const dot = (v, n, dy) => {
			const y = Y(Math.min(989, v * 3.35));
			s += `<circle cx="${f(X(v))}" cy="${f(y)}" r="6" fill="${C.red}"/>` + text(X(v), y + dy, n);
		};
		dot(1, 'decode B=1', 24);
		dot(32, 'decode B=32', 24);
		dot(1024, 'prefill P=1024', -14);
		return s + note(250, 70, 'slope = bandwidth') + note(590, 92, 'roof = peak FLOP/s');
	}
);

fig(
	'04',
	'generation-loop',
	250,
	'The generation loop: forward, filter, pick, append, check for end',
	() => {
		let s = '';
		const steps = ['context ids', 'model forward', 'filter logits', 'pick next id'];
		steps.forEach((t, i) => {
			s += label(20 + i * 178, 56, 144, 46, t, { fill: i === 3 ? C.tint : C.paper });
			if (i < 3) s += arrow(166 + i * 178, 79, 196 + i * 178, 79);
		});
		s += line(626, 104, 626, 170) + line(626, 170, 92, 170) + arrow(92, 170, 92, 106);
		s += text(360, 162, 'append id, if it is not <eos> and budget remains');
		s += arrow(700, 79, 716, 79);
		return s + note(360, 216, 'one trip round the loop = one output token');
	}
);

fig(
	'05',
	'causal-attention',
	300,
	'Scores are masked above the diagonal and then normalised row by row',
	() => {
		const words = ['The', 'cat', 'sat', 'down'];
		const w = [[1], [0.3, 0.7], [0.1, 0.6, 0.3], [0.05, 0.25, 0.55, 0.15]];
		let s = '';
		words.forEach((word, i) => {
			s += text(176, 84 + i * 46, word, { a: 'end' });
			s += text(208 + i * 46, 46, word);
			for (let k = 0; k < 4; k++) {
				const x = 186 + k * 46;
				const y = 58 + i * 46;
				if (k > i) s += box(x, y, 42, 42, { hatch: true, w: 0.8 });
				else {
					s += `<rect x="${x}" y="${y}" width="42" height="42" fill="${C.red}" opacity="${f(0.1 + w[i][k] * 0.6)}"/>`;
					s += box(x, y, 42, 42, { w: 0.8 }) + text(x + 21, y + 26, w[i][k].toFixed(2));
				}
			}
		});
		s += note(520, 92, 'hatched: future keys,') + note(520, 114, 'score set to -inf');
		s += note(520, 170, 'each row sums to 1');
		return s + note(520, 214, '(illustrative weights)') + text(278, 270, 'keys  →', { c: C.ink3 });
	}
);

fig(
	'05',
	'head-variants',
	280,
	'Multi head, grouped query and multi query attention share key value heads differently',
	() => {
		let s = '';
		const panel = (x, name, kv, sub) => {
			s += text(x + 100, 26, name, { s: 13 });
			for (let q = 0; q < 8; q++) s += label(x + q * 25, 46, 21, 30, 'q', { s: 10 });
			const g = 8 / kv;
			for (let k = 0; k < kv; k++) {
				const cx = x + k * g * 25 + (g * 25 - 4) / 2;
				s += label(cx - 10, 150, 21, 30, 'kv', { fill: C.tint, s: 9 });
				for (let q = 0; q < g; q++) s += line(x + (k * g + q) * 25 + 10, 78, cx, 148, { w: 0.8 });
			}
			s += note(x + 100, 214, sub);
		};
		panel(20, 'MHA', 8, '8 caches');
		panel(260, 'GQA', 2, '2 caches, 4× smaller');
		panel(500, 'MQA', 1, '1 cache, 8× smaller');
		return s + note(360, 256, 'query heads stay at 8 in all three; only the stored heads change');
	}
);

fig('06', 'kv-growth', 270, 'The key value cache grows by one column per decode step', () => {
	let s = text(30, 92, 'K', { s: 16 }) + text(30, 162, 'V', { s: 16 });
	for (let t = 0; t < 14; t++) {
		const fresh = t === 13;
		const o = { fill: fresh ? C.red : t < 9 ? C.stone : C.tint, w: 0.8 };
		s += box(50 + t * 34, 58, 29, 56, o) + box(50 + t * 34, 128, 29, 56, o);
	}
	s += line(50, 200, 350, 200) + text(200, 218, 'written by prefill');
	s += line(356, 200, 520, 200) + text(436, 218, 'earlier decode steps');
	s += arrow(628, 34, 500, 56) + note(640, 30, 'new this step');
	return (
		s + note(360, 252, 'the new query reads every column, so each step reads more than the last')
	);
});

fig('06', 'prefix-cache', 260, 'Two requests share their first blocks and diverge later', () => {
	let s = '';
	const row = (y, name, blocks) => {
		s += text(96, y + 22, name, { a: 'end' });
		blocks.forEach(([t, fill], i) => (s += label(112 + i * 98, y, 90, 34, t, { fill })));
	};
	row(40, 'request 1', [
		['sys 0', C.stone],
		['sys 1', C.stone],
		['sys 2', C.stone],
		['user A', C.paper],
		['A...', C.paper]
	]);
	row(128, 'request 2', [
		['sys 0', C.stone],
		['sys 1', C.stone],
		['sys 2', C.stone],
		['user B', C.tint],
		['B...', C.tint]
	]);
	for (let i = 0; i < 3; i++) s += arrow(157 + i * 98, 76, 157 + i * 98, 126);
	s += note(255, 200, 'hash matches: reuse') + note(500, 200, 'first mismatch: compute from here');
	return s + text(360, 236, 'hash(block k) = H( hash(block k-1), tokens in block k )');
});

fig(
	'07',
	'truncation',
	290,
	'Top k, top p and min p cut the same sorted distribution at different places',
	() => {
		const p = [0.42, 0.23, 0.14, 0.09, 0.06, 0.03, 0.02, 0.01];
		let s = arrow(60, 220, 690, 220);
		p.forEach((v, i) => {
			const h = v * 380;
			s += box(84 + i * 74, 220 - h, 46, h, { fill: i < 4 ? C.tint : C.stone });
			s += text(107 + i * 74, 212 - h, v.toFixed(2));
		});
		const cut = (k, name, y) => {
			const x = 84 + k * 74 - 14;
			s += line(x, 40, x, 232, { c: C.red, dash: '5 4' }) + text(x, y, name);
		};
		cut(3, 'top-k = 3', 250);
		cut(4, 'top-p = 0.85', 268);
		cut(5, 'min-p = 0.1', 250);
		return s + note(590, 70, 'one model output,') + note(590, 92, 'three candidate sets');
	}
);

fig(
	'07',
	'holdback',
	230,
	'A streaming server holds back the suffix that could become a stop string',
	() => {
		let s = text(360, 28, 'stop string:  </end>', { s: 13 });
		const chars = ['h', 'e', 'l', 'l', 'o', ' ', '<', '/'];
		chars.forEach((c, i) => {
			const held = i >= 6;
			s += label(150 + i * 52, 70, 46, 40, c, { fill: held ? C.tint : C.paper, s: 15 });
		});
		s += line(150, 126, 456, 126) + note(302, 152, 'safe to send');
		s += line(464, 126, 560, 126, { c: C.red }) + note(512, 152, 'hold', { c: C.ink });
		return s + note(360, 204, 'held text is a proper prefix of the stop string');
	}
);

fig('08', 'timeline', 250, 'Time to first token and inter token latency on one request', () => {
	const X = (t) => 60 + t * 540;
	let s = arrow(40, 130, 700, 130);
	s +=
		box(X(0), 108, X(0.2) - X(0), 22, { hatch: true }) +
		box(X(0.2), 108, X(0.5) - X(0.2), 22, { fill: C.tint });
	s += text((X(0) + X(0.2)) / 2, 100, 'queue') + text((X(0.2) + X(0.5)) / 2, 100, 'prefill');
	for (const t of [0.5, 0.56, 0.62, 0.68, 1.05])
		s += line(X(t), 108, X(t), 130, { c: C.red, w: 2.4 });
	s += line(X(0), 66, X(0.5), 66) + text((X(0) + X(0.5)) / 2, 58, 'TTFT 500 ms');
	s += line(X(0.68), 66, X(1.05), 66) + text((X(0.68) + X(1.05)) / 2, 58, 'one 370 ms stall');
	s += text(X(0), 152, '0') + text(X(0.5), 152, '0.50 s') + text(X(1.05), 152, '1.05 s');
	return s + note(360, 204, 'the average hides the stall; the reader sees it');
});

fig(
	'08',
	'batch-window',
	270,
	'A batch closes when it is full or when its wait window expires',
	() => {
		const X = (t) => 60 + t * 20;
		let s = arrow(40, 150, 700, 150);
		const reqs = [
			[0, 'a'],
			[2, 'b'],
			[3, 'c'],
			[14, 'd'],
			[15, 'e'],
			[16, 'f'],
			[17, 'g'],
			[18, 'h']
		];
		for (const [t, n] of reqs) s += arrow(X(t), 108, X(t), 146) + text(X(t), 100, n);
		for (const t of [0, 10, 17, 28]) s += text(X(t), 172, `${t} ms`);
		const brace = (a, b, n) =>
			line(X(a), 190, X(b), 190) +
			line(X(a), 182, X(a), 190) +
			line(X(b), 182, X(b), 190) +
			text((X(a) + X(b)) / 2, 210, n);
		s +=
			brace(0, 10, 'timeout: a b c') + brace(14, 17, 'full: d e f g') + brace(18, 28, 'timeout: h');
		return s + note(360, 250, 'max_batch_size = 4, max_wait = 10 ms') + note(360, 44, 'arrivals');
	}
);

fig(
	'09',
	'int8-grid',
	270,
	'One outlier stretches the integer grid and small values collapse to zero',
	() => {
		let s = '';
		const axis = (y, max, title) => {
			const X = (v) => 360 + (v / max) * 300;
			s += line(60, y, 660, y) + text(60, y - 26, title, { a: 'start' });
			for (let k = -8; k <= 8; k++)
				s += line(X((k / 8) * max), y - 5, X((k / 8) * max), y + 5, { w: 0.8 });
			for (const v of [-0.5, 0.02, 1.27, max > 2 ? 12.7 : null])
				if (v !== null) s += `<circle cx="${f(X(v))}" cy="${y}" r="5" fill="${C.red}"/>`;
			s += text(X(-max), y + 24, String(-max)) + text(X(max), y + 24, String(max));
			s += text(360, y + 24, '0');
		};
		axis(70, 1.27, 'max |x| = 1.27, step 0.01');
		axis(178, 12.7, 'add one outlier 12.7, step 0.1');
		return s + note(360, 250, '0.02 now rounds to 0: the outlier spent the resolution');
	}
);

fig('09', 'per-channel', 260, 'Each output channel of the weight matrix gets its own scale', () => {
	let s = '';
	[
		['10.0', 's = 0.0787'],
		['0.05', 's = 0.00039'],
		['0.8', 's = 0.0063']
	].forEach(([m, sc], r) => {
		for (let c = 0; c < 8; c++)
			s += box(200 + c * 40, 44 + r * 44, 36, 36, { fill: r === 0 ? C.tint : C.paper });
		s +=
			text(184, 67 + r * 44, `max ${m}`, { a: 'end' }) + text(536, 67 + r * 44, sc, { a: 'start' });
	});
	s += text(360, 26, 'W: rows are output channels');
	return (
		s +
		note(360, 214, 'one scale per row costs 4 bytes per row') +
		note(360, 238, 'and leaves the dot product in integers')
	);
});

fig('10', 'mla', 270, 'MLA stores one small latent vector per token and expands it on read', () => {
	let s = label(30, 100, 100, 46, 'x  (d)', { fill: C.paper });
	s += arrow(134, 123, 214, 123) + text(174, 112, 'W_DKV');
	s += label(218, 92, 116, 62, 'c  (512)', { fill: C.tint });
	s += arrow(338, 110, 436, 66) + text(372, 76, 'W_UK');
	s += arrow(338, 136, 436, 180) + text(372, 180, 'W_UV');
	s += label(440, 40, 250, 46, 'K  (H x d_head)', { dash: '5 4' });
	s += label(440, 160, 250, 46, 'V  (H x d_head)', { dash: '5 4' });
	s += note(276, 188, 'only c is cached') + note(565, 122, 'rebuilt, or folded into W_Q and W_O');
	return s + note(360, 248, 'dashed boxes are never stored per token');
});

fig('10', 'paged', 290, 'Logical blocks of two requests map to scattered physical blocks', () => {
	let s = text(120, 26, 'block tables') + text(480, 26, 'physical KV blocks');
	const owner = { 0: 'A', 1: 'B', 2: 'A', 4: 'A', 5: 'B' };
	for (let i = 0; i < 8; i++) {
		const x = 300 + (i % 4) * 96;
		const y = 66 + Math.floor(i / 4) * 80;
		s += label(x, y, 82, 52, owner[i] ? `${i}: ${owner[i]}` : `${i}: free`, {
			fill: owner[i] === 'A' ? C.tint : owner[i] === 'B' ? C.stone : C.paper,
			dash: owner[i] ? undefined : '4 4'
		});
	}
	s += label(30, 62, 180, 40, 'A: [0, 2, 4]', { fill: C.tint });
	s += label(30, 150, 180, 40, 'B: [1, 5]', { fill: C.stone });
	s += arrow(212, 82, 296, 90) + arrow(212, 170, 296, 160);
	return (
		s +
		note(360, 240, 'no request needs contiguous memory') +
		note(360, 266, 'waste is at most one partial block per sequence')
	);
});

fig(
	'10',
	'speculative',
	270,
	'The target verifies four drafted tokens in one pass and keeps the accepted prefix',
	() => {
		let s =
			text(110, 50, 'draft proposes', { a: 'end' }) + text(110, 140, 'target checks', { a: 'end' });
		['x1', 'x2', 'x3', 'x4'].forEach((t, i) => {
			const x = 132 + i * 108;
			s += label(x, 28, 86, 36, t) + arrow(x + 43, 68, x + 43, 114);
			s += label(x, 118, 86, 36, ['accept', 'accept', 'reject', 'drop'][i], {
				fill: i < 2 ? C.tint : i === 2 ? C.stone : C.paper,
				hatch: i === 3
			});
		});
		s += label(348, 192, 86, 36, "x3'", { fill: C.red }) + arrow(391, 158, 391, 188);
		s += note(560, 214, 'resampled from max(0, p - q)');
		return (
			s + note(360, 254, 'this round emits x1, x2, x3 prime: three tokens for one target pass')
		);
	}
);

fig('11', 'nf4-levels', 210, 'NF4 levels crowd near zero where Gaussian weights are dense', () => {
	const X = (v) => 360 + v * 300;
	const nf4 = [
		-1, -0.696, -0.525, -0.395, -0.284, -0.185, -0.091, 0, 0.08, 0.161, 0.246, 0.338, 0.441, 0.563,
		0.723, 1
	];
	let s = line(60, 70, 660, 70) + line(60, 150, 660, 150);
	s +=
		text(60, 46, 'uniform INT4, -7..7', { a: 'start' }) +
		text(60, 126, 'NF4, 16 fixed levels', { a: 'start' });
	for (let k = -7; k <= 7; k++) s += line(X(k / 7), 60, X(k / 7), 80);
	for (const v of nf4) s += line(X(v), 139, X(v), 161, { c: C.red, w: 1.8 });
	return s + text(X(-1), 184, '-1') + text(X(0), 184, '0') + text(X(1), 184, '1');
});

fig('11', 'fp8-bits', 230, 'E4M3 has one sign, four exponent and three mantissa bits', () => {
	let s = '';
	['S', 'E', 'E', 'E', 'E', 'M', 'M', 'M'].forEach((b, i) => {
		s += label(172 + i * 47, 40, 43, 48, b, {
			fill: i === 0 ? C.stone : i < 5 ? C.tint : C.paper,
			s: 15
		});
	});
	s +=
		text(193, 112, 'sign') +
		text(310, 112, 'exponent: range') +
		text(478, 112, 'mantissa: precision');
	s += text(360, 156, 'x = (-1)^S × 2^(E-7) × (1 + M/8)      largest finite: 448', { s: 13 });
	return (
		s + note(360, 204, 'spacing doubles at every power of two, so relative error stays bounded')
	);
});

fig(
	'12',
	'continuous',
	320,
	'Static batching leaves finished slots idle, continuous batching refills them',
	() => {
		let s = '';
		const lane = (x0, title, rows) => {
			s += text(x0 + 140, 26, title, { s: 13 });
			rows.forEach((segs, r) => {
				segs.forEach(([a, b, n]) => {
					s += label(x0 + a * 28, 46 + r * 50, (b - a) * 28 - 3, 36, n, {
						fill: n ? C.tint : C.paper,
						hatch: !n
					});
				});
			});
		};
		lane(20, 'static', [
			[[0, 10, 'A']],
			[
				[0, 3, 'B'],
				[3, 10, '']
			],
			[
				[0, 5, 'C'],
				[5, 10, '']
			]
		]);
		lane(400, 'continuous', [
			[[0, 10, 'A']],
			[
				[0, 3, 'B'],
				[3, 7, 'D'],
				[7, 10, 'F']
			],
			[
				[0, 5, 'C'],
				[5, 10, 'E']
			]
		]);
		s += line(360, 16, 360, 210, { dash: '4 5', c: C.ink3 });
		s += note(160, 232, '12 of 30 slot-steps idle') + note(540, 232, 'every slot-step does work');
		return s + note(360, 288, 'columns are decode iterations, rows are batch slots');
	}
);

fig(
	'12',
	'chunked-prefill',
	290,
	'Without chunking a long prompt stalls decoders, with chunking they keep stepping',
	() => {
		let s =
			text(30, 44, 'whole prefill', { a: 'start' }) + text(30, 164, 'chunked', { a: 'start' });
		const seg = (x, y, w, fill, t) => label(x, y, w, 40, t, { fill });
		for (let i = 0; i < 2; i++) s += seg(30 + i * 34, 58, 30, C.paper, 'd');
		s += seg(100, 58, 330, C.tint, 'prefill 4096 tokens');
		for (let i = 0; i < 4; i++) s += seg(434 + i * 34, 58, 30, C.paper, 'd');
		s += note(265, 126, 'decoders wait here');
		for (let i = 0; i < 6; i++) {
			s +=
				seg(30 + i * 108, 178, 22, C.paper, 'd') +
				seg(56 + i * 108, 178, 74, i < 4 ? C.tint : C.paper, i < 4 ? 'chunk' : 'd d');
		}
		return (
			s + note(360, 262, 'each iteration has a token budget: decodes first, prompt slice after')
		);
	}
);

fig('12', 'grammar-fsm', 230, 'A small automaton that accepts true or false', () => {
	const node = (x, y, n, accept) =>
		`<circle cx="${x}" cy="${y}" r="22" fill="${accept ? C.tint : C.paper}" stroke="${C.ink}" stroke-width="1.4"/>` +
		text(x, y + 4, n);
	let s =
		node(80, 110, 'start') +
		node(250, 60, 't') +
		node(420, 60, 'tru') +
		node(250, 165, 'f') +
		node(420, 165, 'fals') +
		node(620, 110, 'done', true);
	s +=
		arrow(100, 100, 228, 66) +
		text(150, 70, '"t"') +
		arrow(274, 60, 396, 60) +
		text(335, 50, '"ru"') +
		arrow(440, 68, 598, 102) +
		text(525, 70, '"e"');
	s +=
		arrow(100, 122, 228, 160) +
		text(150, 158, '"f"') +
		arrow(274, 165, 396, 165) +
		text(335, 155, '"als"') +
		arrow(440, 157, 598, 118) +
		text(525, 158, '"e"');
	return s + note(360, 212, 'in each state, every token that has no path is masked');
});

fig('13', 'vram-budget', 220, 'GPU memory is split between weights, workspace and KV cache', () => {
	let s = text(30, 40, '80 GB of HBM', { a: 'start', s: 13 });
	s += label(30, 60, 132, 70, 'weights 16', { fill: C.stone });
	s += label(166, 60, 60, 70, 'work 8', { hatch: false, fill: C.paper });
	s += label(230, 60, 460, 70, 'KV cache: 56 GB', { fill: C.tint });
	s += note(360, 166, '8B model at FP16, 128 KiB per token');
	return s + note(360, 192, '56 GB holds about 427,000 cached tokens, shared by the whole batch');
});

fig(
	'13',
	'knee',
	300,
	'Throughput rises with batch size while step latency rises too, until the latency limit',
	() => {
		let s =
			arrow(80, 240, 680, 240) +
			arrow(80, 240, 80, 30) +
			text(380, 278, 'batch size', { c: C.ink3 });
		const curve = (fn, o) => {
			let d = '';
			for (let i = 0; i <= 56; i += 4) d += `${i ? 'L' : 'M'}${80 + i * 10} ${f(fn(i) + j(0.8))}`;
			return path(d, o);
		};
		s += curve((i) => 240 - (190 * i) / (i + 14), { w: 2 });
		s += curve((i) => 222 - i * 2.9, { w: 2, c: C.red });
		s +=
			line(80, 112, 680, 112, { dash: '6 5', c: C.ink3 }) +
			text(676, 104, 'TPOT limit', { a: 'end' });
		s += line(459, 112, 459, 240, { dash: '3 4' }) + text(459, 258, 'largest usable batch');
		return s + text(160, 150, 'tokens/s') + text(560, 66, 'step time', { c: C.red });
	}
);

fig('14', 'residual', 270, 'Each block adds its output onto the residual stream', () => {
	let s = arrow(30, 160, 640, 160, { w: 2.4 }) + text(30, 184, 'embedding', { a: 'start' });
	['attn 1', 'mlp 1', 'attn 2', 'mlp 2'].forEach((n, i) => {
		const x = 100 + i * 130;
		s += label(x, 56, 84, 38, n, { fill: C.paper });
		s += arrow(x + 2, 156, x + 22, 98) + arrow(x + 62, 96, x + 82, 154);
		s += text(x + 82, 178, '+', { s: 18 });
	});
	s += label(646, 140, 62, 40, 'W_U', { fill: C.tint });
	return (
		s +
		note(
			360,
			232,
			'the final state is a sum, so the logit difference splits into one term per block'
		)
	);
});

fig('14', 'patching', 290, 'Copy one activation from the clean run into the corrupted run', () => {
	let s = '';
	const run = (y, name, patched) => {
		s += text(104, y + 24, name, { a: 'end' });
		for (let l = 0; l < 5; l++)
			s += label(124 + l * 96, y, 70, 38, `L${l}`, {
				fill: name === 'clean' ? C.tint : patched === l ? C.red : C.paper
			});
		for (let l = 0; l < 4; l++) s += arrow(196 + l * 96, y + 19, 218 + l * 96, y + 19);
		s += arrow(580, y + 19, 616, y + 19);
	};
	run(46, 'clean', -1);
	run(162, 'corrupted', 2);
	s += arrow(351, 88, 351, 158, { c: C.red, w: 2 });
	s += text(624, 69, 'm = 3.0', { a: 'start' }) + text(624, 185, '-1.0 → 2.0', { a: 'start' });
	return s + note(360, 250, 'recovery = (2.0 - (-1.0)) / (3.0 - (-1.0)) = 0.75');
});

// ---------------------------------------------------------------------------------------------
// Static plates that replaced the old interactive widgets. Every number drawn below is computed
// here with the formulas those widgets used, and the captions in theory.md quote the same values.
// ---------------------------------------------------------------------------------------------
const softmax = (z, T = 1) => {
	const s = z.map((v) => v / T);
	const m = Math.max(...s);
	const e = s.map((v) => Math.exp(v - m));
	const t = e.reduce((a, b) => a + b);
	return e.map((v) => v / t);
};
const entropyBits = (p) => -p.reduce((a, v) => a + (v > 0 ? v * Math.log2(v) : 0), 0);
const percent = (v) => `${Math.round(v * 100)}%`;
const thousands = (n) => Math.round(n).toLocaleString('en-US');
const plain = (v, d = 1) => String(+v.toFixed(d));

// Sampling filters. The logits are sorted, so every filter keeps a prefix.
const WORDS = ['the', 'a', 'this', 'our', 'one', 'some', 'every', 'zebra'];
const WORD_LOGITS = [4.0, 3.2, 2.5, 1.9, 1.4, 0.6, 0.1, -1.5];
function filterDist(logits, { T = 1, k = logits.length, p = 1, minP = 0 }) {
	const raw = softmax(logits, T);
	let cum = 0;
	let nucleus = 0;
	while (nucleus < raw.length && cum < p - 1e-12) cum += raw[nucleus++];
	const keep = raw.map((v, i) => i < k && i < Math.max(1, nucleus) && v >= minP * raw[0]);
	const kept = raw.reduce((a, v, i) => a + (keep[i] ? v : 0), 0);
	const final = raw.map((v, i) => (keep[i] ? v / kept : 0));
	return { raw, keep, final, n: keep.filter(Boolean).length, entropy: entropyBits(final) };
}

// Vertical probability bars; `cut` marks a token a filter removed.
const vbars = (x0, base, hMax, items, o = {}) => {
	const w = o.w ?? 44;
	const gap = o.gap ?? 20;
	let s = line(x0 - 8, base, x0 + items.length * (w + gap) - gap + 8, base);
	items.forEach((it, i) => {
		const x = x0 + i * (w + gap);
		if (it.cut) {
			s += box(x, base - 16, w, 16, { dash: '3 3', c: C.ink3 });
			s += text(x + w / 2, base - 22, 'cut', { c: C.ink3, s: 10 });
		} else {
			const h = Math.max(2, it.v * hMax);
			s += box(x, base - h, w, h, { fill: it.fill });
			s += text(x + w / 2, base - h - 7, it.fmt(it.v));
		}
		s += text(x + w / 2, base + 16, it.name, { c: C.ink3, s: 10 });
	});
	return s;
};

// Chapter 2: the same three scores at three temperatures.
{
	const z = [2, 1, 0];
	const temps = [0.5, 1, 2];
	const ps = temps.map((T) => softmax(z, T));
	fig(
		'02',
		'temperature-bars',
		290,
		`Three bar charts of the scores 2, 1 and 0 at temperature 0.5, 1 and 2. The first token gets ${ps
			.map((p) => percent(p[0]))
			.join(', ')} of the probability and the bars flatten as the temperature rises`,
		() => {
			let s = '';
			ps.forEach((p, i) => {
				const x = 30 + i * 232;
				s += text(x + 102, 34, `temperature ${temps[i]}`, { s: 13 });
				s += vbars(
					x + 16,
					230,
					170,
					p.map((v, k) => ({
						v,
						name: `score ${z[k]}`,
						fill: k === 0 ? C.tint : C.stone,
						fmt: percent
					}))
				);
			});
			s += line(255, 20, 255, 245, { dash: '4 5', c: C.ink3 });
			s += line(487, 20, 487, 245, { dash: '4 5', c: C.ink3 });
			return (
				s +
				note(360, 276, 'the same three scores each time; only the dial changes, never the order')
			);
		}
	);
}

// Chapter 3: step time at three batch sizes on the H100, weights only (the text ignores KV traffic).
const GPU_FLOPS = 989e12;
const GPU_BYTES = 3.35e12;
const PARAMS = 8.03e9;
const stepTimes = (B, bytesPerWeight, tokens = B) => {
	const tMem = (PARAMS * bytesPerWeight) / GPU_BYTES;
	const tComp = (2 * PARAMS * tokens) / GPU_FLOPS;
	return { tMem, tComp, step: Math.max(tMem, tComp), B };
};
const msText = (v) => `${v < 0.1 ? v.toFixed(3) : v < 1 ? v.toFixed(2) : v.toFixed(1)} ms`;
{
	const rows = [1, 32, 512].map((B) => stepTimes(B, 2));
	const scale = 300 / Math.max(...rows.map((r) => r.step * 1000));
	fig(
		'03',
		'batch-step-time',
		310,
		`Memory time and compute time of one decode step for the 8B model on an H100 at batch 1, 32 and 512. Memory time is ${msText(rows[0].tMem * 1000)} every time. Compute time is ${msText(rows[0].tComp * 1000)}, ${msText(rows[1].tComp * 1000)} and ${msText(rows[2].tComp * 1000)}, so the step is memory bound at batch 1 and 32 and compute bound at batch 512`,
		() => {
			let s = '';
			rows.forEach((r, g) => {
				const top = 24 + g * 90;
				s += text(20, top + 30, `batch ${r.B}`, { a: 'start', s: 13 });
				[
					['memory', r.tMem],
					['compute', r.tComp]
				].forEach(([name, t], k) => {
					const y = top + k * 28;
					const len = Math.max(2, t * 1000 * scale);
					const wins = t === r.step;
					s += text(176, y + 16, name, { a: 'end', c: C.ink3, s: 10 });
					s += box(184, y, len, 22, { fill: wins ? C.red : C.tint });
					s += text(184 + len + 8, y + 16, msText(t * 1000), { a: 'start', s: 10 });
				});
				s += text(584, top + 20, `${r.tMem >= r.tComp ? 'memory bound' : 'compute bound'}`, {
					a: 'start',
					s: 11
				});
				s += text(
					584,
					top + 40,
					`${Math.round(1000 / +(r.step * 1000).toFixed(1))} tokens/s per user`,
					{
						a: 'start',
						s: 10,
						c: C.ink2
					}
				);
			});
			return (
				s +
				note(
					360,
					292,
					'the red bar sets the step time; weights read once per step, KV traffic ignored'
				)
			);
		}
	);
}

// Chapter 4: top-k on the four scores from the worked example.
{
	const z = [3.0, 1.0, 0.5, -1.0];
	const cfgs = [
		['all four tokens, T = 1', { T: 1 }],
		['top-k, k = 2, T = 1', { T: 1, k: 2 }],
		['top-k, k = 2, T = 2', { T: 2, k: 2 }]
	];
	const outs = cfgs.map(([, c]) => filterDist(z, c));
	fig(
		'04',
		'topk-temperature',
		280,
		`Probabilities of four tokens with scores 3, 1, 0.5 and -1. With all four tokens at temperature 1 they are ${outs[0].final.map((v) => v.toFixed(3)).join(', ')}. Top-k with k = 2 keeps two tokens at ${outs[1].final
			.slice(0, 2)
			.map((v) => v.toFixed(3))
			.join(' and ')}. At temperature 2 the same two tokens get ${outs[2].final
			.slice(0, 2)
			.map((v) => v.toFixed(3))
			.join(' and ')}`,
		() => {
			let s = '';
			outs.forEach((o, i) => {
				const x = 24 + i * 236;
				s += text(x + 93, 32, cfgs[i][0], { s: 12 });
				s += vbars(
					x,
					220,
					150,
					o.final.map((v, k) => ({
						v,
						cut: !o.keep[k],
						name: `z = ${z[k]}`,
						fill: k < 2 ? C.tint : C.stone,
						fmt: (p) => p.toFixed(3)
					})),
					{ w: 38, gap: 14 }
				);
			});
			s += line(250, 20, 250, 235, { dash: '4 5', c: C.ink3 });
			s += line(486, 20, 486, 235, { dash: '4 5', c: C.ink3 });
			return (
				s +
				note(
					360,
					268,
					'cut tokens are masked before softmax, so the survivors share the whole 100%'
				)
			);
		}
	);
}

// Chapter 5: masked attention weights with and without dividing by sqrt(d_k) = 8.
{
	const tokens = ['The', 'cat', 'sat', 'on', 'the', 'mat'];
	// Fixed illustrative dot products for d_k = 64 (standard deviation about 8).
	const dot = [
		[9, 2, -3, 1, 4, -2],
		[7, 11, 3, -4, 0, 2],
		[-1, 13, 8, 2, -5, 3],
		[2, -2, 12, 6, 1, 4],
		[8, 1, -3, 5, 10, 0],
		[-4, 6, 2, 9, 11, 7]
	];
	const weights = (scaled) =>
		dot.map((r, i) => softmax(r.map((v, j) => (j > i ? -Infinity : scaled ? v / 8 : v))));
	const panels = [
		['raw scores', weights(false)],
		['scores divided by 8', weights(true)]
	];
	const ROW = 2;
	const stats = panels.map(([, w]) => ({
		top: Math.max(...w[ROW]),
		bits: Math.abs(entropyBits(w[ROW]))
	}));
	fig(
		'05',
		'scaled-scores',
		380,
		`Two masked attention weight matrices over the words The cat sat on the mat. Without scaling, the row for sat puts ${stats[0].top.toFixed(3)} of its weight on one key. After dividing the scores by 8 the top weight is ${stats[1].top.toFixed(3)}`,
		() => {
			let s = '';
			const cell = 36;
			panels.forEach(([title, w], pi) => {
				const gx = pi ? 410 : 80;
				const gy = 76;
				s += text(gx + 3 * cell, 28, title, { s: 12 });
				tokens.forEach((t, k) => {
					s += text(gx + k * cell + cell / 2, gy - 10, t, { s: 10, c: C.ink3 });
					s += text(gx - 8, gy + k * cell + cell / 2 + 4, t, { a: 'end', s: 10, c: C.ink3 });
				});
				w.forEach((r, i) =>
					r.forEach((v, j) => {
						const x = gx + j * cell;
						const y = gy + i * cell;
						if (j > i) s += box(x, y, cell, cell, { fill: C.stone, w: 0.7 });
						else {
							s += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${C.red}" opacity="${f(0.06 + v * 0.7)}"/>`;
							s +=
								box(x, y, cell, cell, { w: 0.7 }) +
								text(x + cell / 2, y + 22, v.toFixed(2), { s: 10 });
						}
					})
				);
				s += box(gx - 3, gy + ROW * cell - 2, 6 * cell + 6, cell + 4, { c: C.red, w: 1.6 });
				s += text(
					gx + 3 * cell,
					gy + 6 * cell + 24,
					`row "sat": top weight ${stats[pi].top.toFixed(3)}`,
					{
						s: 11
					}
				);
				s += text(gx + 3 * cell, gy + 6 * cell + 42, `entropy ${stats[pi].bits.toFixed(2)} bits`, {
					s: 11,
					c: C.ink2
				});
			});
			return (
				s + note(360, 368, 'grey cells are future keys; dot products are illustrative, d_k = 64')
			);
		}
	);
}

// Chapter 6: KV cache bytes for the model shapes the old widget listed, at 128k tokens, batch 1, FP16.
{
	const models = [
		{ name: 'Llama 3 8B', L: 32, q: 32, kv: 8, d: 128 },
		{ name: 'Llama 3 70B', L: 80, q: 64, kv: 8, d: 128 },
		{ name: 'Mistral 7B', L: 32, q: 32, kv: 8, d: 128 }
	];
	const S = 2 ** 17;
	const perToken = (m, heads) => 2 * m.L * heads * m.d * 2;
	const GiB = 2 ** 30;
	const data = models.map((m) => ({
		m,
		bars: [
			[`MHA, ${m.q} KV heads`, m.q],
			[`GQA, ${m.kv} KV heads (as shipped)`, m.kv],
			['MQA, 1 KV head', 1]
		].map(([name, heads]) => ({
			name,
			heads,
			token: perToken(m, heads),
			gib: (perToken(m, heads) * S) / GiB
		}))
	}));
	const maxGiB = Math.max(...data.flatMap((d) => d.bars.map((b) => b.gib)));
	fig(
		'06',
		'kv-by-model',
		374,
		`Bar chart of KV cache size at 128k tokens for one sequence in FP16. ${data
			.map((d) => `${d.m.name}: ${d.bars.map((b) => `${plain(b.gib)} GiB`).join(', ')}`)
			.join('; ')}, for caching every query head, the shipped KV heads, and a single KV head`,
		() => {
			let s = '';
			const scale = 330 / maxGiB;
			data.forEach((d, g) => {
				const top = 24 + g * 112;
				s += text(20, top, d.m.name, { a: 'start', s: 13 });
				s += text(
					20 + d.m.name.length * 8 + 16,
					top,
					`${d.m.L} layers, ${d.bars[1].token / 1024} KiB per token as shipped`,
					{ a: 'start', s: 10, c: C.ink3 }
				);
				d.bars.forEach((b, k) => {
					const y = top + 10 + k * 28;
					const len = Math.max(2, b.gib * scale);
					s += text(318, y + 16, b.name, { a: 'end', s: 10, c: C.ink2 });
					s += box(326, y, len, 22, { fill: k === 1 ? C.red : k === 0 ? C.stone : C.tint });
					s += text(326 + len + 8, y + 16, `${plain(b.gib)} GiB`, { a: 'start', s: 10 });
				});
			});
			return (
				s + note(360, 362, 'one sequence of 131,072 tokens, FP16; the red bar is the real model')
			);
		}
	);
}

// Chapter 7: the same eight-word distribution under top-p and min-p, cold and hot.
{
	const cfgs = [
		['T = 1, top-p 0.9', { T: 1, p: 0.9 }],
		['T = 2, top-p 0.9', { T: 2, p: 0.9 }],
		['T = 2, min-p 0.2', { T: 2, minP: 0.2 }]
	];
	const outs = cfgs.map(([, c]) => filterDist(WORD_LOGITS, c));
	const scale = 130 / Math.max(...outs.flatMap((o) => o.final));
	fig(
		'07',
		'filters-hot',
		340,
		`Eight candidate words under three settings. At temperature 1 top-p 0.9 keeps ${outs[0].n} words. At temperature 2 top-p 0.9 keeps ${outs[1].n} and min-p 0.2 keeps ${outs[2].n}, with entropies of ${outs.map((o) => o.entropy.toFixed(2)).join(', ')} bits`,
		() => {
			let s = '';
			WORDS.forEach((w, i) => {
				const y = 70 + i * 26;
				s += text(78, y + 14, w, { a: 'end', s: 11 });
				s += text(86, y + 14, WORD_LOGITS[i].toFixed(1), { a: 'start', s: 9, c: C.ink3 });
			});
			outs.forEach((o, c) => {
				const cx = 140 + c * 195;
				s += text(cx + 60, 40, cfgs[c][0], { s: 12 });
				o.final.forEach((v, i) => {
					const y = 70 + i * 26;
					if (!o.keep[i]) {
						s += box(cx, y, 12, 18, { dash: '3 3', c: C.ink3 });
						s += text(cx + 20, y + 13, 'cut', { a: 'start', s: 9, c: C.ink3 });
					} else {
						const len = Math.max(2, v * scale);
						s += box(cx, y, len, 18, { fill: C.tint });
						s += text(cx + len + 6, y + 13, `${(v * 100).toFixed(1)}%`, { a: 'start', s: 10 });
					}
				});
				s += line(cx - 4, 66, cx - 4, 70 + 8 * 26 - 4, { w: 0.9 });
				s += text(cx + 60, 70 + 8 * 26 + 18, `${o.n} words, ${o.entropy.toFixed(2)} bits`, {
					s: 11
				});
			});
			return (
				s + note(360, 326, 'cut words are removed before the survivors are renormalised to 100%')
			);
		}
	);
}

// Chapters 8 and 12: the batch scheduler on eight replies of unequal length.
const JOBS = [
	['A', 12],
	['B', 3],
	['C', 5],
	['D', 4],
	['E', 2],
	['F', 6],
	['G', 3],
	['H', 4]
];
function schedule(mode, slots) {
	const queue = JOBS.map(([id, len]) => ({ id, len }));
	const lanes = Array.from({ length: slots }, () => []);
	const active = Array(slots).fill(null);
	const done = [];
	let step = 0;
	while ((queue.length || active.some(Boolean)) && step < 80) {
		const empty = active.every((a) => !a);
		active.forEach((a, i) => {
			if (!a && queue.length && (mode === 'continuous' || empty)) {
				const j = queue.shift();
				active[i] = { id: j.id, left: j.len };
			}
		});
		active.forEach((a, i) => {
			lanes[i].push(a ? a.id : '');
			if (a && --a.left === 0) {
				done.push(step + 1);
				active[i] = null;
			}
		});
		step++;
	}
	const work = JOBS.reduce((s, [, len]) => s + len, 0);
	return {
		lanes,
		step,
		util: work / (step * slots),
		mean: done.reduce((a, b) => a + b, 0) / done.length
	};
}
// Merge neighbouring cells of one slot that belong to the same request (or to idle time).
const segments = (lane) => {
	const out = [];
	lane.forEach((c, t) => {
		const last = out[out.length - 1];
		if (last && last.id === c) last.b = t + 1;
		else out.push({ id: c, a: t, b: t + 1 });
	});
	return out;
};
const timeline = (x0, y0, cw, run, axisTo) => {
	const rh = 24;
	const pitch = 30;
	let s = '';
	run.lanes.forEach((lane, r) => {
		const y = y0 + r * pitch;
		s += text(x0 - 10, y + 16, `slot ${r}`, { a: 'end', s: 10, c: C.ink3 });
		for (const g of segments(lane))
			s += label(x0 + g.a * cw, y, (g.b - g.a) * cw - 3, rh, g.id, {
				fill: g.id ? C.tint : C.paper,
				hatch: !g.id,
				s: 11
			});
	});
	const yAxis = y0 + run.lanes.length * pitch + 6;
	for (let t = 0; t <= axisTo; t += 6)
		s += text(x0 + t * cw - 1, yAxis + 8, String(t), { s: 10, c: C.ink3 });
	return s + text(x0 + (axisTo * cw) / 2, yAxis + 22, 'decode iteration', { s: 10, c: C.ink3 });
};
const schedStats = (run) =>
	`${run.step} iterations, ${Math.round(run.util * 100)}% of slot time used, mean finish step ${run.mean.toFixed(1)}`;
{
	const run = schedule('static', 4);
	const firstBatch = Math.max(...JOBS.slice(0, 4).map(([, len]) => len));
	const cw = 600 / run.step;
	fig(
		'08',
		'static-batching-waste',
		290,
		`Static batching of eight replies in four slots. The first batch of A, B, C and D runs ${firstBatch} iterations because A is ${JOBS[0][1]} tokens long, while B, C and D sit idle after they finish. The whole run takes ${run.step} iterations and uses ${Math.round(run.util * 100)}% of slot time`,
		() => {
			let s = text(96 + (firstBatch * cw) / 2, 30, 'batch 1: A, B, C, D', { s: 11 });
			s += text(96 + (firstBatch + (run.step - firstBatch) / 2) * cw, 30, 'batch 2: E, F, G, H', {
				s: 11
			});
			s += timeline(96, 44, cw, run, run.step);
			s += line(96 + firstBatch * cw - 2, 38, 96 + firstBatch * cw - 2, 44 + 4 * 30, {
				dash: '4 4',
				c: C.ink3
			});
			s += text(360, 232, schedStats(run), { s: 11 });
			return (
				s +
				note(360, 270, 'hatched cells are paid for and produce nothing; the next batch waits for A')
			);
		}
	);
}
{
	const runs = [schedule('static', 4), schedule('continuous', 4)];
	const cw = 600 / runs[0].step;
	fig(
		'12',
		'scheduler-policies',
		430,
		`Eight replies of 2 to 12 tokens in four slots under two policies. Static batching takes ${runs[0].step} iterations at ${Math.round(runs[0].util * 100)}% slot use with a mean finish step of ${runs[0].mean.toFixed(1)}. Continuous batching takes ${runs[1].step} iterations at ${Math.round(runs[1].util * 100)}% with a mean finish step of ${runs[1].mean.toFixed(1)}`,
		() => {
			let s = '';
			['static batching', 'continuous batching'].forEach((name, b) => {
				const top = 30 + b * 190;
				s += text(20, top - 6, name, { a: 'start', s: 13 });
				s += timeline(96, top + 6, cw, runs[b], runs[0].step);
				s += text(700, top - 6, schedStats(runs[b]), { a: 'end', s: 10, c: C.ink2 });
				if (b)
					s += line(96 + runs[b].step * cw - 2, top, 96 + runs[b].step * cw - 2, top + 4 * 30 + 4, {
						c: C.red,
						w: 1.8
					});
			});
			return (
				s +
				note(360, 414, 'same eight requests; the red line is where continuous batching finishes')
			);
		}
	);
}

// Chapter 8: P50, mean and P99 for 100 requests with one or two slow ones (log scale).
{
	const n = 100;
	const lat = (slow) => Array.from({ length: n }, (_, i) => (i < n - slow ? 40 : 4000));
	const at = (xs, p) => {
		const r = (p / 100) * (xs.length - 1);
		const lo = Math.floor(r);
		return xs[lo] + (r - lo) * (xs[Math.min(lo + 1, xs.length - 1)] - xs[lo]);
	};
	const panels = [1, 2].map((slow) => {
		const xs = lat(slow);
		return { slow, xs, mean: xs.reduce((a, b) => a + b) / n, p50: at(xs, 50), p99: at(xs, 99) };
	});
	const ms = (v) => (v >= 1000 ? thousands(v) : plain(v));
	fig(
		'08',
		'percentile-bars',
		310,
		`Sorted latencies of 100 requests on a log scale. With one request at 4000 ms and 99 at 40 ms the mean is ${ms(panels[0].mean)} ms, P50 is ${ms(panels[0].p50)} ms and P99 is ${ms(panels[0].p99)} ms. With two slow requests the mean is ${ms(panels[1].mean)} ms and P99 is ${ms(panels[1].p99)} ms`,
		() => {
			const Y = (v) => 250 - (Math.log10(v) - 1) * 50;
			let s = '';
			panels.forEach((P, pi) => {
				const x0 = pi ? 420 : 50;
				s += text(x0 + 90, 80, `${P.slow} slow request${P.slow > 1 ? 's' : ''} in 100`, { s: 12 });
				s += line(x0, 100, x0, 250);
				for (const t of [10, 100, 1000, 10000]) {
					s += line(x0 - 4, Y(t), x0, Y(t), { w: 0.9 });
					s += text(x0 - 8, Y(t) + 4, thousands(t), { a: 'end', s: 9, c: C.ink3 });
				}
				P.xs.forEach((v, i) => {
					const h = 250 - Y(v);
					s += `<rect x="${f(x0 + 2 + i * 1.78)}" y="${f(250 - h)}" width="1.4" height="${f(h)}" fill="${v > 40 ? C.red : C.ink3}"/>`;
				});
				s += line(x0, 250, x0 + 182, 250);
				const marks = [
					['P50', P.p50, { c: C.ink3, dash: '4 3' }],
					['mean', P.mean, { c: C.ink, w: 1.4 }],
					['P99', P.p99, { c: C.red, w: 1.8 }]
				];
				const groups = [];
				for (const [name, v, o] of marks) {
					s += line(x0, Y(v), x0 + 186, Y(v), o);
					const g = groups.find((q) => Math.abs(q.v - v) < 0.05);
					if (g) g.names.push(name);
					else groups.push({ v, names: [name] });
				}
				let prev = -Infinity;
				groups
					.sort((a, b) => Y(a.v) - Y(b.v))
					.forEach((g) => {
						const y = Math.max(Y(g.v), prev + 14);
						prev = y;
						s += line(x0 + 186, Y(g.v), x0 + 194, y, { w: 0.9 });
						s += text(x0 + 198, y + 4, `${g.names.join(' = ')} = ${ms(g.v)} ms`, {
							a: 'start',
							s: 10
						});
					});
				s += text(x0 + 90, 276, 'requests sorted by latency, ms on a log axis', {
					s: 10,
					c: C.ink3
				});
			});
			return s + note(360, 302, 'a percentile cannot see a tail smaller than itself');
		}
	);
}

// Chapters 9 and 11: symmetric quantization of eight values, with the last one made an outlier.
const QUANT_BASE = [0.02, -0.11, 0.37, -0.5, 0.08, 0.91, -0.73, 1.27];
function quantize(outlier, bits, group) {
	const x = [...QUANT_BASE.slice(0, 7), outlier];
	const qmax = 2 ** (bits - 1) - 1;
	const rows = x.map((v, i) => {
		const block = x.slice(Math.floor(i / group) * group, (Math.floor(i / group) + 1) * group);
		const s = Math.max(...block.map(Math.abs)) / qmax || 1;
		const q = Math.max(-qmax, Math.min(qmax, Math.round(v / s)));
		return { v, q, hat: q * s, s };
	});
	const mse = rows.reduce((a, t) => a + (t.v - t.hat) ** 2, 0) / rows.length;
	return { rows, rmse: Math.sqrt(mse), qmax };
}
const rmsText = (v) => (v < 1e-9 ? '0' : v.toPrecision(3));
const numText = (v) => (v === 0 ? '0' : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2));
// One row of equal cells in a single outline; `shade` fills the cells it flags.
const cellRow = (x0, y, cw, h, vals, shade = () => false) => {
	let s = '';
	vals.forEach((v, i) => {
		if (shade(i))
			s += `<rect x="${f(x0 + i * cw)}" y="${f(y)}" width="${cw}" height="${h}" fill="${C.tint}"/>`;
		s += text(x0 + i * cw + cw / 2, y + h / 2 + 4, numText(v), { s: 11 });
	});
	s += box(x0, y, vals.length * cw, h);
	for (let i = 1; i < vals.length; i++) s += line(x0 + i * cw, y, x0 + i * cw, y + h, { w: 0.8 });
	return s;
};
{
	const cfgs = [
		{ bits: 8, outlier: 1.27 },
		{ bits: 8, outlier: 12.7 },
		{ bits: 4, outlier: 12.7 }
	].map((c) => ({ ...c, ...quantize(c.outlier, c.bits, 8) }));
	fig(
		'09',
		'quantizer-bits',
		350,
		`Eight values quantised with one shared scale. At 8 bits with largest value 1.27 the RMS error is ${rmsText(cfgs[0].rmse)}. With a 12.7 outlier at 8 bits it is ${rmsText(cfgs[1].rmse)} and at 4 bits it is ${rmsText(cfgs[2].rmse)}, where only ${cfgs[2].rows.filter((r) => r.hat !== 0).length} values survive as non-zero`,
		() => {
			let s = '';
			cfgs.forEach((c, b) => {
				const top = 14 + b * 108;
				s += text(
					20,
					top + 10,
					`${c.bits} bits (integers -${c.qmax} to ${c.qmax}), largest value ${c.outlier}, step ${c.rows[0].s.toPrecision(3)}, RMS error ${rmsText(c.rmse)}`,
					{ a: 'start', s: 11 }
				);
				s +=
					text(132, top + 38, 'x', { a: 'end', c: C.ink3 }) +
					text(132, top + 74, 'q × s', { a: 'end', c: C.ink3 });
				s += cellRow(
					140,
					top + 20,
					70,
					26,
					c.rows.map((r) => r.v)
				);
				s += cellRow(
					140,
					top + 56,
					70,
					26,
					c.rows.map((r) => r.hat),
					(i) => c.rows[i].hat === 0
				);
			});
			return (
				s + note(360, 340, 'shaded: a value that rounded to zero; the outlier spent the resolution')
			);
		}
	);
}
{
	const outlier = 12.7;
	const cfgs = [
		['one scale for all 8', 8],
		['groups of 4', 4],
		['groups of 2', 2]
	].map(([name, g]) => ({ name, g, ...quantize(outlier, 4, g) }));
	const x = cfgs[0].rows.map((r) => r.v);
	fig(
		'11',
		'quantizer-groups',
		340,
		`Eight values with a 12.7 outlier quantised to 4 bits. One shared scale gives an RMS error of ${rmsText(cfgs[0].rmse)}, groups of 4 give ${rmsText(cfgs[1].rmse)} and groups of 2 give ${rmsText(cfgs[2].rmse)}. Only the group holding the outlier keeps a coarse step`,
		() => {
			const cw = 60;
			const x0 = 150;
			let s = text(x0 + 4 * cw, 28, 'original values, 4 bits, outlier 12.7', { s: 12 });
			s += text(140, 56 + 17, 'x', { a: 'end', c: C.ink3 });
			s += cellRow(x0, 56, cw, 26, x);
			cfgs.forEach((c, r) => {
				const y = 110 + r * 66;
				s += text(140, y + 17, c.name, { a: 'end', s: 10, c: C.ink2 });
				s += cellRow(
					x0,
					y,
					cw,
					26,
					c.rows.map((t) => t.hat),
					(i) => c.rows[i].hat === 0
				);
				for (let i = 0; i < 8; i += c.g) {
					if (i) s += line(x0 + i * cw, y - 4, x0 + i * cw, y + 30, { c: C.red, w: 2 });
					s += text(x0 + (i + c.g / 2) * cw, y + 44, `step ${c.rows[i].s.toPrecision(3)}`, {
						s: 9,
						c: C.ink3
					});
				}
				s += text(x0 + 8 * cw + 10, y + 17, `RMS ${rmsText(c.rmse)}`, { a: 'start', s: 10 });
			});
			return s + note(360, 322, 'red lines split the groups; shaded cells rounded to zero');
		}
	);
}

// Chapter 9: INT8 storage helps decode but not a compute-bound prefill (8B model on an H100).
{
	const cases = [
		['decode, batch 1', 1],
		['prefill, 1,000 tokens', 1000]
	].map(([name, tokens]) => ({
		name,
		tokens,
		prec: [
			['FP16 weights', 2],
			['INT8 weights', 1]
		].map(([p, bytes]) => ({ p, ...stepTimes(tokens, bytes) }))
	}));
	const maxMs = Math.max(...cases.flatMap((c) => c.prec.map((r) => r.step * 1000)));
	const d = cases.map((c) => c.prec.map((r) => msText(r.step * 1000)));
	fig(
		'09',
		'precision-roofline',
		290,
		`Memory time and compute time on an H100 for the 8B model. Decode at batch 1 takes ${d[0][0]} with FP16 weights and ${d[0][1]} with INT8. A 1,000 token prefill takes ${d[1][0]} with FP16 and ${d[1][1]} with INT8, because compute time is ${msText(cases[1].prec[0].tComp * 1000)} either way`,
		() => {
			let s = '';
			cases.forEach((c, i) => {
				const x0 = 20 + i * 360;
				s += text(x0 + 150, 28, c.name, { s: 13 });
				c.prec.forEach((r, b) => {
					const top = 46 + b * 104;
					s += text(x0, top + 8, r.p, { a: 'start', s: 11, c: C.ink2 });
					[
						['memory', r.tMem],
						['compute', r.tComp]
					].forEach(([name, t], k) => {
						const y = top + 16 + k * 26;
						const len = Math.max(2, (t * 1000 * 170) / maxMs);
						s += text(x0 + 62, y + 15, name, { a: 'end', s: 10, c: C.ink3 });
						s += box(x0 + 70, y, len, 20, { fill: t === r.step ? C.red : C.tint });
						s += text(x0 + 70 + len + 8, y + 15, msText(t * 1000), { a: 'start', s: 10 });
					});
					s += text(x0 + 70, top + 84, `step = ${msText(r.step * 1000)}`, { a: 'start', s: 11 });
				});
			});
			s += line(360, 20, 360, 256, { dash: '4 5', c: C.ink3 });
			return s + note(360, 280, 'the red bar is the larger of the two, and it sets the step time');
		}
	);
}

// Chapter 10: whatever the draft says, accepted mass plus resampled mass equals the target.
{
	const names = ['cat', 'dog', 'fox'];
	const target = [0.5, 0.3, 0.2];
	const gamma = 4;
	const spec = (qCat) => {
		const q = [qCat, (1 - qCat) * (2 / 3), (1 - qCat) / 3];
		const accepted = target.map((p, i) => Math.min(p, q[i]));
		const alpha = accepted.reduce((a, b) => a + b);
		const residual = target.map((p, i) => Math.max(0, p - q[i]));
		let expected = 0;
		for (let k = 0; k <= gamma; k++) expected += alpha ** k;
		return { q, accepted, residual, alpha, expected };
	};
	const panels = [0.7, 0.1].map((qCat) => ({ qCat, ...spec(qCat) }));
	fig(
		'10',
		'draft-invariance',
		336,
		`Probability of each of three tokens split into mass accepted from the draft and mass added by resampling. A close draft with acceptance rate ${panels[0].alpha.toFixed(2)} gives ${panels[0].expected.toFixed(2)} tokens per target pass at draft length 4. A far draft with acceptance rate ${panels[1].alpha.toFixed(2)} gives ${panels[1].expected.toFixed(2)}. Both add up to the target probabilities ${target.map((p) => p.toFixed(2)).join(', ')}`,
		() => {
			let s = '';
			const scale = 560;
			panels.forEach((P, pi) => {
				const top = 16 + pi * 150;
				s += text(
					20,
					top + 10,
					`${pi ? 'far' : 'close'} draft q = (${P.q.map((v) => v.toFixed(2)).join(', ')}), acceptance rate ${P.alpha.toFixed(2)}, ${P.expected.toFixed(2)} tokens per target pass (draft length 4)`,
					{ a: 'start', s: 11 }
				);
				names.forEach((n, k) => {
					const y = top + 24 + k * 34;
					s += text(104, y + 17, `${n}, p = ${target[k].toFixed(2)}`, {
						a: 'end',
						s: 10,
						c: C.ink2
					});
					const a = P.accepted[k] * scale;
					const r = P.residual[k] * scale;
					if (a > 0) s += box(112, y, a, 26, { fill: C.tint });
					if (r > 0) s += box(112 + a, y, r, 26, { fill: C.stone });
					if (a > 34) s += text(112 + a / 2, y + 17, P.accepted[k].toFixed(3), { s: 10 });
					if (r > 34) s += text(112 + a + r / 2, y + 17, P.residual[k].toFixed(3), { s: 10 });
					s += text(
						112 + a + r + 10,
						y + 17,
						`total ${(P.accepted[k] + P.residual[k]).toFixed(3)}`,
						{
							a: 'start',
							s: 10
						}
					);
				});
			});
			s +=
				box(112, 306, 14, 14, { fill: C.tint }) +
				text(132, 318, 'accepted from the draft', { a: 'start', s: 10 });
			s +=
				box(312, 306, 14, 14, { fill: C.stone }) +
				text(332, 318, 'added by resampling', { a: 'start', s: 10 });
			return s;
		}
	);
}

// Chapter 13: cost per million tokens by batch size under two latency limits (8B on an H100, FP16).
{
	const price = 3;
	const ctx = 2000;
	const rows = [1, 4, 16, 64, 128, 256].map((B) => {
		const bytes = 16.06e9 + B * ctx * 131072;
		const step = Math.max(bytes / 3.35e12, (2 * 8.03e9 * B) / 989e12) / 0.6;
		const tps = B / step;
		return {
			B,
			ms: step * 1000,
			tps,
			cost: (price / (tps * 3600)) * 1e6,
			fits: bytes + 8e9 < 80e9
		};
	});
	const limits = [30, 20];
	const best = limits.map(
		(slo) => rows.filter((r) => r.fits && r.ms <= slo).sort((a, b) => a.cost - b.cost)[0]
	);
	const verdict = (r, slo, b) =>
		!r.fits ? 'out of memory' : r.ms > slo ? 'too slow' : b.B === r.B ? 'cheapest feasible' : 'ok';
	const maxCost = Math.max(...rows.filter((r) => r.fits).map((r) => r.cost));
	fig(
		'13',
		'cost-vs-batch',
		320,
		`Table of batch size against step time and cost per million tokens for the 8B model on an H100 at 3 dollars per hour with 2000 cached tokens per request. With a 30 ms limit the cheapest feasible batch is ${best[0].B} at ${best[0].cost.toFixed(2)} dollars. With a 20 ms limit it moves to ${best[1].B} at ${best[1].cost.toFixed(2)} dollars. Batch 256 does not fit in memory`,
		() => {
			let s = '';
			const heads = [
				[60, 'batch', 'end'],
				[150, 'step', 'end'],
				[240, 'tokens/s', 'end'],
				[262, '$ per 1M tokens', 'start'],
				[542, 'TPOT limit 30 ms', 'middle'],
				[658, 'TPOT limit 20 ms', 'middle']
			];
			for (const [x, t, a] of heads) s += text(x, 38, t, { a, s: 10, c: C.ink3 });
			s += line(20, 46, 710, 46);
			rows.forEach((r, i) => {
				const y = 58 + i * 36;
				s += text(60, y + 16, String(r.B), { a: 'end', s: 12 });
				if (r.fits) {
					s += text(150, y + 16, `${r.ms.toFixed(1)} ms`, { a: 'end', s: 11 });
					s += text(240, y + 16, thousands(r.tps), { a: 'end', s: 11 });
					const len = Math.max(2, (r.cost / maxCost) * 120);
					s += box(262, y, len, 22, { fill: C.tint });
					s += text(262 + len + 8, y + 16, `$${r.cost.toFixed(2)}`, { a: 'start', s: 11 });
				} else {
					s += text(150, y + 16, 'no fit', { a: 'end', s: 11, c: C.ink3 });
				}
				limits.forEach((slo, k) => {
					const v = verdict(r, slo, best[k]);
					s += label(484 + k * 116, y, 112, 22, v, {
						s: 10,
						fill:
							v === 'cheapest feasible'
								? C.red
								: v === 'ok'
									? C.tint
									: v === 'too slow'
										? C.stone
										: C.paper,
						dash: v === 'out of memory' ? '4 4' : undefined
					});
				});
			});
			return (
				s +
				note(
					360,
					304,
					'assumes the engine reaches 60% of the roofline; the price is an input, not a quote'
				)
			);
		}
	);
}

// Chapter 14: direct logit attribution for one readout direction, then with one block removed.
{
	const parts = [
		['embedding', [0.2, 0.5]],
		['attn 1', [0.4, -0.3]],
		['mlp 1', [-0.2, 0.8]],
		['attn 2', [1.9, 0.1]],
		['mlp 2', [0.5, -0.6]]
	];
	const u = [1, 0];
	const share = (off) => parts.map(([, v], i) => (i === off ? 0 : v[0] * u[0] + v[1] * u[1]));
	const panels = [
		['all five components', -1],
		['attn 2 removed', 3]
	].map(([title, off]) => {
		const c = share(off);
		return { title, off, c, total: c.reduce((a, b) => a + b, 0) };
	});
	const signed = (v) => `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(2)}`;
	fig(
		'14',
		'dla-bars',
		330,
		`Signed contributions of five components to the logit difference. With all five the bars are ${panels[0].c.map(signed).join(', ')} and they add up to ${signed(panels[0].total)}. Removing attn 2 removes exactly its bar and leaves ${signed(panels[1].total)}`,
		() => {
			let s = '';
			const k = 62;
			panels.forEach((P, pi) => {
				const x0 = 20 + pi * 360;
				const zero = x0 + 100;
				s += text(x0 + 130, 30, P.title, { s: 12 });
				s += line(zero, 48, zero, 58 + 5 * 36, { c: C.ink2 });
				parts.forEach(([name], i) => {
					const y = 58 + i * 36;
					s += text(x0 + 76, y + 16, name, { a: 'end', s: 11 });
					if (i === P.off) {
						s += box(zero, y, 56, 22, { dash: '4 4', c: C.ink3 });
						s += text(zero + 64, y + 16, 'removed', { a: 'start', s: 10, c: C.ink3 });
						return;
					}
					const v = P.c[i];
					const len = Math.max(2, Math.abs(v) * k);
					const x = v >= 0 ? zero : zero - len;
					s += box(x, y, len, 22, { fill: v >= 0 ? C.red : C.stone });
					s += text(zero + (v >= 0 ? len : 0) + 8, y + 16, signed(v), { a: 'start', s: 10 });
				});
				const yEnd = 58 + 5 * 36;
				s += line(x0 + 20, yEnd + 4, x0 + 330, yEnd + 4, { w: 1.4 });
				s += text(x0 + 130, yEnd + 26, `sum = logit difference = ${signed(P.total)}`, { s: 12 });
			});
			s += line(360, 20, 360, 280, { dash: '4 5', c: C.ink3 });
			return (
				s + note(360, 318, 'red bars push toward the correct token, grey bars push against it')
			);
		}
	);
}

// Chapter 13 shows the same roofline as chapter 3.
F['13/roofline'] = F['03/roofline'];

// Extra plates live in processes/inference/figures/part-*.mjs. Each file default-exports
// (fig, helpers) => void and registers figures keyed by the chapter folder's number.
const partsDir = join(dirname(fileURLToPath(import.meta.url)), 'figures');
const helpers = { C, f, esc, path, line, box, arrow, text, note, label, W };
for (const file of readdirSync(partsDir)
	.filter((n) => /^part-.*\.mjs$/.test(n))
	.sort()) {
	const mod = await import(pathToFileURL(join(partsDir, file)).href);
	mod.default(fig, helpers);
}

const root = join('data', 'inference', 'theory');
const dirs = readdirSync(root);
for (const [key, { h, alt, body }] of Object.entries(F)) {
	const [ch, name] = key.split('/');
	const dir = join(
		root,
		dirs.find((d) => d.startsWith(`${ch}-`)),
		'figures'
	);
	mkdirSync(dir, { recursive: true });
	seed = [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 1;
	writeFileSync(join(dir, `${name}.svg`), plate(h, alt, body));
}
console.log(`wrote ${Object.keys(F).length} figures`);
