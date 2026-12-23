// Pen-and-ink sketch plates for the Inference theory chapters (DESIGN.md section 6).
// Run: node processes/inference/build-figures.mjs
// Writes data/inference/theory/<chapter>/figures/<name>.svg. Output is deterministic (seeded jitter).
// Only the design-system hexes are used, so tokens.css repaints every plate in dark mode.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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

// Chapter 13 shows the same roofline as chapter 3.
F['13/roofline'] = F['03/roofline'];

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
