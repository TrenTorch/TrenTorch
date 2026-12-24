// Extra plates for chapters 01 to 06 (figure agent A). Every plotted number is computed here
// with the formulas the chapters use; nothing is typed in by hand except the chapters' own inputs.
export default function register(fig, h) {
	const { C, f, path, line, box, arrow, text, note, label } = h;

	// width of a mono string at a given size (Geist Mono is about 0.6 em per character)
	const tw = (s, size = 11) => s.length * size * 0.61;
	const num = (n) => Math.round(n).toLocaleString('en-US');
	const dot = (x, y, r = 5, fill = C.red) =>
		`<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${fill}"/>`;
	const shade = (x, y, w, hh, v) =>
		`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(hh)}" fill="${C.red}" opacity="${f(0.1 + v * 0.6)}"/>`;
	const softmax = (xs) => {
		const m = Math.max(...xs);
		const e = xs.map((x) => Math.exp(x - m));
		const t = e.reduce((a, b) => a + b, 0);
		return e.map((v) => v / t);
	};
	const cross = (x, y, w, hh) =>
		line(x + 6, y + 6, x + w - 6, y + hh - 6, { c: C.ink3, w: 0.9 }) +
		line(x + w - 6, y + 6, x + 6, y + hh - 6, { c: C.ink3, w: 0.9 });

	// Llama 3 8B, from the chapters
	const L = 32;
	const KVH = 8;
	const HD = 128;
	const D = 4096;
	const FF = 14336;
	const VOCAB = 128256;
	const BYTES = 2;
	const kvPerToken = (kvHeads) => 2 * L * kvHeads * HD * BYTES;
	const layerParams = D * D + D * (KVH * HD) + D * (KVH * HD) + D * D + 3 * D * FF + 2 * D; // attention, MLP, two norms
	const tableParams = VOCAB * D;
	const PARAMS = L * layerParams + 2 * tableParams + D;
	const WEIGHT_BYTES = PARAMS * BYTES;
	const BW = 3.35e12;
	const FLOPS = 989e12;

	// ---------------------------------------------------------------- chapter 01

	fig(
		'01',
		'bpe-training',
		348,
		'The BPE training table drawn as rows. Each row is one merge, and the four training words low, lower, newest and widest fuse into larger pieces. The merged pieces are highlighted.',
		() => {
			const corpus = [
				['low', 5],
				['lower', 2],
				['newest', 6],
				['widest', 3]
			];
			let words = corpus.map(([w, n]) => ({ n, sym: [...w].map((t) => ({ t, hot: false })) }));
			const rows = [{ name: 'start', count: '', words }];
			const expected = [
				['e+s', 9],
				['es+t', 9],
				['l+o', 7],
				['lo+w', 7],
				['n+e', 6],
				['ne+w', 6]
			];
			for (let step = 1; step <= 6; step++) {
				const pairs = new Map();
				for (const { sym, n } of words)
					for (let i = 0; i + 1 < sym.length; i++) {
						const k = `${sym[i].t}\u0000${sym[i + 1].t}`;
						pairs.set(k, (pairs.get(k) ?? 0) + n);
					}
				let best = null;
				let bc = 0;
				for (const [k, c] of pairs)
					if (c > bc) {
						best = k;
						bc = c;
					}
				const [a, b] = best.split('\u0000');
				const [wantName, wantCount] = expected[step - 1];
				if (`${a}+${b}` !== wantName || bc !== wantCount)
					throw new Error(
						`bpe-training: step ${step} gave ${a}+${b} x${bc}, chapter says ${wantName} x${wantCount}`
					);
				words = words.map(({ n, sym }) => {
					const out = [];
					for (let i = 0; i < sym.length;) {
						if (i + 1 < sym.length && sym[i].t === a && sym[i + 1].t === b) {
							out.push({ t: a + b, hot: true });
							i += 2;
						} else out.push({ t: sym[i++].t, hot: false });
					}
					return { n, sym: out };
				});
				rows.push({ name: `${step}   ${a}+${b}`, count: String(bc), words });
			}
			const pw = (t) => 10 + 6.8 * t.length;
			const wordW = (sym) => sym.reduce((s, p) => s + pw(p.t), 0) + 3 * (sym.length - 1);
			const cols = [];
			let cx = 216;
			rows[0].words.forEach((w) => {
				cols.push(cx);
				cx += wordW(w.sym) + 14;
			});
			let s =
				text(20, 36, 'merge', { a: 'start', c: C.ink3 }) +
				text(190, 36, 'count', { a: 'end', c: C.ink3 });
			rows[0].words.forEach(
				(w, i) =>
					(s += text(cols[i] + wordW(w.sym) / 2, 36, `${corpus[i][0]} x${corpus[i][1]}`, {
						c: C.ink2
					}))
			);
			s += line(20, 46, 700, 46, { c: C.ink3, w: 1 });
			rows.forEach((r, ri) => {
				const y = 58 + ri * 36;
				s += text(20, y + 17, r.name, { a: 'start' });
				s += text(190, y + 17, r.count, { a: 'end', c: C.ink2 });
				r.words.forEach((w, wi) => {
					let x = cols[wi];
					w.sym.forEach((p) => {
						s += label(x, y, pw(p.t), 26, p.t, { fill: p.hot ? C.tint : C.paper, w: 1 });
						x += pw(p.t) + 3;
					});
				});
			});
			return (
				s +
				note(
					360,
					336,
					'each row glues the most common neighbouring pair, counted over all four words'
				)
			);
		}
	);

	fig(
		'01',
		'chat-template',
		336,
		'The Llama 3 chat layout as a row of boxes per turn: special tokens, role names and message text. The text ends right after the assistant header, and an arrow marks where generation starts.',
		() => {
			const bw = (t) => tw(t) + 14;
			let s = '';
			const tok = (x, y, t, kind) => {
				const w = bw(t);
				const o =
					kind === 'special'
						? { fill: C.stone }
						: kind === 'msg'
							? { fill: C.paper, dash: '4 3' }
							: { fill: C.paper };
				return [label(x, y, w, 30, t, o), x + w + 6];
			};
			const turn = (y, role, msg) => {
				let x = 20;
				for (const [t, k] of [
					['<|start_header_id|>', 'special'],
					[role, 'role'],
					['<|end_header_id|>', 'special'],
					...(msg ? [[msg, 'msg']] : []),
					...(msg ? [['<|eot_id|>', 'special']] : [])
				]) {
					const [str, nx] = tok(x, y, t, k);
					s += str;
					x = nx;
				}
				return x;
			};
			s += tok(20, 24, '<|begin_of_text|>', 'special')[0];
			s += note(190, 44, 'one begin token for the whole chat', { a: 'start' });
			turn(70, 'system', 'You are a helpful assistant.');
			turn(116, 'user', 'What is a token?');
			const x = turn(162, 'assistant', null);
			s += arrow(x + 2, 177, x + 52, 177, { c: C.red, w: 1.8 });
			s += note(x + 2, 212, 'generation starts here', { a: 'start', c: C.red });
			const gx = x + 60;
			s += label(gx, 162, 150, 30, 'model writes here', { dash: '5 4', c: C.red });
			s += label(gx + 156, 162, bw('<|eot_id|>'), 30, '<|eot_id|>', { fill: C.stone, dash: '5 4' });
			// legend
			s += box(20, 246, 24, 18, { fill: C.stone });
			s += text(52, 259, 'special token', { a: 'start', c: C.ink2 });
			s += box(190, 246, 24, 18, { fill: C.paper });
			s += text(222, 259, 'role name', { a: 'start', c: C.ink2 });
			s += box(330, 246, 24, 18, { fill: C.paper, dash: '4 3' });
			s += text(362, 259, 'message text', { a: 'start', c: C.ink2 });
			s += box(500, 246, 24, 18, { dash: '5 4', c: C.red });
			s += text(532, 259, 'written by the model', { a: 'start', c: C.ink2 });
			return (
				s +
				note(360, 298, 'a blank line (two newline characters) follows each end-of-header token') +
				note(360, 320, 'the model ends its turn with <|eot_id|>, not <|end_of_text|>')
			);
		}
	);

	fig(
		'01',
		'param-split',
		252,
		`One stacked bar of the ${num(PARAMS)} parameters of Llama 3 8B: the input table, 32 layers and the output table.`,
		() => {
			const x0 = 20;
			const bwid = 680;
			const parts = [
				['input table', tableParams],
				['32 layers', L * layerParams],
				['output table', tableParams]
			];
			const unit = bwid / PARAMS;
			let s = '';
			let x = x0;
			const seg = [];
			parts.forEach(([name, v], i) => {
				const w = v * unit;
				s += box(x, 92, w, 56, { fill: i === 1 ? C.stone : C.red, w: 1.2 });
				seg.push([x, w, name, v]);
				x += w;
			});
			const b = (v) => (v / 1e9).toFixed(2);
			// middle label inside the bar
			s += text(seg[1][0] + seg[1][1] / 2, 116, '32 layers', { s: 13 });
			s += text(
				seg[1][0] + seg[1][1] / 2,
				136,
				`${b(seg[1][3])}B  (${((seg[1][3] / PARAMS) * 100).toFixed(1)}%)`,
				{ c: C.ink2 }
			);
			// side labels above the thin ends
			s += text(x0, 52, 'input table', { a: 'start', s: 13 });
			s += text(x0, 70, `${b(tableParams)}B  (${((tableParams / PARAMS) * 100).toFixed(1)}%)`, {
				a: 'start',
				c: C.ink2
			});
			s += line(x0 + seg[0][1] / 2, 76, x0 + seg[0][1] / 2, 90, { c: C.ink3, w: 1 });
			s += text(x0 + bwid, 52, 'output table', { a: 'end', s: 13 });
			s += text(
				x0 + bwid,
				70,
				`${b(tableParams)}B  (${((tableParams / PARAMS) * 100).toFixed(1)}%)`,
				{ a: 'end', c: C.ink2 }
			);
			s += line(x0 + bwid - seg[2][1] / 2, 76, x0 + bwid - seg[2][1] / 2, 90, { c: C.ink3, w: 1 });
			// scale
			s += line(x0, 166, x0 + bwid, 166, { c: C.ink2, w: 1 });
			for (let v = 0; v <= 8; v += 2) {
				const tx = x0 + v * 1e9 * unit;
				s += line(tx, 166, tx, 172, { c: C.ink2, w: 1 });
				s += text(tx, 188, `${v}B`, { c: C.ink3 });
			}
			s += text(x0 + bwid, 206, `total ${num(PARAMS)}`, { a: 'end', c: C.ink2 });
			return (
				s +
				note(
					20,
					232,
					`the two red tables are ${(((2 * tableParams) / PARAMS) * 100).toFixed(1)}% of the model; the final norm (4,096 numbers) is too thin to draw`,
					{ a: 'start' }
				)
			);
		}
	);

	// ---------------------------------------------------------------- chapter 02

	fig(
		'02',
		'mask-before-after',
		318,
		'Attention weights for three tokens as a 3 by 3 grid, without a mask and with the causal mask. The upper triangle is crossed out in the second grid and each row still sums to 1.',
		() => {
			const S = [
				[1.0, 2.0, 0.5],
				[0.3, 1.5, 1.0],
				[2.0, 0.1, 0.7]
			];
			const plain = S.map((r) => softmax(r));
			const masked = S.map((r, i) => {
				const p = softmax(r.slice(0, i + 1));
				return r.map((_, j) => (j <= i ? p[j] : 0));
			});
			const cell = 62;
			let s = '';
			const grid = (x0, title, M, isMasked) => {
				s += text(x0 + (3 * cell) / 2, 34, title, { s: 13 });
				for (let j = 0; j < 3; j++)
					s += text(x0 + j * cell + cell / 2, 58, `key ${j}`, { c: C.ink3 });
				for (let i = 0; i < 3; i++) {
					s += text(x0 - 10, 90 + i * cell + 4 + cell / 2 - 28, `query ${i}`, {
						a: 'end',
						c: C.ink3
					});
					for (let j = 0; j < 3; j++) {
						const x = x0 + j * cell;
						const y = 68 + i * cell;
						if (isMasked && j > i) {
							s += box(x, y, cell, cell, { hatch: true, w: 0.9 }) + cross(x, y, cell, cell);
						} else {
							s += shade(x, y, cell, cell, M[i][j]);
							s += box(x, y, cell, cell, { w: 0.9 });
							s += text(x + cell / 2, y + cell / 2 + 4, M[i][j].toFixed(3));
						}
					}
				}
			};
			grid(104, 'no mask', plain, false);
			grid(456, 'causal mask', masked, true);
			s += arrow(306, 160, 376, 160, { w: 1.4 });
			s += text(341, 148, 'mask', { c: C.ink2 });
			return (
				s +
				note(360, 282, 'query 0 can only see itself, so its weight on key 0 is 1.000', {
					a: 'middle'
				}) +
				note(360, 304, 'the last row sees every key, so the mask changes nothing there')
			);
		}
	);

	fig(
		'02',
		'whisper-flow',
		352,
		'Schematic of an encoder-decoder speech model. A 30 second audio chunk goes through the encoder once. The 1,500 encoder vectors feed a cross-attention block in every decoder layer, while the decoder text grows one token at a time.',
		() => {
			let s = '';
			s += box(20, 82, 92, 64, { fill: C.paper });
			s += text(66, 108, 'audio', {}) + text(66, 126, '30 s', { c: C.ink2 });
			s += arrow(114, 114, 142, 114);
			s += box(144, 66, 100, 96, { fill: C.stone });
			s += text(194, 108, 'encoder') + text(194, 126, 'runs once', { c: C.ink2 });
			s += arrow(246, 114, 276, 114);
			// encoder output: a stack of thin rows
			for (let i = 0; i < 7; i++) s += box(278, 76 + i * 8, 56, 6, { fill: C.tint, w: 0.8 });
			s += text(306, 150, '1,500', {}) + text(306, 166, 'vectors', { c: C.ink2 });
			// bus
			s += line(334, 104, 372, 104);
			s += line(372, 66, 372, 202);
			// decoder layers
			const ly = [44, 100, 180];
			const names = ['decoder layer 1', 'decoder layer 2', 'decoder layer 32'];
			ly.forEach((y, i) => {
				if (i < 2) s += arrow(372, y + 22, 396, y + 22);
				s += label(398, y, 92, 44, 'cross-attn', { fill: C.tint });
				s += label(490, y, 140, 44, names[i], { fill: C.paper });
			});
			s += arrow(372, 202, 396, 202);
			s += arrow(372, 66, 396, 66);
			s += text(560, 160, '...', { s: 18 });
			s += text(448, 160, '...', { s: 18 });
			s +=
				text(644, 56, 'same', { a: 'start', c: C.ink3 }) +
				text(644, 72, 'vectors', { a: 'start', c: C.ink3 });
			s +=
				text(644, 88, 'to every', { a: 'start', c: C.ink3 }) +
				text(644, 104, 'layer', { a: 'start', c: C.ink3 });
			// growing text
			const toks = ['<start>', 'The', 'cat', 'sat'];
			let x = 360;
			s += text(340, 270, 'decoder text', { a: 'end', c: C.ink3 });
			toks.forEach((t, i) => {
				const w = tw(t) + 16;
				s += label(x, 252, w, 30, t, {
					fill: i === toks.length - 1 ? C.red : C.paper,
					tc: i === toks.length - 1 ? C.paper : C.ink
				});
				x += w + 6;
			});
			s += label(x, 252, 44, 30, '?', { dash: '4 4', c: C.ink3 });
			s += arrow(560, 250, 560, 228, { w: 1.4 });
			s += text(520, 306, 'one new token joins the text per step', { c: C.ink2 });
			s += note(20, 262, 'cross-attention keys and values', { a: 'start' });
			s += note(20, 282, 'are computed once per clip:', { a: 'start' });
			s += note(20, 302, `${num(2 * 32 * 1500 * 1280 * 2)} bytes, fixed`, { a: 'start' });
			return (
				s + note(360, 344, 'schematic, not measured; Whisper large: 32 decoder layers, width 1,280')
			);
		}
	);

	fig(
		'02',
		'step-time-bars',
		236,
		'Two bars for one decode step of Llama 3 8B on an H100 on a common linear scale. Arithmetic takes 16.2 microseconds, so its bar is a sliver. Reading the weights takes 4.79 milliseconds.',
		() => {
			const tCompute = (2 * PARAMS) / FLOPS;
			const tMem = WEIGHT_BYTES / BW;
			const x0 = 150;
			const wBar = 520;
			const sc = wBar / 5e-3;
			let s = '';
			s += text(x0 - 12, 66, 'arithmetic', { a: 'end' });
			s += box(x0, 46, Math.max(2, tCompute * sc), 28, { fill: C.stone });
			s += text(
				x0 + Math.max(2, tCompute * sc) + 10,
				66,
				`${(tCompute * 1e6).toFixed(1)} microseconds`,
				{ a: 'start' }
			);
			s += text(x0 - 12, 126, 'read weights', { a: 'end' });
			s += box(x0, 106, tMem * sc, 28, { fill: C.red });
			s += text(x0 + tMem * sc - 10, 126, `${(tMem * 1e3).toFixed(2)} ms`, {
				a: 'end',
				c: C.paper
			});
			s += line(x0, 156, x0 + wBar, 156, { c: C.ink2, w: 1 });
			for (let v = 0; v <= 5; v++) {
				const x = x0 + v * 1e-3 * sc;
				s += line(x, 156, x, 162, { c: C.ink2, w: 1 });
				s += text(x, 178, `${v} ms`, { c: C.ink3 });
			}
			return (
				s +
				note(
					360,
					214,
					`the weight read takes ${(tMem / tCompute).toFixed(0)} times as long as the arithmetic, so the step time is the read`
				)
			);
		}
	);

	// ---------------------------------------------------------------- chapter 03

	fig(
		'03',
		'bytes-per-step',
		352,
		'Stacked bars of bytes read per decode step for Llama 3 8B on an H100 at 2,048 tokens of context, for batch sizes 1, 8, 32 and 128. The weights are a fixed 16 GB, the KV cache grows with the batch, and the step time rises from 4.87 to 15.05 milliseconds.',
		() => {
			const S = 2048;
			const batches = [1, 8, 32, 128];
			const data = batches.map((B) => {
				const kv = B * S * kvPerToken(KVH);
				const t = Math.max((WEIGHT_BYTES + kv) / BW, (B * 2 * PARAMS) / FLOPS);
				return { B, kv, t };
			});
			const top = 70;
			const base = 290;
			const maxGB = 60;
			const Y = (gb) => base - (gb / maxGB) * (base - top);
			let s =
				line(66, top - 10, 66, base, { c: C.ink2, w: 1 }) +
				line(66, base, 690, base, { c: C.ink2, w: 1 });
			for (let g = 0; g <= maxGB; g += 10) {
				s += line(62, Y(g), 66, Y(g), { c: C.ink2, w: 1 });
				s += text(58, Y(g) + 4, String(g), { a: 'end', c: C.ink3 });
			}
			s += text(66, 38, 'GB read per step', { a: 'start', c: C.ink3 });
			data.forEach((d, i) => {
				const x = 120 + i * 128;
				const wGB = WEIGHT_BYTES / 1e9;
				const kGB = d.kv / 1e9;
				s += box(x, Y(wGB), 84, base - Y(wGB), { fill: C.stone });
				s += box(x, Y(wGB + kGB), 84, Y(wGB) - Y(wGB + kGB), { fill: C.red, w: 1 });
				s += text(x + 42, Y(wGB) + 24, `${wGB.toFixed(1)} GB`, { c: C.ink2 });
				if (kGB > 5)
					s += text(x + 42, Y(wGB) - (Y(wGB) - Y(wGB + kGB)) / 2 + 4, `${kGB.toFixed(1)} GB`, {
						c: C.paper
					});
				s += text(x + 42, Y(wGB + kGB) - 24, `${(d.t * 1e3).toFixed(2)} ms`, { s: 13 });
				s += text(x + 42, Y(wGB + kGB) - 8, `${(wGB + kGB).toFixed(1)} GB`, { c: C.ink2 });
				s += text(x + 42, base + 20, `batch ${d.B}`, {});
			});
			s +=
				box(96, 50, 14, 14, { fill: C.stone, w: 1 }) +
				text(116, 62, 'weights, read once', { a: 'start', c: C.ink2 });
			s +=
				box(96, 72, 14, 14, { fill: C.red, w: 1 }) +
				text(116, 84, 'KV cache, one per user', { a: 'start', c: C.ink2 });
			return (
				s +
				note(
					380,
					340,
					'context 2,048 tokens, 128 KiB of cache per token; step time = bytes / 3.35 TB/s'
				)
			);
		}
	);

	fig(
		'03',
		'data-path',
		366,
		'Schematic of the data path for decode and prefill. Weights move from HBM to on-chip memory to the tensor cores. In decode one weight tile meets one activation row, and in prefill the same tile meets many prompt rows.',
		() => {
			let s = '';
			const panel = (x0, title, rows, sub1) => {
				s += text(x0 + 150, 26, title, { s: 13 });
				s += label(x0, 44, 300, 40, 'HBM: all the weights (16 GB)', { fill: C.stone });
				s += arrow(x0 + 150, 86, x0 + 150, 120, { w: 1.6 });
				s += text(x0 + 160, 108, 'one tile in, 3.35 TB/s', { a: 'start', c: C.ink2 });
				s += box(x0, 124, 300, 108, {});
				s += text(x0 + 150, 142, 'on-chip memory', { c: C.ink3 });
				s += label(x0 + 44, 152, 62, 62, 'W tile', { fill: C.red, tc: C.paper });
				s += text(x0 + 124, 188, 'x', { s: 18 });
				const rh = rows > 1 ? 62 / rows : 6;
				for (let i = 0; i < rows; i++)
					s += box(x0 + 148, rows > 1 ? 152 + i * rh : 180, 62, rows > 1 ? rh - 1 : 6, {
						fill: C.tint,
						w: 0.8
					});
				s += text(x0 + 258, rows > 1 ? 188 : 187, rows > 1 ? 'many' : '1 row', { c: C.ink2 });
				s += text(x0 + 258, rows > 1 ? 204 : 214, rows > 1 ? 'prompt rows' : '', { c: C.ink2 });
				s += arrow(x0 + 150, 234, x0 + 150, 262, { w: 1.6 });
				s += label(x0, 266, 300, 36, 'tensor cores', { fill: C.paper });
				s += note(x0 + 150, 324, sub1);
				return s;
			};
			panel(24, 'decode: one user', 1, 'the tile is read, used for one row, dropped');
			panel(396, 'prefill: P prompt tokens', 8, 'the same tile is used against all P rows');
			s += line(360, 14, 360, 302, { dash: '4 5', c: C.ink3 });
			return (
				s +
				note(
					360,
					356,
					'schematic, not measured; the bytes moved are the same, the useful work is not'
				)
			);
		}
	);

	// ---------------------------------------------------------------- chapter 04

	fig(
		'04',
		'tail-mass',
		330,
		'Two bar charts of one synthetic 128,256-token distribution. At temperature 1 the five leading tokens hold about 94 percent and the 128,251 tail tokens about 5.6 percent. At temperature 2 the tail bar grows to about 97 percent.',
		() => {
			// seeded normal generator (mulberry32 + Box-Muller)
			let a = 12345;
			const u01 = () => {
				a |= 0;
				a = (a + 0x6d2b79f5) | 0;
				let t = Math.imul(a ^ (a >>> 15), 1 | a);
				t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
				return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
			};
			const gauss = () => Math.sqrt(-2 * Math.log(1 - u01())) * Math.cos(2 * Math.PI * u01());
			const lead = [9.0, 8.0, 7.5, 7.0, 6.5];
			const tailN = VOCAB - lead.length;
			const tail = Array.from({ length: tailN }, () => -5.5 + gauss());
			const dist = (T) => {
				const eL = lead.map((z) => Math.exp(z / T));
				let eT = 0;
				for (const z of tail) eT += Math.exp(z / T);
				const tot = eL.reduce((x, y) => x + y, 0) + eT;
				return { lead: eL.map((v) => v / tot), tail: eT / tot };
			};
			const d1 = dist(1);
			const d2 = dist(2);
			let s = '';
			const base = 258;
			const Y = (p) => base - p * 190;
			const panel = (x0, title, d, labelAll) => {
				s += text(x0 + 140, 30, title, { s: 13 });
				s +=
					line(x0 - 8, 62, x0 - 8, base, { c: C.ink2, w: 1 }) +
					line(x0 - 8, base, x0 + 290, base, { c: C.ink2, w: 1 });
				for (const p of [0, 0.25, 0.5, 0.75, 1]) {
					s += line(x0 - 12, Y(p), x0 - 8, Y(p), { c: C.ink2, w: 1 });
					s += text(x0 - 16, Y(p) + 4, `${p * 100}%`, { a: 'end', c: C.ink3 });
				}
				d.lead.forEach((p, i) => {
					const x = x0 + i * 34;
					s += box(x, Y(p), 28, Math.max(1.5, base - Y(p)), { fill: C.tint, w: 1 });
					if (labelAll) s += text(x + 14, Y(p) - 6, `${Math.round(p * 100)}%`, { s: 11 });
					s += text(x + 14, base + 16, String(i + 1), { c: C.ink3 });
				});
				const tx = x0 + 182;
				s += box(tx, Y(d.tail), 104, base - Y(d.tail), { fill: C.stone, w: 1.2 });
				s += text(tx + 52, Y(d.tail) - 6, `${(d.tail * 100).toFixed(1)}%`, { s: 13 });
				s += text(tx + 52, base + 16, 'tail', { c: C.ink3 });
				s += text(tx + 52, base + 32, `${num(tailN)} tokens`, { c: C.ink3 });
				s += text(x0 + 85, base + 32, 'top five, one bar each', { c: C.ink3 });
			};
			panel(56, 'temperature 1', d1, true);
			panel(418, 'temperature 2', d2, false);
			const leadSum2 = d2.lead.reduce((x, y) => x + y, 0);
			s +=
				note(503, 120, 'the five leaders', { a: 'middle' }) +
				note(503, 142, `hold ${(leadSum2 * 100).toFixed(1)}% together`, { a: 'middle' });
			s += line(358, 14, 358, 300, { dash: '4 5', c: C.ink3 });
			return (
				s +
				note(
					360,
					322,
					'synthetic: leaders at 9.0, 8.0, 7.5, 7.0, 6.5, tail logits drawn from a normal (mean -5.5, sd 1)'
				)
			);
		}
	);

	// ---------------------------------------------------------------- chapter 05

	fig(
		'05',
		'softmax-shift',
		312,
		'Two panels. Before the shift the scores 1000 and 1001 are far past the float32 overflow limit of about 88.7, so the exponentials are infinite and the weights are NaN. After subtracting the maximum the values are minus 1 and 0, and the weights are 0.269 and 0.731.',
		() => {
			const lim = Math.log(3.4028235e38);
			const w = softmax([1000, 1001]);
			const e2 = [Math.exp(-1), Math.exp(0)];
			let s = '';
			const panel = (x0, title, sub, range, ticks, vals, tagText, exps, weights, bad) => {
				const nx = x0 + 70;
				const nw = 230;
				const X = (v) => nx + ((v - range[0]) / (range[1] - range[0])) * nw;
				s += text(x0 + 150, 28, title, { s: 13 }) + text(x0 + 150, 46, sub, { c: C.ink3 });
				s += line(nx, 108, nx + nw, 108, { c: C.ink2, w: 1.2 });
				ticks.forEach((t) => {
					s += line(X(t), 104, X(t), 112, { c: C.ink2, w: 1 });
					s += text(X(t), 126, String(t), { c: C.ink3 });
				});
				vals.forEach(([v, tag, dx]) => {
					s += dot(X(v), 108, 5);
					s += line(X(v), 102, X(v) + dx, 84, { c: C.ink3, w: 0.9 });
					s += text(X(v) + dx, 78, tag, { a: dx < 0 ? 'end' : dx > 0 ? 'start' : 'middle', s: 12 });
				});
				s += text(x0 + 60, 112, 'score', { a: 'end', c: C.ink3 });
				s += arrow(x0 + 185, 134, x0 + 185, 160, { w: 1.4 });
				s += text(x0 + 192, 152, tagText, { a: 'start', c: C.ink2 });
				s += text(x0 + 60, 184, 'exp', { a: 'end', c: C.ink3 });
				exps.forEach((e, i) => (s += label(nx + i * 118, 168, 112, 30, e, { fill: C.paper })));
				s += arrow(x0 + 185, 202, x0 + 185, 228, { w: 1.4 });
				s += text(x0 + 192, 220, 'divide by the sum', { a: 'start', c: C.ink2 });
				s += text(x0 + 60, 252, 'weight', { a: 'end', c: C.ink3 });
				weights.forEach(
					(e, i) =>
						(s += label(nx + i * 118, 236, 112, 30, e, {
							fill: bad ? C.paper : C.tint,
							tc: bad ? C.red : C.ink,
							c: bad ? C.red : C.ink
						}))
				);
			};
			panel(
				14,
				'before the shift',
				'raw scores [1000, 1001]',
				[0, 1100],
				[0, 500, 1000],
				[
					[1000, '1000', -22],
					[1001, '1001', 22]
				],
				'e^s',
				['inf', 'inf'],
				['NaN', 'NaN'],
				true
			);
			panel(
				376,
				'after subtracting the max',
				'scores minus 1001',
				[-2, 1],
				[-2, -1, 0, 1],
				[
					[-1, '-1', 0],
					[0, '0', 0]
				],
				'e^(s-m)',
				e2.map((v) => v.toFixed(3)),
				w.map((v) => v.toFixed(3)),
				false
			);
			// overflow zone
			const nx = 84;
			const X0 = nx + (lim / 1100) * 230;
			s += box(nx, 100, X0 - nx, 16, { hatch: true, w: 0.8, c: C.ink3 });
			s += text(nx, 88, `e^s fits up to ${lim.toFixed(1)}`, { a: 'start', c: C.ink2 });
			s += line(360, 14, 360, 280, { dash: '4 5', c: C.ink3 });
			return (
				s +
				note(360, 302, 'the shift changes no weight, it only keeps every exponential at or below 1')
			);
		}
	);

	fig(
		'05',
		'kv-bytes-per-head',
		252,
		'Bars of KV cache bytes per token for the Llama 3 8B shape with 32, 8 and 1 KV heads: 512, 128 and 16 KiB. The 8-head bar is highlighted as the choice Llama 3 made.',
		() => {
			const rows = [
				['32 KV heads (MHA)', 32],
				['8 KV heads (GQA)', 8],
				['1 KV head (MQA)', 1]
			];
			const x0 = 180;
			const sc = 330 / (kvPerToken(32) / 1024);
			let s = '';
			rows.forEach(([name, kvh], i) => {
				const y = 34 + i * 54;
				const kib = kvPerToken(kvh) / 1024;
				const len = kib * sc;
				const gib = (kvPerToken(kvh) * 8192) / 2 ** 30;
				s += text(x0 - 12, y + 24, name, { a: 'end', s: kvh === 8 ? 12 : 11 });
				s += box(x0, y, len, 36, { fill: kvh === 8 ? C.red : C.stone });
				s += text(x0 + len + 10, y + 16, `${kib} KiB per token`, { a: 'start', s: 12 });
				s += text(x0 + len + 10, y + 32, `${gib} GiB for 8,192 tokens`, { a: 'start', c: C.ink3 });
				if (kvh === 8)
					s += note(x0 + len + 190, y + 24, 'the choice Llama 3 made', { a: 'start', c: C.red });
			});
			s += line(x0, 200, x0 + 330, 200, { c: C.ink2, w: 1 });
			for (const k of [0, 128, 256, 384, 512]) {
				s += line(x0 + k * sc, 200, x0 + k * sc, 206, { c: C.ink2, w: 1 });
				s += text(x0 + k * sc, 222, String(k), { c: C.ink3 });
			}
			s += text(x0 + 360, 222, 'KiB', { a: 'start', c: C.ink3 });
			return s;
		}
	);

	fig(
		'05',
		'mask-order',
		318,
		'The 3 by 3 causal mask example drawn twice. Masking before softmax gives rows that sum to 1. Masking after softmax gives rows that sum to 0.090, 0.335 and 1.',
		() => {
			const S = [
				[1.0, 2.0, 3.0],
				[0.5, 1.5, 2.5],
				[2.0, 0.0, 1.0]
			];
			const before = S.map((r, i) => {
				const p = softmax(r.slice(0, i + 1));
				return r.map((_, j) => (j <= i ? p[j] : 0));
			});
			const after = S.map((r, i) => softmax(r).map((v, j) => (j <= i ? v : 0)));
			const cell = 58;
			let s = '';
			const grid = (x0, title, sub, M) => {
				s += text(x0 + (3 * cell) / 2 + 30, 30, title, { s: 13 });
				s += text(x0 + (3 * cell) / 2 + 30, 48, sub, { c: C.ink3 });
				s += text(x0 + 3 * cell + 44, 82, 'row sum', { c: C.ink3 });
				for (let i = 0; i < 3; i++) {
					const sum = M[i].reduce((a, b) => a + b, 0);
					const bad = Math.abs(sum - 1) > 1e-9;
					for (let j = 0; j < 3; j++) {
						const x = x0 + j * cell;
						const y = 94 + i * cell;
						if (j > i) {
							s += box(x, y, cell, cell, { hatch: true, w: 0.9 });
						} else {
							s += shade(x, y, cell, cell, M[i][j]);
							s += box(x, y, cell, cell, { w: 0.9 });
							s += text(x + cell / 2, y + cell / 2 + 4, M[i][j].toFixed(3));
						}
					}
					s += text(x0 + 3 * cell + 44, 94 + i * cell + cell / 2 + 4, sum.toFixed(3), {
						c: bad ? C.red : C.ink,
						s: 13
					});
				}
			};
			grid(40, 'mask, then softmax', 'rows renormalised', before);
			grid(404, 'softmax, then mask', 'weights zeroed afterwards', after);
			s += line(360, 14, 360, 276, { dash: '4 5', c: C.ink3 });
			return (
				s + note(360, 304, 'a row sum below 1 means attention weight was thrown away; red marks it')
			);
		}
	);

	fig(
		'05',
		'gqa-roofline',
		338,
		'Roofline sketch for an H100 on log axes. Decode attention in Llama 3 8B sits at 4 FLOP per byte and in Llama 3 70B at 8 FLOP per byte, both far left of the ridge point at 295 FLOP per byte, on the memory-bound slope.',
		() => {
			const ridge = FLOPS / BW; // FLOP per byte at the ridge: 295
			const x0 = 80;
			const xw = 600;
			const yb = 262;
			const yh = 210;
			const X = (v) => x0 + (Math.log10(v) / 3) * xw;
			const Y = (p) => yb - (Math.log10(p) / 3) * yh; // TFLOP/s, 1..1000
			const perf = (I) => Math.min(FLOPS / 1e12, (BW / 1e12) * I);
			let s =
				line(x0, yb, x0 + xw, yb, { c: C.ink2, w: 1.2 }) +
				line(x0, yb, x0, yb - yh - 10, { c: C.ink2, w: 1.2 });
			for (const v of [1, 10, 100, 1000]) {
				s += line(X(v), yb, X(v), yb + 6, { c: C.ink2, w: 1 });
				s += text(X(v), yb + 22, String(v), { c: C.ink3 });
				s += line(x0 - 6, Y(v), x0, Y(v), { c: C.ink2, w: 1 });
				s += text(x0 - 10, Y(v) + 4, String(v), { a: 'end', c: C.ink3 });
			}
			s += text(x0 + xw / 2, yb + 42, 'FLOP per byte (log)', { c: C.ink3 });
			s += text(x0 - 10, 28, 'TFLOP/s (log)', { a: 'start', c: C.ink3 });
			// roof
			const i0 = 1;
			s += line(X(i0), Y(perf(i0)), X(ridge), Y(perf(ridge)), { w: 2.2 });
			s += line(X(ridge), Y(perf(ridge)), X(1000), Y(perf(ridge)), { w: 2.2 });
			s += line(X(ridge), Y(perf(ridge)), X(ridge), yb, { dash: '3 4', c: C.ink3 });
			s += text(X(ridge), yb - 8, `ridge ${Math.round(ridge)}`, { a: 'end', c: C.ink2 });
			s += text(X(1000) - 4, Y(perf(ridge)) - 8, `peak ${FLOPS / 1e12} TFLOP/s`, {
				a: 'end',
				c: C.ink2
			});
			s += note(X(14), Y(perf(14)) + 32, `slope = ${BW / 1e12} TB/s`, { a: 'start' });
			// markers
			const marks = [
				[4, 'Llama 3 8B', -1],
				[8, 'Llama 3 70B', 1]
			];
			marks.forEach(([I, name, side], k) => {
				const y = Y(perf(I));
				s += line(X(I), yb, X(I), y, { dash: '4 3', c: C.red, w: 1.3 });
				s += dot(X(I), y, 6);
				const ty = 70 + k * 40;
				s += line(X(I), y - 8, X(I), ty + 8, { c: C.ink3, w: 0.9 });
				s += text(X(I) + side * 6, ty - 8, name, { a: side < 0 ? 'end' : 'start', s: 12 });
				s += text(X(I) + side * 6, ty + 8, `${I} FLOP/byte`, {
					a: side < 0 ? 'end' : 'start',
					c: C.ink2
				});
			});
			s += note(X(10), yb - 44, 'memory bound: bandwidth sets the speed', { a: 'start' });
			s += note(X(ridge) + 10, yb - 44, 'compute bound', { a: 'start' });
			return (
				s +
				note(
					360,
					330,
					`the slope caps decode attention at ${((perf(4) / perf(ridge)) * 100).toFixed(1)}% of peak FLOP/s (8B) and ${((perf(8) / perf(ridge)) * 100).toFixed(1)}% (70B)`
				)
			);
		}
	);

	fig(
		'05',
		'tiled-attention',
		352,
		'Schematic of tiled attention for one query tile. Key and value tiles stream from HBM one at a time into on-chip memory, where the query tile is held and the running values m, l and o are updated after each tile. Tiles above the diagonal are skipped.',
		() => {
			let s = '';
			// tile map
			s += text(112, 28, 'tiles visited', { s: 13 });
			const t = 38;
			const gx = 40;
			const gy = 62;
			for (let i = 0; i < 4; i++)
				for (let j = 0; j < 4; j++) {
					const x = gx + j * t;
					const y = gy + i * t;
					if (j > i) s += box(x, y, t, t, { hatch: true, w: 0.8, c: C.ink3 });
					else if (i === 2) s += box(x, y, t, t, { fill: j === 1 ? C.red : C.tint, w: 1 });
					else s += box(x, y, t, t, { fill: C.paper, w: 0.8, c: C.ink3 });
				}
			for (let j = 0; j < 4; j++) s += text(gx + j * t + t / 2, gy - 8, `K${j}`, { c: C.ink3 });
			for (let i = 0; i < 4; i++)
				s += text(gx - 8, gy + i * t + t / 2 + 4, `Q${i}`, { a: 'end', c: C.ink3 });
			s += note(20, 266, 'row Q2 reads K0, K1, K2, then stops', { a: 'start' });
			s += note(20, 286, 'at the diagonal. Hatched tiles are', { a: 'start' });
			s += note(20, 306, 'never computed.', { a: 'start' });
			// HBM
			s += text(272, 28, 'HBM', { s: 13 });
			s += box(222, 40, 100, 202, { fill: C.stone });
			for (let j = 0; j < 4; j++)
				s += label(234, 52 + j * 46, 76, 36, `K${j}  V${j}`, {
					fill: j === 1 ? C.red : C.paper,
					tc: j === 1 ? C.paper : C.ink,
					w: 1
				});
			s += arrow(324, 106, 400, 106, { c: C.red, w: 1.8 });
			s += text(362, 92, 'tile 1', { c: C.red });
			// on chip
			s += text(552, 28, 'on-chip memory (SRAM)', { s: 13 });
			s += box(404, 40, 296, 256, {});
			s += label(418, 56, 96, 36, 'Q2 (stays)', { fill: C.tint });
			s += label(536, 56, 150, 36, 'scores s = Q2 K1', { fill: C.paper });
			s += arrow(514, 74, 534, 74, { w: 1.2 });
			s += text(552, 118, 'update after every tile', { c: C.ink3 });
			[
				['m', 'row max'],
				['l', 'row sum'],
				['o', 'output']
			].forEach(([n, d], i) => {
				const x = 418 + i * 92;
				s += label(x, 130, 80, 40, n, { fill: C.red, tc: C.paper, s: 16 });
				s += text(x + 40, 188, d, { c: C.ink2 });
			});
			s += text(552, 212, "m' = max(m, block max)", {});
			s += text(552, 230, "old l, o shrink by e^(m - m')", {});
			s += text(552, 248, "then add the new tile's terms", {});
			s += line(430, 260, 674, 260, { c: C.ink3, w: 0.8 });
			s += text(552, 280, 'at the end: output = o / l', { c: C.ink2 });
			return (
				s + note(360, 334, 'schematic, not measured; the full score matrix is never written to HBM')
			);
		}
	);

	// ---------------------------------------------------------------- chapter 06

	fig(
		'06',
		'block-table',
		420,
		'Schematic of a paged KV cache. Sequence A has logical blocks 0 to 3 and sequence B has blocks 0 to 2. Each sequence has a block table that maps its logical blocks to scattered physical blocks in a pool. Both tables point at physical block 5, so the two sequences share it.',
		() => {
			let s = '';
			const poolTop = 54;
			const ph = 26;
			const poolX = 520;
			const A = [5, 2, 9, 7];
			const B = [5, 10, 0];
			const py = (p) => poolTop + p * ph + ph / 2;
			s +=
				text(60, 30, 'logical blocks', { s: 13 }) +
				text(236, 30, 'block table', { s: 13 }) +
				text(poolX + 70, 30, 'physical pool', { s: 13 });
			const seq = (name, y0, list) => {
				s += text(20, y0 - 8, name, { a: 'start', c: C.ink2 });
				list.forEach((p, i) => {
					const y = y0 + i * ph * 1.6;
					const mid = y + ph / 2;
					s += label(20, y, 100, ph, `block ${i}`, { fill: C.paper });
					s += arrow(122, mid, 188, mid, { w: 1 });
					s += label(190, y, 90, ph, `-> ${p}`, { fill: C.paper });
					s += line(282, mid, poolX - 2, py(p), {
						c: p === 5 ? C.red : C.ink3,
						w: p === 5 ? 1.6 : 1
					});
				});
			};
			seq('sequence A', 66, A);
			seq('sequence B', 66 + 4 * ph * 1.6 + 26, B);
			for (let p = 0; p < 12; p++) {
				const own = A.includes(p) ? 'A' : B.includes(p) ? 'B' : null;
				const y = poolTop + p * ph;
				if (p === 5) s += label(poolX, y, 140, ph, '5  A + B share', { fill: C.red, tc: C.paper });
				else if (own === 'A') s += label(poolX, y, 140, ph, `${p}  seq A`, { fill: C.stone });
				else if (own === 'B') s += label(poolX, y, 140, ph, `${p}  seq B`, { fill: C.tint });
				else s += label(poolX, y, 140, ph, `${p}  free`, { dash: '4 4', c: C.ink3, tc: C.ink3 });
			}
			return (
				s +
				note(
					360,
					408,
					'schematic, not measured; the kernel reads through the table, so blocks need not be adjacent'
				)
			);
		}
	);

	fig(
		'06',
		'batch-throughput',
		414,
		'Two line charts against batch size 1 to 32 for Llama 3 8B at 8,192 tokens of context on an H100. Total tokens per second climbs to 2,126 and flattens toward a ceiling of about 3,120, while the per-user rate falls from 196 to 66.',
		() => {
			const S = 8192;
			const perB = (B) => {
				const t = Math.max((WEIGHT_BYTES + B * S * kvPerToken(KVH)) / BW, (B * 2 * PARAMS) / FLOPS);
				return { t, total: B / t, user: 1 / t };
			};
			const ceiling = BW / (S * kvPerToken(KVH));
			const x0 = 90;
			const xw = 560;
			const X = (B) => x0 + ((B - 1) / 31) * xw;
			let s = '';
			const chart = (top, hgt, max, ticks, pick, title, color, marks, ceil) => {
				const Y = (v) => top + hgt - (v / max) * hgt;
				s += text(x0 - 70, top - 12, title, { a: 'start', s: 12 });
				s +=
					line(x0, top, x0, top + hgt, { c: C.ink2, w: 1 }) +
					line(x0, top + hgt, x0 + xw, top + hgt, { c: C.ink2, w: 1 });
				ticks.forEach((v) => {
					s += line(x0 - 5, Y(v), x0, Y(v), { c: C.ink2, w: 1 });
					s += text(x0 - 9, Y(v) + 4, num(v), { a: 'end', c: C.ink3 });
					s += line(x0, Y(v), x0 + xw, Y(v), { c: C.grid, w: 0.7 });
				});
				let d = '';
				for (let B = 1; B <= 32; B++)
					d += `${B === 1 ? 'M' : 'L'}${f(X(B))} ${f(Y(pick(perB(B))))}`;
				if (ceil) {
					s += path(`M${x0} ${f(Y(ceil))}H${x0 + xw}`, { dash: '5 4', c: C.ink3, w: 1 });
					s += text(x0 + xw, Y(ceil) - 6, `ceiling if only the cache were read: ${num(ceil)}`, {
						a: 'end',
						c: C.ink2
					});
				}
				s += path(d, { c: color, w: 2.2 });
				marks.forEach(([B, dy, anchor]) => {
					const v = pick(perB(B));
					s += dot(X(B), Y(v), 5, color);
					s += text(
						X(B) + (anchor === 'end' ? -8 : anchor === 'start' ? 8 : 0),
						Y(v) + dy,
						num(v),
						{ a: anchor, s: 12 }
					);
				});
			};
			chart(
				40,
				130,
				3200,
				[0, 1000, 2000, 3000],
				(r) => r.total,
				'total tokens per second',
				C.ink,
				[
					[1, -10, 'start'],
					[16, -10, 'end'],
					[32, -12, 'end']
				],
				ceiling
			);
			chart(
				232,
				100,
				250,
				[0, 100, 200],
				(r) => r.user,
				'tokens per second per user',
				C.red,
				[
					[1, 20, 'start'],
					[16, 20, 'middle'],
					[32, -10, 'end']
				],
				null
			);
			const ax = 332;
			for (const B of [1, 8, 16, 24, 32]) {
				s += line(X(B), ax, X(B), ax + 5, { c: C.ink2, w: 1 });
				s += text(X(B), ax + 22, String(B), { c: C.ink3 });
			}
			s += text(x0 + xw / 2, ax + 38, 'batch size (users decoded together)', { c: C.ink3 });
			return (
				s +
				note(360, 406, '3.35 TB/s; weights 16.06 GB; each user adds 1 GiB of cache at 8,192 tokens')
			);
		}
	);
}
