// Plates for inference chapters 15 to 18 (figure agent C). Every plotted number is computed here
// with the formulas and constants the chapters use; the chapters' own printed values are asserted
// so the script fails loudly if a plate and its chapter ever disagree.
export default function register(fig, h) {
	const { C, f, path, line, box, arrow, text, note, label } = h;

	const dot = (x, y, r = 5, fill = C.red) =>
		`<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${fill}"/>`;
	const poly = (pts, o) => path(`M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`, o);
	const lin = (lo, hi, a, b) => (v) => a + ((v - lo) / (hi - lo)) * (b - a);
	const lg = (lo, hi, a, b) => (v) =>
		a + ((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * (b - a);
	const xTick = (x, yb, s, o = {}) =>
		line(x, yb, x, yb + 5, { w: 0.9 }) + (s === '' ? '' : text(x, yb + 20, s, o));
	const yTick = (xa, y, s) =>
		line(xa - 5, y, xa, y, { w: 0.9 }) + text(xa - 9, y + 4, s, { a: 'end' });
	const legendLine = (x, y, name, o) =>
		line(x, y, x + 34, y, o) + text(x + 44, y + 4, name, { a: 'start' });
	const num = (n) => Math.round(n).toLocaleString('en-US');
	const same = (what, got, want, tol = 0) => {
		if (Math.abs(got - want) > tol)
			throw new Error(`part-C ${what}: computed ${got}, chapter says ${want}`);
	};

	// ---------------------------------------------------------------- chapter 15
	// Llama 3 70B: 80 layers, 64 query heads, 8 KV heads, hidden 8192, gate/up width 28,672
	const L70 = 80;
	const HIDDEN = 8192;
	const QH = 64;
	const KVH70 = 8;
	const FF70 = 28672;
	const ALLREDUCES = 2 * L70;
	same('160 all-reduces', ALLREDUCES, 160);

	fig(
		'15',
		'layer-tp',
		394,
		'One transformer layer on four GPUs. Each GPU runs its own attention heads and its slice of the output projection, then one all-reduce adds the four partial tensors. Each GPU then runs its columns of the gate and up matrices and its rows of the down matrix, and a second all-reduce adds those. Two all-reduces per layer, 160 per forward pass of Llama 3 70B.',
		() => {
			const N = 4;
			const qPer = QH / N;
			const kvPer = KVH70 / N;
			const ffPer = FF70 / N;
			same('heads per GPU on 8 GPUs', QH / 8, 8);
			const y0 = 74;
			const pitch = 56;
			const bh = 46;
			const yEnd = y0 + (N - 1) * pitch + bh;
			const cols = {
				attn: [66, 96],
				proj: [180, 92],
				ar1: [290, 34],
				gate: [342, 100],
				down: [460, 92],
				ar2: [570, 34]
			};
			let s =
				text(173, 30, 'attention', { c: C.ink2 }) + text(449, 30, 'feed-forward', { c: C.ink2 });
			s +=
				line(66, 40, 272, 40, { c: C.ink3, w: 0.9 }) +
				line(342, 40, 552, 40, { c: C.ink3, w: 0.9 });
			for (const [key, name] of [
				['ar1', 'all-reduce 1'],
				['ar2', 'all-reduce 2']
			])
				s += text(cols[key][0] + cols[key][1] / 2, y0 - 8, name, { c: C.red });
			for (const key of ['ar1', 'ar2']) {
				const [x, w] = cols[key];
				s += box(x, y0, w, yEnd - y0, { fill: key === 'ar1' ? C.tint : C.red });
				s += text(x + w / 2, (y0 + yEnd) / 2 + 4, 'sum', { c: key === 'ar1' ? C.ink : C.paper });
			}
			for (let g = 0; g < N; g++) {
				const y = y0 + g * pitch;
				const yc = y + bh / 2;
				s += text(18, yc + 4, `GPU ${g}`, { a: 'start', c: C.ink2 });
				const cell = (key, l1, l2, fill = C.paper) => {
					const [x, w] = cols[key];
					return (
						box(x, y, w, bh, { fill }) +
						text(x + w / 2, y + 19, l1) +
						text(x + w / 2, y + 34, l2, { c: C.ink2 })
					);
				};
				s += cell(
					'attn',
					`heads ${g * qPer}-${(g + 1) * qPer - 1}`,
					`KV heads ${g * kvPer}-${(g + 1) * kvPer - 1}`
				);
				s += cell('proj', 'out proj', 'row slice');
				s += cell('gate', 'gate, up', `${num(ffPer)} cols`);
				s += cell('down', 'down', `${num(ffPer)} rows`);
				const seq = ['attn', 'proj', 'ar1', 'gate', 'down', 'ar2'];
				for (let i = 0; i + 1 < seq.length; i++) {
					const a = cols[seq[i]];
					const b = cols[seq[i + 1]];
					s += arrow(a[0] + a[1] + 1, yc, b[0] - 1, yc, { w: 1 });
				}
				s += arrow(cols.ar2[0] + cols.ar2[1] + 1, yc, 634, yc, { w: 1 });
			}
			s += text(640, y0 + (yEnd - y0) / 2 + 4, 'next layer', { a: 'start', c: C.ink2 });
			const msgMiB = (4096 * HIDDEN * 2) / 2 ** 20;
			same('64 MiB message', msgMiB, 64);
			s += note(
				360,
				yEnd + 34,
				'after each sum every GPU holds the full tensor and repeats the norm and residual add'
			);
			s += text(
				360,
				yEnd + 62,
				`2 all-reduces x ${L70} layers = ${ALLREDUCES} per forward pass of Llama 3 70B`,
				{ s: 12 }
			);
			s += text(
				360,
				yEnd + 84,
				`each carries tokens x ${num(HIDDEN)} x 2 bytes: ${msgMiB} MiB for a 4,096-token prefill`,
				{ s: 12, c: C.ink2 }
			);
			return s;
		}
	);

	fig(
		'15',
		'prefill-allreduce-time',
		352,
		(() => {
			const r = prefillAllReduce();
			return `Horizontal bar chart of the time for the 160 all-reduces of a 4,096-token Llama 3 70B prefill on 8 GPUs: NVLink ${r.nv.toFixed(1)} ms, PCIe Gen5 ${Math.round(r.p5)} ms, PCIe Gen4 ${Math.round(r.p4)} ms, against a dashed line at ${Math.round(r.comp)} ms of compute per GPU`;
		})(),
		() => {
			const r = prefillAllReduce();
			const x0 = 176;
			const x1 = 650;
			const X = lin(0, 600, x0, x1);
			const yb = 262;
			const bars = [
				['NVLink', '450 GB/s each way', r.nv],
				['PCIe Gen5', '64 GB/s each way', r.p5],
				['PCIe Gen4', '32 GB/s each way', r.p4]
			];
			let s = text(20, 24, 'ideal ring time of the 160 all-reduces, 64 MiB each, 8 GPUs', {
				a: 'start',
				c: C.ink3
			});
			s += arrow(x0, yb, x1 + 24, yb) + line(x0, yb, x0, 58, { c: C.ink2 });
			for (const t of [0, 100, 200, 300, 400, 500, 600]) s += xTick(X(t), yb, String(t));
			s += text((x0 + x1) / 2, yb + 44, 'milliseconds', { c: C.ink3 });
			bars.forEach(([name, sub, v], i) => {
				const y = 76 + i * 56;
				const len = X(v) - x0;
				s += text(x0 - 14, y + 17, name, { a: 'end' });
				s += text(x0 - 14, y + 32, sub, { a: 'end', c: C.ink2 });
				s += box(x0, y, len, 40, { fill: i === 0 ? C.tint : C.paper });
				const lab = `${v < 100 ? v.toFixed(1) : Math.round(v)} ms = ${(v / r.comp).toFixed(1)}x compute`;
				if (len > 190) s += text(x0 + len - 12, y + 25, lab, { a: 'end' });
				else s += text(Math.max(X(v), X(r.comp)) + 12, y + 25, lab, { a: 'start' });
			});
			s += line(X(r.comp), 62, X(r.comp), yb, { c: C.red, dash: '6 4', w: 1.6 });
			s += text(X(r.comp) + 8, 52, `compute per GPU: ${Math.round(r.comp)} ms`, {
				a: 'start',
				c: C.red
			});
			return (
				s +
				note(
					360,
					336,
					'on PCIe the talking costs several times the arithmetic, and overlap cannot hide that'
				)
			);
		}
	);

	function prefillAllReduce() {
		const S = 4096 * HIDDEN * 2; // bytes per all-reduce
		const N = 8;
		const ms = (bw) => ALLREDUCES * (((2 * (N - 1)) / N) * (S / bw)) * 1e3;
		const nv = ms(450e9);
		const p5 = ms(64e9);
		const p4 = ms(32e9);
		const comp = ((2 * 70.55e9 * 4096) / N / 989e12) * 1e3;
		same('NVLink ms', +nv.toFixed(1), 41.8);
		same('PCIe5 ms', Math.round(p5), 294);
		same('PCIe4 ms', Math.round(p4), 587);
		same('compute ms', Math.round(comp), 73);
		return { nv, p5, p4, comp };
	}

	fig(
		'15',
		'pipeline-bubble',
		348,
		'Pipeline timing diagram with 4 stages as rows and 7 time slots as columns. Four microbatches, numbered 1 to 4, enter one slot apart and move down the stages in a diagonal band. The 12 idle corner cells out of 28 are shaded: the bubble, 3 of 7 or 42.9 percent.',
		() => {
			const p = 4;
			const m = 4;
			const slots = m + p - 1;
			const x0 = 98;
			const cw = 56;
			const ch = 40;
			const y0 = 66;
			const pitch = 46;
			let idle = 0;
			let s = text(x0 + (slots * cw) / 2, 24, 'time slot', { c: C.ink3 });
			for (let t = 0; t < slots; t++)
				s += text(x0 + t * cw + cw / 2, 52, String(t + 1), { c: C.ink2 });
			for (let st = 0; st < p; st++) {
				const y = y0 + st * pitch;
				s += text(x0 - 10, y + ch / 2 + 4, `stage ${st + 1}`, { a: 'end' });
				for (let t = 0; t < slots; t++) {
					const mb = t - st + 1;
					const x = x0 + t * cw + 2;
					if (mb >= 1 && mb <= m) s += label(x, y, cw - 4, ch, String(mb), { fill: C.tint, s: 13 });
					else {
						idle++;
						s += box(x, y, cw - 4, ch, { fill: C.stone, hatch: true, w: 0.9 });
					}
				}
			}
			const frac = idle / (p * slots);
			same('idle cells', idle, p * (p - 1));
			same('bubble fraction', frac, (p - 1) / (m + p - 1), 1e-12);
			same('m=16 bubble', +(((p - 1) / (16 + p - 1)) * 100).toFixed(1), 15.8);
			const xr = 508;
			s += text(xr, 86, `p = ${p} stages`, { a: 'start' });
			s += text(xr, 108, `m = ${m} microbatches`, { a: 'start' });
			s += text(xr, 130, `slots = m + p - 1 = ${slots}`, { a: 'start' });
			s += text(xr, 152, `idle cells: ${idle} of ${p * slots}`, { a: 'start' });
			s += text(xr, 190, 'bubble =', { a: 'start', c: C.ink2 });
			s += text(xr, 214, '(p-1) / (m+p-1)', { a: 'start', s: 15, c: C.red });
			s += text(xr, 238, `= ${p - 1}/${slots} = ${(frac * 100).toFixed(1)}%`, {
				a: 'start',
				s: 15,
				c: C.red
			});
			const yl = y0 + p * pitch + 22;
			s += label(98, yl, 22, 22, '1', { fill: C.tint });
			s += text(130, yl + 15, 'busy, number = microbatch', { a: 'start' });
			s += box(370, yl, 22, 22, { fill: C.stone, hatch: true, w: 0.9 });
			s += text(402, yl + 15, 'idle: the bubble', { a: 'start' });
			return (
				s +
				note(
					360,
					yl + 56,
					`more microbatches shrink it: m = 16 gives ${(((p - 1) / (16 + p - 1)) * 100).toFixed(1)}%`
				)
			);
		}
	);

	// ---------------------------------------------------------------- chapter 16
	const distinct = (E, k, B) => E * (1 - (1 - k / E) ** B);

	fig(
		'16',
		'experts-read-vs-batch',
		392,
		(() => {
			return `Line chart on a log axis of the share of experts read per layer against batch size 1 to 256, under uniform routing. Mixtral (8 experts, top-2) goes from ${Math.round((distinct(8, 2, 1) / 8) * 100)} percent at batch 1 to ${Math.round((distinct(8, 2, 16) / 8) * 100)} percent at batch 16. A 256-expert top-8 model reaches ${Math.round((distinct(256, 8, 128) / 256) * 100)} percent at batch 128.`;
		})(),
		() => {
			same('Mixtral B=4', +distinct(8, 2, 4).toFixed(1), 5.5);
			same('Mixtral B=8', +distinct(8, 2, 8).toFixed(1), 7.2);
			same('DS B=8', Math.round(distinct(256, 8, 8)), 57);
			same('DS B=32', Math.round(distinct(256, 8, 32)), 163);
			same('DS B=128', Math.round(distinct(256, 8, 128)), 252);
			const x0 = 92;
			const x1 = 666;
			const yb = 296;
			const yt = 56;
			const X = lg(1, 256, x0, x1);
			const Y = lin(0, 100, yb, yt);
			const share = (E, k) => (B) => (distinct(E, k, B) / E) * 100;
			const mix = share(8, 2);
			const big = share(256, 8);
			const pts = [];
			for (let i = 0; i <= 80; i++) pts.push(2 ** (i / 10));
			let s = arrow(x0, yb, x1 + 18, yb) + arrow(x0, yb, x0, yt - 18);
			s += text(x0 - 70, yt - 24, 'share of experts read per layer', { a: 'start', c: C.ink3 });
			for (const t of [0, 25, 50, 75, 100]) s += yTick(x0, Y(t), `${t}%`);
			for (let e = 0; e <= 8; e++) s += xTick(X(2 ** e), yb, String(2 ** e));
			s += text((x0 + x1) / 2, yb + 44, 'batch size (tokens in the step, log scale)', {
				c: C.ink3
			});
			s += line(x0, Y(100), x1, Y(100), { dash: '6 5', c: C.ink3, w: 1 });
			s += poly(
				pts.map((B) => [X(B), Y(mix(B))]),
				{ w: 2.6, c: C.red }
			);
			s += poly(
				pts.map((B) => [X(B), Y(big(B))]),
				{ w: 2.4 }
			);
			const mark = (fn, B, fill, dx, dy, a) =>
				dot(X(B), Y(fn(B)), 5, fill) +
				text(X(B) + dx, Y(fn(B)) + dy, `${Math.round(fn(B))}%`, { a });
			s +=
				mark(mix, 1, C.red, 12, 20, 'start') +
				mark(mix, 4, C.red, 12, 16, 'start') +
				mark(mix, 16, C.red, 12, 18, 'start');
			s +=
				mark(big, 8, C.ink, -10, -10, 'end') +
				mark(big, 32, C.ink, -10, -10, 'end') +
				mark(big, 128, C.ink, 12, 18, 'start');
			s += legendLine(330, 246, 'Mixtral: 8 experts, top-2', { w: 2.6, c: C.red });
			s += legendLine(330, 270, '256 experts, top-8', { w: 2.4 });
			return (
				s +
				note(
					360,
					378,
					'uniform routing; real routers touch fewer experts, so measure on your traffic'
				)
			);
		}
	);

	fig(
		'16',
		'expert-parallel-all-to-all',
		418,
		'Schematic of expert parallelism on four GPUs holding two of eight experts each. Each GPU starts with four tokens coloured by the GPU that holds their chosen expert. A dispatch all-to-all sends every token to its expert GPU, where the tokens are grouped by colour and computed. A combine all-to-all returns every result to the GPU the token came from.',
		() => {
			const G = 4;
			const xs = { c1: 70, c2: 310, c3: 550, w: 112 };
			const y0 = 76;
			const pitch = 64;
			const bh = 54;
			const tokFill = [
				{ fill: C.ink },
				{ fill: C.red },
				{ fill: C.tint },
				{ fill: C.paper, hatch: true }
			];
			const tok = (x, y, d) => box(x, y, 16, 16, { ...tokFill[d], w: 1 });
			const rowC = (g) => y0 + g * pitch + bh / 2;
			let s = text(xs.c1 + xs.w / 2, 26, 'tokens at home', { c: C.ink2 });
			s += text(xs.c2 + xs.w / 2, 26, 'experts compute', { c: C.ink2 });
			s += text(xs.c3 + xs.w / 2, 26, 'results back home', { c: C.ink2 });
			s += text(246, 46, 'dispatch all-to-all') + arrow(200, 56, 292, 56, { w: 1.2 });
			s += text(486, 46, 'combine all-to-all') + arrow(440, 56, 532, 56, { w: 1.2 });
			// the two meshes: every GPU sends one token to every GPU
			for (let i = 0; i < G; i++)
				for (let j = 0; j < G; j++) {
					s += path(`M${xs.c1 + xs.w} ${f(rowC(i))}L${xs.c2} ${f(rowC(j))}`, { c: C.ink3, w: 0.8 });
					s += path(`M${xs.c2 + xs.w} ${f(rowC(j))}L${xs.c3} ${f(rowC(i))}`, { c: C.ink3, w: 0.8 });
				}
			for (let g = 0; g < G; g++) {
				const y = y0 + g * pitch;
				s += text(16, y + bh / 2 + 4, `GPU ${g}`, { a: 'start', c: C.ink2 });
				s +=
					box(xs.c1, y, xs.w, bh, { fill: C.paper }) + box(xs.c3, y, xs.w, bh, { fill: C.paper });
				s += box(xs.c2, y, xs.w, bh, { fill: C.paper });
				s += text(xs.c2 + xs.w / 2, y + 16, `experts ${2 * g}, ${2 * g + 1}`);
				for (let t = 0; t < G; t++) {
					const tx = (col) => col + 10 + t * 25;
					const dest = (g + t) % G; // token t of GPU g picks an expert on GPU dest
					s += tok(tx(xs.c1), y + 19, dest); // at home, colour = expert GPU
					s += tok(tx(xs.c2), y + 29, g); // arrived at expert GPU g, so every token has colour g
					s += tok(tx(xs.c3), y + 19, (g + t) % G); // results returned home
				}
			}
			const yl = y0 + G * pitch + 22;
			s += text(70, yl + 12, 'colour = GPU holding the chosen expert:', { a: 'start' });
			for (let d = 0; d < G; d++) {
				const x = 342 + d * 82;
				s += tok(x, yl, d) + text(x + 24, yl + 12, `GPU ${d}`, { a: 'start' });
			}
			return (
				s +
				note(
					360,
					yl + 46,
					'schematic, not measured: one expert per token drawn, top-2 sends two copies'
				)
			);
		}
	);

	// ---------------------------------------------------------------- chapter 17
	// Llama 3 8B head width 128, RoPE base 500,000, trained on 8,192 tokens, extended by s = 16
	const ROPE = (() => {
		const d = 128;
		const base = 500000;
		const trained = 8192;
		const s = 16;
		const n = d / 2;
		const out = [];
		for (let i = 0; i < n; i++) {
			const theta = base ** (-(2 * i) / d);
			const turns = (trained * theta) / (2 * Math.PI);
			const ramp = Math.min(1, Math.max(0, (turns - 1) / (32 - 1)));
			out.push({
				i,
				turns,
				pi: s,
				ntk: s ** ((2 * i) / (d - 2)), // base' = base * s^(d/(d-2)) slows pair i by (base'/base)^(2i/d)
				yarn: 1 / ((1 - ramp) / s + ramp)
			});
		}
		const cnt = {
			fast: out.filter((r) => r.turns > 32).length,
			never: out.filter((r) => r.turns < 1).length
		};
		cnt.mid = n - cnt.fast - cnt.never;
		same('pairs never turning', cnt.never, 29);
		same('pairs turning 32+', cnt.fast, 19);
		same('pairs in between', cnt.mid, 16);
		same('yarn pair 0', +out[0].yarn.toFixed(2), 1.0);
		same('yarn pair 20', +out[20].yarn.toFixed(2), 1.46);
		same('yarn pair 32', +out[32].yarn.toFixed(2), 11.36);
		same('yarn pair 40', +out[40].yarn.toFixed(2), 16);
		same('yarn pair 63', +out[63].yarn.toFixed(2), 16);
		same('ntk base', +((500000 * s ** (d / (d - 2))) / 1e6).toFixed(2), 8.36);
		same('ntk last pair', out[63].ntk, 16, 1e-9);
		return { rows: out, cnt, n };
	})();

	fig(
		'17',
		'rope-slowdown-by-pair',
		410,
		`Chart of how much each of the 64 RoPE pairs of Llama 3 8B is slowed when stretching 8,192 to 131,072 tokens (s = 16). Position interpolation divides every pair by 16. NTK-aware scaling rises smoothly from 1 at pair 0 to 16 at pair 63. YaRN with alpha 1 and beta 32 leaves the first ${ROPE.cnt.fast} pairs at 1, blends the next ${ROPE.cnt.mid}, and divides the last ${ROPE.cnt.never} by 16.`,
		() => {
			const { rows, cnt, n } = ROPE;
			const x0 = 84;
			const x1 = 690;
			const yb = 300;
			const yt = 60;
			const pw = (x1 - x0) / n;
			const X = (i) => x0 + (i + 0.5) * pw;
			const Y = lin(0, 16, yb, yt);
			let s = arrow(x0, yb, x1 + 14, yb) + arrow(x0, yb, x0, yt - 22);
			s += text(x0 - 60, yt - 28, 'slow-down (divisor of the angle per token)', {
				a: 'start',
				c: C.ink3
			});
			for (const t of [1, 4, 8, 12, 16]) s += yTick(x0, Y(t), String(t));
			for (const i of [0, 16, 32, 48, 63]) s += xTick(X(i), yb, String(i));
			s += text((x0 + x1) / 2, yb + 76, 'RoPE pair index (0 turns fastest, 63 slowest)', {
				c: C.ink3
			});
			// YaRN bars
			for (const r of rows) {
				const top = Y(r.yarn);
				s += `<rect x="${f(X(r.i) - pw * 0.34)}" y="${f(top)}" width="${f(pw * 0.68)}" height="${f(yb - top)}" fill="${C.tint}" stroke="${C.red}" stroke-width="0.8"/>`;
			}
			// position interpolation and NTK-aware
			s += line(x0, Y(16), x1, Y(16), { c: C.ink2, dash: '7 5', w: 1.6 });
			s += poly(
				rows.map((r) => [X(r.i), Y(r.ntk)]),
				{ w: 2.4 }
			);
			// group boundaries from the chapter's thresholds (1 and 32 turns)
			const b1 = cnt.fast;
			const b2 = cnt.fast + cnt.mid;
			for (const b of [b1, b2])
				s += line(x0 + b * pw, yb, x0 + b * pw, yb + 52, { c: C.ink3, dash: '3 4', w: 1 });
			s += text(x0 + (b1 * pw) / 2, yb + 46, `${cnt.fast} left alone`, { c: C.ink2 });
			s += text(x0 + (b1 + cnt.mid / 2) * pw, yb + 46, `${cnt.mid} blended`, { c: C.ink2 });
			s += text(x0 + (b2 + cnt.never / 2) * pw, yb + 46, `${cnt.never} divided by 16`, {
				c: C.ink2
			});
			s +=
				dot(X(32), Y(rows[32].yarn), 4.5, C.red) +
				text(X(32) - 10, Y(rows[32].yarn) - 8, `${rows[32].yarn.toFixed(1)}`, { a: 'end' });
			s += `<rect x="${f(X(32) + 6)}" y="${f(Y(rows[32].ntk) + 4)}" width="30" height="17" fill="${C.paper}"/>`;
			s +=
				dot(X(32), Y(rows[32].ntk), 4.5, C.ink) +
				text(X(32) + 10, Y(rows[32].ntk) + 17, `${rows[32].ntk.toFixed(1)}`, { a: 'start' });
			s += legendLine(112, 86, 'position interpolation: 16 for all', {
				w: 1.6,
				c: C.ink2,
				dash: '7 5'
			});
			s += legendLine(112, 110, 'NTK-aware: smooth curve', { w: 2.4 });
			s +=
				box(112, 122, 34, 14, { fill: C.tint, c: C.red, w: 0.9 }) +
				text(156, 134, 'YaRN, alpha 1, beta 32', { a: 'start' });
			return s;
		}
	);

	// ---------------------------------------------------------------- chapter 18
	fig(
		'18',
		'disaggregated-pools',
		332,
		'Block diagram of disaggregated serving. A router sends each prompt to a prefill pool of four GPUs. Arrows labelled KV cache carry the 262 MB cache of a 2,000-token prompt to a decode pool of three GPUs. Dashed arrows lead from the prefill pool back to the router, labelled TTFT, and from the decode pool, labelled TPOT.',
		() => {
			// chapter 18 worked example: Llama 3 8B, 2,000-token prompts, 300 output tokens, 60 requests per second
			const prompt = 2000;
			const kvToken = 2 * 32 * 8 * 128 * 2;
			const kvMB = (prompt * kvToken) / 1e6;
			const prefillMs = ((2 * 8.03e9 * prompt) / (0.5 * 989e12)) * 1e3;
			const prefillRps = (0.5 * 989e12) / (2 * 8.03e9) / prompt;
			const stepMs = ((16.06e9 + 128 * 2150 * kvToken) / 3.35e12) * 1e3;
			const decodeRps = 128 / (stepMs / 1e3) / 300;
			const ibMs = ((prompt * kvToken) / (400e9 / 8)) * 1e3;
			same('KV MB', Math.round(kvMB), 262);
			same('prefill ms', Math.round(prefillMs), 65);
			same('prefill rps', +prefillRps.toFixed(1), 15.4);
			same('TPOT ms', +stepMs.toFixed(1), 15.6, 0.05);
			same('decode rps', +decodeRps.toFixed(1), 27.4);
			same('IB ms', +ibMs.toFixed(1), 5.2);
			const needP = 60 / prefillRps;
			const needD = 60 / decodeRps;
			same('prefill GPUs for 60 rps', +needP.toFixed(1), 3.9);
			same('decode GPUs for 60 rps', +needD.toFixed(1), 2.2);
			const nP = Math.ceil(needP);
			const nD = Math.ceil(needD);
			const yTop = 112;
			const yBot = 232;
			let s = '';
			// router
			s += label(14, 150, 80, 44, 'router', { fill: C.tint, s: 13 });
			s += text(54, 214, 'queues and', { c: C.ink2 }) + text(54, 228, 'admission', { c: C.ink2 });
			// prefill pool, 2 x 2
			const px = 172;
			s += box(px, yTop, 160, yBot - yTop, { dash: '5 4', c: C.ink2 });
			for (let g = 0; g < nP; g++)
				s += label(px + 12 + (g % 2) * 72, yTop + 12 + Math.floor(g / 2) * 52, 64, 44, `P${g}`, {
					fill: C.paper
				});
			// decode pool, 3 in a row
			const dx = 492;
			s += box(dx, yTop, 214, yBot - yTop, { dash: '5 4', c: C.ink2 });
			for (let g = 0; g < nD; g++)
				s += label(dx + 12 + g * 66, 150, 58, 44, `D${g}`, { fill: C.paper });
			// request, KV cache
			s += arrow(96, 172, px - 2, 172) + text(134, 164, 'prompt');
			s += arrow(px + 162, 152, dx - 2, 152) + arrow(px + 162, 192, dx - 2, 192);
			s += text((px + 162 + dx) / 2, 142, 'KV cache', { c: C.red });
			s += text((px + 162 + dx) / 2, 218, `${Math.round(kvMB)} MB per prompt`, { c: C.ink2 });
			s += text((px + 162 + dx) / 2, 234, `${ibMs.toFixed(1)} ms on 400 Gb/s`, { c: C.ink2 });
			// dashed latency signals back to the router
			const dash = { dash: '6 4', w: 1.3 };
			s +=
				line(px + 80, yTop, px + 80, 62, dash) +
				line(px + 80, 62, 66, 62, dash) +
				arrow(66, 62, 66, 148, dash);
			s += text(px + 8, 54, 'TTFT', { c: C.red, s: 12 });
			s +=
				line(dx + 107, yTop, dx + 107, 34, dash) +
				line(dx + 107, 34, 38, 34, dash) +
				arrow(38, 34, 38, 148, dash);
			s += text(dx + 8, 26, 'TPOT', { c: C.red, s: 12 });
			// pool captions
			s += text(px + 80, yBot + 26, `prefill pool, ${nP} GPUs`);
			s += text(px + 80, yBot + 44, `${prefillRps.toFixed(1)} requests/s each`, { c: C.ink2 });
			s += text(px + 80, yBot + 60, `${Math.round(prefillMs)} ms per prompt`, { c: C.ink2 });
			s += text(dx + 107, yBot + 26, `decode pool, ${nD} GPUs`);
			s += text(dx + 107, yBot + 44, `${decodeRps.toFixed(1)} requests/s each`, { c: C.ink2 });
			s += text(dx + 107, yBot + 60, `TPOT ${stepMs.toFixed(1)} ms at batch 128`, { c: C.ink2 });
			return (
				s +
				note(
					360,
					yBot + 92,
					`sized for 60 requests per second: ${needP.toFixed(1)} and ${needD.toFixed(1)} GPUs, rounded up`
				)
			);
		}
	);
}
