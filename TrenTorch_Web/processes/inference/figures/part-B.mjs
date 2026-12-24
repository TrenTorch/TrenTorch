// Plates for inference chapters 07 to 14 (letter B). Every plotted number is computed here
// from the formulas and constants the chapters use (Llama 3 8B on an H100), except where a
// plate says "schematic".
//
// Shared constants, as in the chapters:
//   weights 16.06 GB in BF16, P = 8.03e9 parameters, H100 3.35 TB/s and 989 TFLOP/s,
//   KV cache 2 * 32 * 8 * 128 * 2 = 131,072 bytes per token.

const BW = 3.35e12;
const PEAK = 989e12;
const P = 8.03e9;
const W_BF16 = 2 * P; // 16.06e9 bytes
const KV_TOKEN = 2 * 32 * 8 * 128 * 2; // 131,072 bytes
const MS = 1e3;

// ms for a decode step of B sequences, weights at bw bytes each, extra bytes read from the KV cache
const stepMs = (B, bw = 2, kvBytes = 0, tokens = B) =>
	Math.max((P * bw + kvBytes) / BW, (2 * P * tokens) / PEAK) * MS;

// Chapter 14: results printed by the chapter's own numpy script (default_rng(0)); train, test accuracy.
const PROBE = [
	{ name: 'noise labels', train: 1.0, test: 0.49 },
	{ name: 'planted signal', train: 1.0, test: 0.86 },
	{ name: 'shuffled control', train: 1.0, test: 0.51 }
];

const thousands = (n) => Math.round(n).toLocaleString('en-US');

export default function register(fig, h) {
	const { C, f, path, line, box, arrow, text, note, label } = h;

	const dot = (x, y, r = 5, fill = C.red) =>
		`<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${fill}"/>`;
	const poly = (pts, o) => path(`M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`, o);
	const lin = (lo, hi, a, b) => (v) => a + ((v - lo) / (hi - lo)) * (b - a);
	const lg = (lo, hi, a, b) => (v) =>
		a + ((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * (b - a);
	// short tick on the bottom axis (up) or left axis (left)
	const xTick = (x, yb, s, o = {}) =>
		line(x, yb, x, yb + 5, { w: 0.9 }) + (s === '' ? '' : text(x, yb + 20, s, o));
	const yTick = (xa, y, s) =>
		line(xa - 5, y, xa, y, { w: 0.9 }) + text(xa - 9, y + 4, s, { a: 'end' });
	// legend swatch: a short line sample plus its name
	const legendLine = (x, y, name, o) =>
		line(x, y, x + 34, y, o) + text(x + 44, y + 4, name, { a: 'start' });

	// ------------------------------------------------------------------ chapter 07
	fig(
		'07',
		'kept-tokens-zipf',
		376,
		(() => {
			const r = zipf();
			return `Line chart on a log axis of how many tokens survive against temperature from 0.5 to 2 on the Zipf toy with s = 1.5 over 128,256 tokens. Top-p 0.9 keeps ${thousands(r.at(2).topP)} tokens at temperature 2 while min-p 0.1 keeps ${r.at(2).minP}`;
		})(),
		() => {
			const R = zipf();
			const x0 = 100,
				x1 = 670,
				yb = 292,
				yt = 52;
			const X = lin(0.5, 2, x0, x1);
			const Y = (v) => yb - ((Math.log10(v) + 0.5) / 5.5) * (yb - yt);
			let s = arrow(x0, yb, x1 + 16, yb) + arrow(x0, yb, x0, yt - 18);
			s += text(x0 - 80, yt - 22, 'tokens kept (log scale)', { a: 'start', c: C.ink3 });
			for (let k = 0; k <= 5; k++) s += yTick(x0, Y(10 ** k), thousands(10 ** k));
			for (const T of [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]) s += xTick(X(T), yb, T.toFixed(2));
			s += text((x0 + x1) / 2, yb + 44, 'temperature', { c: C.ink3 });
			s += poly(
				R.rows.map((r) => [X(r.T), Y(r.topP)]),
				{ w: 2.4, c: C.red }
			);
			s += poly(
				R.rows.map((r) => [X(r.T), Y(r.minP)]),
				{ w: 2.4 }
			);
			for (const T of [0.7, 1, 1.5, 2]) {
				const r = R.at(T);
				s += dot(X(T), Y(r.topP)) + dot(X(T), Y(r.minP), 5, C.ink);
				s += text(X(T) - 9, Y(r.topP) - 9, thousands(r.topP), { a: 'end' });
				s += text(X(T) + 9, Y(r.minP) + 17, String(r.minP), { a: 'start' });
			}
			s += legendLine(122, 66, 'top-p 0.9', { w: 2.4, c: C.red });
			s += legendLine(122, 90, 'min-p 0.1', { w: 2.4 });
			return (
				s +
				note(x1 - 110, Y(90), 'min-p stays under 25') +
				note(
					360,
					yb + 70,
					`at T = 2 top-p keeps ${Math.round((100 * R.at(2).topP) / R.N)}% of the vocabulary; min-p keeps ${R.at(2).minP} tokens`
				)
			);
		}
	);

	// ------------------------------------------------------------------ chapter 08
	fig(
		'08',
		'throughput-vs-latency',
		420,
		(() => {
			const a = batchModel(1);
			const b = batchModel(256);
			return `Two stacked line charts against batch size from 1 to 256 on a log axis, for Llama 3 8B on an H100 with 1,000 tokens of context. Total tokens per second rises from ${thousands(a.total)} to ${thousands(b.total)} and flattens, while tokens per second for each user falls from ${thousands(a.user)} to ${thousands(b.user)}`;
		})(),
		() => {
			const x0 = 90,
				x1 = 680;
			const X = lg(1, 256, x0, x1);
			const grid = [];
			for (let k = 0; k <= 80; k++) grid.push(2 ** (k / 10));
			const marks = [1, 8, 32, 64, 128, 256];
			let s = '';
			const panel = (yt, yb, max, ticks, title, key, fill) => {
				const Y = lin(0, max, yb, yt);
				s += arrow(x0, yb, x1 + 16, yb) + arrow(x0, yb, x0, yt - 14);
				s += text(x0 - 70, yt - 20, title, { a: 'start', c: C.ink3 });
				for (const t of ticks) s += yTick(x0, Y(t), thousands(t));
				for (let k = 0; k <= 8; k++) s += xTick(X(2 ** k), yb, panelLabels ? String(2 ** k) : '');
				s += poly(
					grid.map((B) => [X(B), Y(batchModel(B)[key])]),
					{ w: 2.4, c: fill }
				);
				for (const B of marks) {
					const v = batchModel(B)[key];
					s += dot(X(B), Y(v), 5, fill);
					if (key === 'total')
						s += text(X(B) - (B === 1 ? -9 : 9), Y(v) - 10, thousands(v), {
							a: B === 1 ? 'start' : 'end'
						});
					else s += text(X(B) + 9, Y(v) - 10, thousands(v), { a: 'start' });
				}
			};
			let panelLabels = false;
			panel(
				50,
				175,
				18000,
				[0, 6000, 12000, 18000],
				'total tokens per second, all users',
				'total',
				C.red
			);
			panelLabels = true;
			panel(232, 350, 250, [0, 100, 200], 'tokens per second for one user', 'user', C.ink);
			s += text((x0 + x1) / 2, 350 + 44, 'batch size (log scale)', { c: C.ink3 });
			return (
				s +
				note(
					360,
					412,
					'the weight read is shared by the batch; each sequence still reads its own cache'
				)
			);
		}
	);

	// ------------------------------------------------------------------ chapter 09
	fig(
		'09',
		'step-time-vs-batch',
		372,
		(() => {
			const [a, b] = [2, 1].map(starB);
			return `Line chart of decode step time in ms against batch size 0 to 512 for Llama 3 8B on an H100. The BF16 weights line is flat at ${stepMs(1, 2).toFixed(2)} ms until batch ${Math.round(a)}, the INT8 line is flat at ${stepMs(1, 1).toFixed(2)} ms until batch ${Math.round(b)}, and after that both follow the rising compute time`;
		})(),
		() => {
			const x0 = 90,
				x1 = 680,
				yb = 292,
				yt = 50;
			const X = lin(0, 512, x0, x1);
			const Y = lin(0, 18, yb, yt);
			const comp = (B) => ((2 * P * B) / PEAK) * MS;
			const bf = stepMs(1, 2);
			const i8 = stepMs(1, 1);
			const kb = starB(2);
			const ki = starB(1);
			let s = arrow(x0, yb, x1 + 16, yb) + arrow(x0, yb, x0, yt - 14);
			s += text(x0 - 70, yt - 20, 'step time (ms)', { a: 'start', c: C.ink3 });
			for (const t of [0, 5, 10, 15]) s += yTick(x0, Y(t), String(t));
			for (const B of [0, 128, 256, 384, 512]) s += xTick(X(B), yb, String(B));
			s += text((x0 + x1) / 2, yb + 44, 'batch size (tokens in the step)', { c: C.ink3 });
			s += poly(
				[
					[X(0), Y(0)],
					[X(512), Y(comp(512))]
				],
				{ w: 1.4, c: C.ink3, dash: '5 4' }
			);
			s += poly(
				[
					[X(0), Y(bf)],
					[X(kb), Y(bf)],
					[X(512), Y(comp(512))]
				],
				{ w: 2.6, c: C.red }
			);
			s += poly(
				[
					[X(0), Y(i8)],
					[X(ki), Y(i8)],
					[X(512), Y(comp(512))]
				],
				{ w: 2.2, dash: '7 4' }
			);
			s += dot(X(kb), Y(bf)) + dot(X(ki), Y(i8), 5, C.ink);
			s += text(X(kb) + 10, Y(bf) + 20, `B = ${Math.round(kb)}`, { a: 'start' });
			s += text(X(ki) + 10, Y(i8) + 20, `B = ${Math.round(ki)}`, { a: 'start' });
			s += dot(X(512), Y(comp(512)), 5, C.red);
			s += text(X(512) - 10, Y(comp(512)) - 10, `${comp(512).toFixed(2)} ms for both`, {
				a: 'end'
			});
			s += legendLine(118, 62, `BF16 weights, ${bf.toFixed(2)} ms floor`, { w: 2.6, c: C.red });
			s += legendLine(118, 86, `INT8 weights, ${i8.toFixed(2)} ms floor`, { w: 2.2, dash: '7 4' });
			s += legendLine(
				118,
				110,
				`compute time, ${(((2 * P) / PEAK) * 1e6).toFixed(1)} µs per token`,
				{ w: 1.4, c: C.ink3, dash: '5 4' }
			);
			return (
				s +
				note(
					360,
					364,
					'flat means memory bound; once a line meets the compute time, only faster arithmetic helps'
				)
			);
		}
	);

	// ------------------------------------------------------------------ chapter 10
	fig(
		'10',
		'kv-per-token',
		262,
		(() => {
			return `Bar chart of KV cache per token in KiB: ${kvModels()
				.map((m) => `${m.name} ${m.kib}`)
				.join(', ')}`;
		})(),
		() => {
			const rows = kvModels();
			const scale = 330 / Math.max(...rows.map((r) => r.kib));
			const xb = 300;
			let s = text(xb, 28, 'KiB of KV cache per token, BF16', { a: 'start', c: C.ink3 });
			rows.forEach((r, i) => {
				const y = 48 + i * 40;
				const len = Math.max(3, r.kib * scale);
				s += text(xb - 12, y + 17, r.name, { a: 'end' });
				s += box(xb, y, len, 26, { fill: r.mla ? C.red : C.tint });
				s += text(xb + len + 10, y + 17, `${r.kib} KiB`, { a: 'start' });
			});
			s += line(xb, 40, xb, 48 + rows.length * 40 - 8, { c: C.ink2 });
			const mla = rows.find((r) => r.mla).kib;
			return (
				s +
				note(
					360,
					244,
					`MLA stores ${(rows[0].kib / mla).toFixed(1)} times less per token than Llama 2 7B`
				)
			);
		}
	);

	fig(
		'10',
		'speculation-under-load',
		372,
		(() => {
			const k = specKnees();
			return `Line chart of speculative decoding speed-up against batch size 1 to 512 on a log axis for Llama 3 8B on an H100 with accept rate 0.8, 4 draft tokens and draft cost 0.1. The speed-up is flat at ${specRatio(1).toFixed(2)} until batch ${Math.floor(k.flat)}, then falls and crosses 1.0 near batch ${Math.round(k.cross)}`;
		})(),
		() => {
			const k = specKnees();
			const x0 = 90,
				x1 = 680,
				yb = 292,
				yt = 50;
			const X = lg(1, 512, x0, x1);
			const Y = lin(0, 2.8, yb, yt);
			const pts = [];
			for (let i = 0; i <= 90; i++) pts.push(2 ** (i / 10));
			for (const B of [k.flat, k.cross]) pts.push(B);
			pts.sort((a, b) => a - b);
			let s = arrow(x0, yb, x1 + 16, yb) + arrow(x0, yb, x0, yt - 14);
			s += text(x0 - 70, yt - 20, 'speed-up (speculative / plain tokens per second)', {
				a: 'start',
				c: C.ink3
			});
			for (const t of [0, 1, 2]) s += yTick(x0, Y(t), t.toFixed(1));
			for (let e = 0; e <= 9; e++) s += xTick(X(2 ** e), yb, String(2 ** e));
			s += text((x0 + x1) / 2, yb + 44, 'batch size (log scale)', { c: C.ink3 });
			s +=
				line(x0, Y(1), x1, Y(1), { dash: '6 5', c: C.ink3 }) +
				text(x1 + 12, Y(1) + 4, '1.0', { a: 'start', c: C.ink3 });
			s += poly(
				pts.map((B) => [X(B), Y(specRatio(B))]),
				{ w: 2.6, c: C.red }
			);
			s += dot(X(k.flat), Y(specRatio(k.flat))) + dot(X(k.cross), Y(1), 5, C.ink);
			s += text(X(1) + 10, Y(specRatio(1)) - 12, `${specRatio(1).toFixed(2)} while memory bound`, {
				a: 'start'
			});
			s += text(X(k.flat) + 10, Y(specRatio(k.flat)) - 10, `B = ${Math.floor(k.flat)}`, {
				a: 'start'
			});
			s += text(X(k.cross) + 10, Y(1) - 10, `B = ${Math.round(k.cross)}`, { a: 'start' });
			s += note(520, 268, 'below 1.0 speculation is slower');
			return s + note(360, 364, 'only 3.36 of 5 scored tokens are kept; the waste costs compute');
		}
	);

	// ------------------------------------------------------------------ chapter 11
	fig(
		'11',
		'int4-step-time',
		372,
		(() => {
			const b4 = 4.125 / 8;
			return `Line chart of decode step time in ms against batch size 0 to 512 for Llama 3 8B on an H100. BF16 weights are flat at ${stepMs(1, 2).toFixed(2)} ms until batch ${Math.round(starB(2))}, INT4 with groups of 128 is flat at ${stepMs(1, b4).toFixed(2)} ms until batch ${Math.round(starB(b4))}. At batch 64 INT4 is ${(stepMs(64, 2) / stepMs(64, b4)).toFixed(1)} times faster, at 128 it is ${(stepMs(128, 2) / stepMs(128, b4)).toFixed(1)} times faster, and from batch 295 the two lines coincide`;
		})(),
		() => {
			const b4 = (4 + 16 / 128) / 8; // 0.516 bytes per weight: 4-bit code plus a 16-bit scale per 128
			const x0 = 90,
				x1 = 680,
				yb = 292,
				yt = 50;
			const X = lin(0, 512, x0, x1);
			const Y = lin(0, 18, yb, yt);
			const comp = (B) => ((2 * P * B) / PEAK) * MS;
			const bf = stepMs(1, 2);
			const q4 = stepMs(1, b4);
			const kb = starB(2);
			const kq = starB(b4);
			let s = arrow(x0, yb, x1 + 16, yb) + arrow(x0, yb, x0, yt - 14);
			s += text(x0 - 70, yt - 20, 'step time (ms)', { a: 'start', c: C.ink3 });
			for (const t of [0, 5, 10, 15]) s += yTick(x0, Y(t), String(t));
			for (const B of [0, 128, 256, 384, 512]) s += xTick(X(B), yb, String(B));
			s += text((x0 + x1) / 2, yb + 44, 'batch size (tokens in the step)', { c: C.ink3 });
			s += poly(
				[
					[X(0), Y(bf)],
					[X(kb), Y(bf)],
					[X(512), Y(comp(512))]
				],
				{ w: 2.6, c: C.red }
			);
			s += poly(
				[
					[X(0), Y(q4)],
					[X(kq), Y(q4)],
					[X(512), Y(comp(512))]
				],
				{ w: 2.2, dash: '7 4' }
			);
			s += dot(X(kb), Y(bf)) + dot(X(kq), Y(q4), 5, C.ink);
			s += text(X(kb) + 10, Y(bf) + 20, `B = ${Math.round(kb)}`, { a: 'start' });
			s += text(X(kq) + 14, Y(q4) - 14, `B = ${Math.round(kq)}`, { a: 'start' });
			for (const B of [64, 128]) {
				const a = Y(stepMs(B, 2));
				const b = Y(stepMs(B, b4));
				s +=
					arrow(X(B), a + 3, X(B), b - 3, { w: 1.3 }) + arrow(X(B), b - 3, X(B), a + 3, { w: 1.3 });
				s += text(
					X(B) + (B === 64 ? -9 : 9),
					(a + b) / 2 + 4,
					`${(stepMs(B, 2) / stepMs(B, b4)).toFixed(1)}x`,
					{ a: B === 64 ? 'end' : 'start' }
				);
			}
			s += dot(X(512), Y(comp(512)), 5, C.red);
			s += text(X(512) - 10, Y(comp(512)) - 10, `${comp(512).toFixed(2)} ms for both`, {
				a: 'end'
			});
			s += legendLine(240, 62, `BF16 weights, ${bf.toFixed(2)} ms floor`, { w: 2.6, c: C.red });
			s += legendLine(240, 86, `INT4, groups of 128, ${q4.toFixed(2)} ms floor`, {
				w: 2.2,
				dash: '7 4'
			});
			return (
				s +
				note(
					360,
					364,
					'arrows show how many times faster INT4 is; from batch 295 the two lines are the same'
				)
			);
		}
	);

	fig(
		'11',
		'q4-0-block',
		268,
		'Byte layout of one Q4_0 block: a 2 byte FP16 scale followed by 16 bytes, each holding two 4 bit codes, 18 bytes for 32 weights, which is 4.5 bits per weight',
		() => {
			const scaleBytes = 2;
			const codeBytes = 16;
			const total = scaleBytes + codeBytes;
			const weights = codeBytes * 2;
			const bits = (total * 8) / weights;
			const bw = 36;
			const x0 = (720 - total * bw) / 2;
			const y = 100;
			let s = '';
			for (let i = 0; i < total; i++) {
				const isScale = i < scaleBytes;
				s += box(x0 + i * bw, y, bw, 40, { fill: isScale ? C.red : C.tint, w: 0.9 });
				s += text(x0 + i * bw + bw / 2, y + 25, String(i), {
					s: 11,
					c: isScale ? C.paper : C.ink2
				});
			}
			const brace = (a, b, txt, ty) => {
				const xa = x0 + a * bw + 3;
				const xb = x0 + b * bw - 3;
				return (
					line(xa, y - 10, xb, y - 10) +
					line(xa, y - 10, xa, y - 3) +
					line(xb, y - 10, xb, y - 3) +
					text((xa + xb) / 2, ty, txt)
				);
			};
			s += brace(0, scaleBytes, 'scale d', y - 40);
			s += text(x0 + (scaleBytes * bw) / 2, y - 24, 'FP16, 2 bytes', { c: C.ink2 });
			s += brace(
				scaleBytes,
				total,
				`${weights} codes of 4 bits: ${codeBytes} bytes, two per byte`,
				y - 28
			);
			s += text(x0 - 6, y + 25, 'byte', { a: 'end', c: C.ink3 });
			// zoom on one code byte
			const zi = 5;
			const zx = x0 + zi * bw;
			const zw = 96;
			const zy = 190;
			const zx0 = 230 - zw;
			s += line(zx, y + 40, zx0, zy - 2, { c: C.ink3, w: 0.9, dash: '3 4' });
			s += line(zx + bw, y + 40, zx0 + 2 * zw, zy - 2, { c: C.ink3, w: 0.9, dash: '3 4' });
			s += label(zx0, zy, zw, 34, '4-bit code', { fill: C.paper });
			s += label(zx0 + zw, zy, zw, 34, '4-bit code', { fill: C.paper });
			s += text(zx0 + zw, zy + 52, 'one byte: two weights', { c: C.ink2 });
			return (
				s +
				text(x0 + total * bw, y + 62, `${total} bytes = ${total * 8} bits`, { a: 'end' }) +
				text(
					x0 + total * bw,
					y + 82,
					`${total * 8} bits / ${weights} weights = ${bits} bits each`,
					{ a: 'end', c: C.red }
				)
			);
		}
	);

	// ------------------------------------------------------------------ chapter 12
	fig(
		'12',
		'chunked-timeline',
		444,
		(() => {
			const t = chunkTimes();
			return `Timeline of decoder tokens for four running sequences. Without chunking an ${thousands(t.promptTokens)} token prompt runs as one ${t.whole.toFixed(0)} ms iteration and no sequence gets a token for that long. With chunks of 512 tokens the prompt takes ${t.slices} iterations of ${t.slice.toFixed(1)} ms and every sequence gets a token in every iteration`;
		})(),
		() => {
			const t = chunkTimes();
			const x0 = 100;
			const X = lin(0, 180, x0, 690);
			const seqs = ['A', 'B', 'C', 'D'];
			let s = '';
			const lanes = (y0, ticks) => {
				seqs.forEach((q, i) => {
					const y = y0 + i * 22;
					s += text(x0 - 12, y + 15, `seq ${q}`, { a: 'end', c: C.ink3 });
					s += line(x0, y + 11, X(180), y + 11, { w: 0.6, c: C.ink3 });
					for (const tk of ticks) s += line(X(tk), y + 2, X(tk), y + 20, { c: C.red, w: 2.2 });
				});
			};
			// panel 1: whole prefill
			s += text(x0 - 80, 24, 'without chunking', { a: 'start', s: 12 });
			s += label(
				X(t.start),
				36,
				X(t.start + t.whole) - X(t.start),
				24,
				`prefill ${t.promptTokens.toLocaleString('en-US')} tokens, ${t.whole.toFixed(0)} ms`,
				{ fill: C.tint }
			);
			s += text(x0 - 12, 53, 'prefill', { a: 'end', c: C.ink3 });
			const topTicks = [];
			for (let tk = t.decode; tk <= t.start + 1e-9; tk += t.decode) topTicks.push(tk);
			const afterWhole = t.start + t.whole;
			topTicks.push(afterWhole);
			for (let tk = afterWhole + t.decode; tk <= 180; tk += t.decode) topTicks.push(tk);
			lanes(68, topTicks);
			const gapY = 68 + 4 * 22 + 12;
			s +=
				line(X(t.start), gapY, X(afterWhole), gapY) +
				line(X(t.start), gapY - 5, X(t.start), gapY + 5) +
				line(X(afterWhole), gapY - 5, X(afterWhole), gapY + 5);
			s += text(
				(X(t.start) + X(afterWhole)) / 2,
				gapY + 20,
				`no token for ${t.whole.toFixed(0)} ms`
			);
			// panel 2: chunked
			const y2 = 214;
			s += text(x0 - 80, y2 - 14, `with chunking: ${t.slices} slices of ${t.slice.toFixed(1)} ms`, {
				a: 'start',
				s: 12
			});
			let tcur = t.start;
			const chunkTicks = [];
			for (let tk = t.decode; tk <= t.start + 1e-9; tk += t.decode) chunkTicks.push(tk);
			t.slicesMs.forEach((d) => {
				const a = X(tcur);
				const b = X(tcur + d);
				s += box(a + 0.5, y2, b - a - 1, 24, { fill: C.tint, w: 0.8 });
				tcur += d;
				chunkTicks.push(tcur);
			});
			s += text(x0 - 12, y2 + 17, 'prefill', { a: 'end', c: C.ink3 });
			for (let tk = tcur + t.decode; tk <= 180; tk += t.decode) chunkTicks.push(tk);
			lanes(y2 + 32, chunkTicks);
			const yb2 = y2 + 32 + 4 * 22 + 12;
			s +=
				line(X(t.start), yb2, X(t.start + t.slice), yb2) +
				line(X(t.start), yb2 - 5, X(t.start), yb2 + 5) +
				line(X(t.start + t.slice), yb2 - 5, X(t.start + t.slice), yb2 + 5);
			s += text(X(t.start + t.slice) + 10, yb2 + 4, `${t.slice.toFixed(1)} ms between tokens`, {
				a: 'start'
			});
			// shared time axis
			const ya = 384;
			s += arrow(x0, ya, 700, ya);
			for (const tk of [0, 50, 100, 150]) s += xTick(X(tk), ya, String(tk));
			s += text(700, ya + 20, 'ms', { a: 'end', c: C.ink3 });
			return (
				s +
				note(400, 436, 'red ticks are decoder tokens; the prompt arrives at 29 ms in both panels')
			);
		}
	);

	// ------------------------------------------------------------------ chapter 13
	fig(
		'13',
		'intensity-vs-rows',
		372,
		(() => {
			const m = ridgeM();
			return `Log log line chart of matrix multiply arithmetic intensity against rows m from 1 to 8192 for a 4096 by 4096 FP16 matrix. Intensity is about m for small m and flattens towards 2,048. It crosses the H100 ridge point of 295 FLOP per byte at m = ${Math.round(m)}; below that the multiply is memory bound, above it compute bound`;
		})(),
		() => {
			const x0 = 90,
				x1 = 680,
				yb = 280,
				yt = 40;
			const X = lg(0.5, 8192, x0, x1);
			const Y = (v) => yb - ((Math.log10(v) + 0.35) / (Math.log10(4096) + 0.35)) * (yb - yt);
			const ridge = PEAK / BW;
			const m0 = ridgeM();
			let s = arrow(x0, yb, x1 + 16, yb) + arrow(x0, yb, x0, yt - 18);
			s += text(x0 - 70, yt - 22, 'FLOP per byte (log scale)', { a: 'start', c: C.ink3 });
			for (const v of [1, 10, 100, 1000]) s += yTick(x0, Y(v), thousands(v));
			for (const e of [0, 3, 6, 9, 12]) s += xTick(X(2 ** e), yb, thousands(2 ** e));
			s += xTick(X(8192), yb, '8,192');
			s += text(
				(x0 + x1) / 2,
				yb + 44,
				'rows m (tokens sharing one read of the weights, log scale)',
				{ c: C.ink3 }
			);
			s += line(x0, Y(ridge), x1, Y(ridge), { dash: '6 5', c: C.red, w: 1.6 });
			s += text(x0 + 12, Y(ridge) - 8, `H100 ridge point ${Math.round(ridge)}`, {
				a: 'start',
				c: C.red
			});
			const pts = [];
			for (let k = 0; k <= 130; k++) pts.push(2 ** (k / 10));
			s += poly(
				pts.map((m) => [X(m), Y(intensity(m))]),
				{ w: 2.6 }
			);
			s += line(X(m0), Y(ridge), X(m0), yb, { dash: '3 4', c: C.ink3, w: 0.9 });
			const rows = [1, 8, 64, 295, 1024, 8192];
			for (const m of rows) {
				const v = intensity(m);
				s += dot(X(m), Y(v), 5, m * 1 > m0 ? C.red : C.ink);
				const below = m < m0;
				s += below
					? text(X(m) + 9, Y(v) + 17, v.toFixed(1), { a: 'start' })
					: text(X(m) - 9, Y(v) - 10, v.toFixed(1).replace(/\B(?=(\d{3})+(?!\d))/g, ','), {
							a: 'end'
						});
			}
			s += note(250, Y(ridge) - 44, 'above the line: compute bound');
			s +=
				text(x1, Y(ridge) + 66, 'below the line:', { a: 'end', c: C.ink2 }) +
				text(x1, Y(ridge) + 82, 'memory bound', { a: 'end', c: C.ink2 });
			s += text(X(m0) - 8, yb - 8, `m = ${Math.round(m0)}`, { a: 'end', c: C.ink2 });
			return s + note(360, yb + 76, 'dots are the rows of the table: 4,096 by 4,096 matrix, FP16');
		}
	);

	fig(
		'13',
		'bytes-per-step',
		372,
		(() => {
			const r = stackRows();
			return `Stacked bars of bytes read per decode step at batch 1, 16, 64 and 256 for Llama 3 8B with 2,000 tokens each. Weights stay at 16.06 GB while the KV cache grows from ${r[0].kv.toFixed(2)} GB to ${r[3].kv.toFixed(1)} GB. Step time is ${r.map((x) => x.ms.toFixed(2)).join(', ')} ms`;
		})(),
		() => {
			const rows = stackRows();
			const x0 = 90,
				yb = 296,
				yt = 70;
			const Y = lin(0, 100, yb, yt);
			let s = arrow(x0, yb, 700, yb) + arrow(x0, yb, x0, yt - 18);
			s += text(x0 - 70, yt - 18, 'GB read per step', { a: 'start', c: C.ink3 });
			for (const v of [0, 25, 50, 75, 100]) s += yTick(x0, Y(v), String(v));
			const bw = 104;
			rows.forEach((r, i) => {
				const x = 130 + i * 142;
				s += box(x, Y(r.w), bw, Y(0) - Y(r.w), { fill: C.stone });
				const kh = Math.max(2.5, Y(0) - Y(r.kv));
				s += box(x, Y(r.w) - kh, bw, kh, { fill: C.red, w: 0.9 });
				s += text(x + bw / 2, Y(r.w + r.kv) - 34, `${r.ms.toFixed(2)} ms`, { s: 12 });
				s += text(x + bw / 2, Y(r.w + r.kv) - 14, `${r.total.toFixed(1)} GB`, { c: C.ink2 });
				s += text(x + bw / 2, yb + 20, `batch ${r.B}`);
				s += text(x + bw / 2, yb + 38, `KV ${Math.round(r.share * 100)}% of bytes`, { c: C.ink2 });
				if (i >= 2)
					s += text(x + bw / 2, Y(r.w / 2) + 4, `weights ${r.w.toFixed(2)}`, { c: C.ink });
				if (i >= 2)
					s += text(x + bw / 2, Y(r.w) - kh / 2 + 4, `KV ${r.kv.toFixed(1)}`, { c: C.paper });
			});
			s += line(x0, Y(72), 700, Y(72), { dash: '6 5', c: C.ink3, w: 1.2 });
			s += text(x0 + 10, Y(72) - 8, '72 GB the engine may use', { a: 'start', c: C.ink2 });
			s +=
				box(100, 14, 14, 14, { fill: C.stone, w: 0.9 }) +
				text(122, 26, 'weights, read once per step', { a: 'start' });
			s +=
				box(380, 14, 14, 14, { fill: C.red, w: 0.9 }) +
				text(402, 26, 'KV cache, grows with batch', { a: 'start' });
			return (
				s +
				note(
					360,
					360,
					'ideal bound: bytes read divided by 3.35 TB/s; batch 256 does not fit in 80 GB'
				)
			);
		}
	);

	fig(
		'13',
		'change-flips-with-batch',
		392,
		(() => {
			const g = changeRows();
			return `Grouped bars of tokens per second at batch 16, 64 and 128 for four setups: baseline, 8-bit weights, 8-bit cache and both. At batch 16 8-bit weights give ${thousands(g[0].v[1])} and the 8-bit cache ${thousands(g[0].v[2])}. At batch 128 the cache gives ${thousands(g[2].v[2])} and weights ${thousands(g[2].v[1])}, so the best single change flips`;
		})(),
		() => {
			const groups = changeRows();
			const names = ['baseline', '8-bit weights', '8-bit cache', 'both'];
			const x0 = 80,
				yb = 280,
				yt = 52;
			const Y = lin(0, 18000, yb, yt);
			let s = arrow(x0, yb, 704, yb) + arrow(x0, yb, x0, yt - 18);
			s += text(x0 - 60, yt - 24, 'tokens per second', { a: 'start', c: C.ink3 });
			for (const v of [0, 6000, 12000, 18000]) s += yTick(x0, Y(v), thousands(v));
			const bw = 38;
			const gap = 8;
			const gw = 4 * bw + 3 * gap;
			const fills = [C.stone, C.tint, C.tint, C.red];
			groups.forEach((g, gi) => {
				const gx = 108 + gi * 210;
				const bestSingle = g.v[1] > g.v[2] * 1.02 ? 1 : g.v[2] > g.v[1] * 1.02 ? 2 : -1;
				g.v.forEach((v, i) => {
					const x = gx + i * (bw + gap);
					s += box(x, Y(v), bw, yb - Y(v), { fill: fills[i], hatch: i === 2, w: 1 });
					if (bestSingle === i)
						s += box(x - 3, Y(v) - 3, bw + 6, yb - Y(v) + 3, { c: C.red, w: 1.8 });
					s += text(x + bw / 2, Y(v) - 8 - (bestSingle === i ? 4 : 0), thousands(v), { s: 11 });
				});
				s += text(gx + gw / 2, yb + 20, `batch ${g.B}`, { s: 12 });
				s += text(
					gx + gw / 2,
					yb + 38,
					bestSingle < 0 ? 'about equal' : `${names[bestSingle]} win${bestSingle === 1 ? '' : 's'}`,
					{ c: C.ink2 }
				);
			});
			// legend
			names.forEach((n, i) => {
				const lx = 96 + i * 150;
				s +=
					box(lx, 340, 14, 14, { fill: fills[i], hatch: i === 2, w: 0.9 }) +
					text(lx + 22, 352, n, { a: 'start' });
			});
			return (
				s +
				note(360, 382, 'the boxed bar is the better single change; "both" stacks the two savings')
			);
		}
	);

	// ------------------------------------------------------------------ chapter 14
	fig(
		'14',
		'logit-lens-schematic',
		350,
		'Schematic, not measured: rank of the correct next token against layer on a log scale for the plain logit lens and the tuned lens. Both fall towards rank 1 in the later layers, and the tuned lens is better in the early layers',
		() => {
			const x0 = 100,
				x1 = 670,
				yb = 262,
				yt = 56;
			const X = lin(0, 32, x0, x1);
			const Y = (lr) => yb - (lr / 5) * (yb - yt);
			const sig = (z) => 1 / (1 + Math.exp(-z));
			const plain = (l) => 0 + 4.7 * (1 - sig((l - 19) / 2.6));
			const tuned = (l) => 0 + 3.4 * (1 - sig((l - 11) / 3.6));
			let s = arrow(x0, yb, x1 + 16, yb) + arrow(x0, yb, x0, yt - 20);
			s += text(20, yt - 22, 'rank of the correct token (log scale)', { a: 'start', c: C.ink3 });
			const names = ['1', '10', '100', '1k', '10k', '100k'];
			for (let k = 0; k <= 5; k++) s += yTick(x0, Y(k), names[k]);
			for (const l of [0, 8, 16, 24, 32]) s += xTick(X(l), yb, String(l));
			s += text((x0 + x1) / 2, yb + 44, 'layer', { c: C.ink3 });
			const grid = [];
			for (let l = 0; l <= 32; l += 0.5) grid.push(l);
			s += poly(
				grid.map((l) => [X(l), Y(plain(l))]),
				{ w: 2.6, c: C.red }
			);
			s += poly(
				grid.map((l) => [X(l), Y(tuned(l))]),
				{ w: 2.6 }
			);
			s += legendLine(430, 82, 'plain logit lens', { w: 2.6, c: C.red });
			s += legendLine(430, 106, 'tuned lens', { w: 2.6 });
			s += note(270, Y(3.2), 'tuned lens is ahead early');
			s += text(520, 20, 'schematic, not measured', { s: 13, c: C.red });
			return s + note(360, yb + 78, 'shapes only: real curves depend on the model and the prompt');
		}
	);

	fig(
		'14',
		'probe-accuracy',
		352,
		`Bars of train and test accuracy for three linear probe runs with 100 training points in 512 dimensions. Train accuracy is ${PROBE.map((p) => p.train.toFixed(2)).join(', ')}. Test accuracy is ${PROBE.map((p) => p.test.toFixed(2)).join(', ')} for noise labels, planted signal and shuffled control`,
		() => {
			const x0 = 100,
				yb = 280,
				yt = 60;
			const Y = lin(0, 1, yb, yt);
			let s = arrow(x0, yb, 700, yb) + arrow(x0, yb, x0, yt - 18);
			s += text(x0 - 60, yt - 24, 'accuracy', { a: 'start', c: C.ink3 });
			for (const v of [0, 0.25, 0.5, 0.75, 1]) s += yTick(x0, Y(v), v.toFixed(2));
			const bw = 56;
			PROBE.forEach((p, i) => {
				const cx = 200 + i * 170;
				s += box(cx - bw - 4, Y(p.train), bw, yb - Y(p.train), { fill: C.stone });
				s += box(cx + 4, Y(p.test), bw, yb - Y(p.test), { fill: C.red });
				s += text(cx - bw / 2 - 4, Y(p.train) - 8, p.train.toFixed(2));
				s += text(cx + bw / 2 + 4, Y(p.test) - 8, p.test.toFixed(2));
				s += text(cx, yb + 20, p.name, { s: 12 });
			});
			s += line(x0, Y(0.5), 604, Y(0.5), { dash: '6 5', c: C.ink, w: 1.4 });
			s += text(612, Y(0.5) + 4, 'chance 0.5', { a: 'start' });
			s += box(440, 20, 14, 14, { fill: C.stone, w: 0.9 }) + text(462, 32, 'train', { a: 'start' });
			s += box(540, 20, 14, 14, { fill: C.red, w: 0.9 }) + text(562, 32, 'test', { a: 'start' });
			return (
				s +
				note(
					360,
					336,
					'the probe fits 100 training points perfectly even when the labels are noise'
				)
			);
		}
	);

	fig(
		'14',
		'attribution-vs-exact',
		410,
		(() => {
			const S = patchSites();
			return `Scatter of attribution patching estimates against exact patching effects for ${S.sites.length} toy sites, each a two token softmax attention. Most sites lie near the diagonal. The ${S.sat.length} saturated sites have exact effects of at least ${Math.min(...S.sat.map((p) => p.exact)).toFixed(2)} but estimates of at most ${Math.max(...S.sat.map((p) => p.est)).toFixed(2)}, and the worked case from the chapter has exact effect ${S.worked.exact.toFixed(4)} and estimate ${S.worked.est.toFixed(4)}`;
		})(),
		() => {
			const S = patchSites();
			const X = lin(-1.1, 1.1, 130, 460);
			const Y = lin(-1.1, 1.1, 360, 30);
			let s = arrow(130, 360, 478, 360) + arrow(130, 360, 130, 14);
			for (const v of [-1, -0.5, 0, 0.5, 1]) {
				s += xTick(X(v), 360, v.toFixed(1)) + yTick(130, Y(v), v.toFixed(1));
			}
			s += text(295, 402, 'exact patching effect', { c: C.ink3 });
			s += text(144, 20, 'attribution estimate', { a: 'start', c: C.ink3 });
			s += line(X(-1.1), Y(-1.1), X(1.1), Y(1.1), { dash: '6 5', c: C.ink3, w: 1.2 });
			for (const p of S.sites) s += dot(X(p.exact), Y(p.est), 4, C.ink);
			for (const p of S.sat) s += dot(X(p.exact), Y(p.est), 5, C.red);
			s += dot(X(S.worked.exact), Y(S.worked.est), 7, C.red);
			s += text(X(S.worked.exact), Y(S.worked.est) + 26, 'worked case', { c: C.red });
			s +=
				text(500, 70, 'dots near the dashed', { a: 'start' }) +
				text(500, 88, 'diagonal: estimate', { a: 'start' }) +
				text(500, 106, 'matches exact patching', { a: 'start' });
			s +=
				text(500, 190, 'red dots: saturated', { a: 'start', c: C.red }) +
				text(500, 208, 'attention, gradient', { a: 'start', c: C.red }) +
				text(500, 226, 'near zero', { a: 'start', c: C.red });
			s +=
				text(500, 290, 'worked case:', { a: 'start' }) +
				text(500, 308, `exact ${S.worked.exact.toFixed(4)}`, { a: 'start' }) +
				text(500, 326, `estimate ${S.worked.est.toFixed(4)}`, { a: 'start' }) +
				text(
					500,
					344,
					`about ${thousands(Math.round(S.worked.exact / S.worked.est / 100) * 100)}x too small`,
					{ a: 'start' }
				);
			return s;
		}
	);

	// ================================================================== models and data
	// Chapter 07: Zipf toy, logit = -s ln r over 128,256 tokens, s = 1.5. Probability at rank r is proportional to r^(-s/T).
	function zipf() {
		const N = 128256;
		const s = 1.5;
		const rows = [];
		const one = (T) => {
			const a = s / T;
			let Z = 0;
			for (let r = 1; r <= N; r++) Z += Math.pow(r, -a);
			let c = 0;
			let topP = N;
			for (let r = 1; r <= N; r++) {
				c += Math.pow(r, -a) / Z;
				if (c >= 0.9) {
					topP = r;
					break;
				}
			}
			// min-p 0.1: keep tokens whose probability is above 0.1 of the leader's (a token exactly on the line is cut)
			let minP = 0;
			for (let r = 1; r <= N && Math.pow(r, -a) > 0.1; r++) minP = r;
			return { T, topP, minP };
		};
		for (let k = 0; k <= 60; k++) rows.push(one(0.5 + k * 0.025));
		const at = (T) => rows.find((r) => Math.abs(r.T - T) < 1e-9) ?? one(T);
		// the chapter's table
		const want = { 0.7: [5, 2], 1: [56, 4], 1.5: [37342, 9], 2: [85862, 21] };
		for (const [T, [tp, mp]] of Object.entries(want)) {
			const r = at(+T);
			if (r.topP !== tp || r.minP !== mp)
				throw new Error(`zipf toy disagrees with chapter 07 table at T=${T}: ${r.topP}, ${r.minP}`);
		}
		return { rows, at, N };
	}

	// Chapter 08: bandwidth-only step time with 1,000 cached tokens per sequence.
	function batchModel(B) {
		const ms = stepMs(B, 2, B * 1000 * KV_TOKEN);
		return { step: ms, total: (B / ms) * MS, user: MS / ms };
	}

	// Chapters 09 and 11: batch at which a step with weights of bw bytes becomes compute bound.
	function starB(bw) {
		return (P * bw) / BW / ((2 * P) / PEAK);
	}

	// Chapter 10: bytes of KV cache per token.
	function kvModels() {
		const mha = (L, H, d) => (2 * L * H * d * 2) / 1024;
		return [
			{ name: 'Llama 2 7B', kib: mha(32, 32, 128) },
			{ name: 'Llama 3 8B', kib: mha(32, 8, 128) },
			{ name: 'Llama 3 70B', kib: mha(80, 8, 128) },
			{ name: '60-layer MLA model', kib: ((512 + 64) * 60 * 2) / 1024, mla: true }
		];
	}

	// Chapter 10: speculation under load, alpha 0.8, gamma 4, draft cost c = 0.1.
	function specRatio(B) {
		const alpha = 0.8;
		const gamma = 4;
		const c = 0.1;
		const E = (1 - alpha ** (gamma + 1)) / (1 - alpha);
		const tMem = stepMs(1, 2);
		const comp = (tok) => ((2 * P * tok) / PEAK) * MS;
		const normal = Math.max(tMem, comp(B));
		const spec = gamma * c * tMem + Math.max(tMem, comp((gamma + 1) * B));
		return (E * normal) / spec;
	}
	function specKnees() {
		const tMem = stepMs(1, 2);
		const perTok = ((2 * P) / PEAK) * MS;
		const flat = tMem / (5 * perTok);
		// ratio = E * tMem / (gamma c tMem + 5 perTok B) while plain decoding is memory bound
		const E = (1 - 0.8 ** 5) / 0.2;
		const cross = (E * tMem - 0.4 * tMem) / (5 * perTok);
		return { flat, cross };
	}

	// Chapter 12: 8,000 token prompt and 20 decoders, budget 512.
	function chunkTimes() {
		const decoders = 20;
		const prompt = 8000;
		const budget = 512;
		const decode = stepMs(1, 2);
		const perTok = ((2 * P) / PEAK) * MS;
		const whole = Math.max(decode, (prompt + decoders) * perTok);
		const slicesMs = [];
		let left = prompt;
		while (left > 0) {
			const take = Math.min(left, budget - decoders);
			slicesMs.push(Math.max(decode, (take + decoders) * perTok));
			left -= take;
		}
		return {
			decode,
			whole,
			slicesMs,
			slices: slicesMs.length,
			slice: slicesMs[0],
			promptTokens: prompt + decoders,
			start: 6 * decode
		};
	}

	// Chapter 13: intensity of an m by k times k by n multiply at 2 bytes per element, k = n = 4096.
	function intensity(m, k = 4096, n = 4096) {
		return (2 * m * k * n) / (2 * (m * k + k * n + m * n));
	}
	function ridgeM() {
		const ridge = PEAK / BW;
		return (ridge * 4096 * 4096) / (4096 * 4096 - ridge * 2 * 4096);
	}
	function stackRows() {
		return [1, 16, 64, 256].map((B) => {
			const kvB = B * 2000 * KV_TOKEN;
			const total = W_BF16 + kvB;
			return {
				B,
				w: W_BF16 / 1e9,
				kv: kvB / 1e9,
				total: total / 1e9,
				ms: stepMs(B, 2, kvB),
				share: kvB / total
			};
		});
	}
	function changeRows() {
		const k = 2000 * KV_TOKEN;
		const tps = (B, wb, kb) => (B / stepMs(B, wb, B * k * kb)) * MS;
		return [16, 64, 128].map((B) => ({
			B,
			v: [tps(B, 2, 1), tps(B, 1, 1), tps(B, 2, 0.5), tps(B, 1, 0.5)]
		}));
	}

	// Chapter 14: toy sites, each a two token softmax attention. m = sigmoid(score difference d).
	// Estimate = (change in d) * m (1 - m) at the corrupted point; exact effect = m_clean - m_corrupt.
	function patchSites() {
		let seed = 12345;
		const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		const sig = (z) => 1 / (1 + Math.exp(-z));
		const make = (dc, dd) => {
			const m = sig(dc);
			return { exact: sig(dc + dd) - m, est: m * (1 - m) * dd };
		};
		const sites = [];
		for (let i = 0; i < 64; i++) {
			const dc = (rand() - 0.5) * 6;
			const dd = (rand() + rand() + rand() - 1.5) * 3.4;
			sites.push(make(dc, dd));
		}
		const sat = [];
		for (let i = 0; i < 5; i++) sat.push(make(-(3.5 + rand() * 4), 7 + rand() * 8));
		return { sites, sat, worked: make(-10, 20) };
	}
}
