/* eslint-disable */
// @ts-nocheck -- verbatim copy of the prototype library (plain JS); typed through ./index.ts
/* TrenTorch illustration library.
   One source for every plate: the landing page calls these at runtime for
   interactive states, and build.mjs renders each default state to a standalone
   .svg file and prerenders them into index.html.
   Style: pen-and-ink, thin strokes, faint grid, ultramarine as the only fill ink,
   serif-italic annotations, mono labels. */
const api = (function (root) {
	const C = {
		ink: '#171820',
		ink2: '#4A4B55',
		ink3: '#8A8780',
		ultra: '#D11F1F',
		peri: '#F8DADA',
		clay: '#B8755C',
		stone: '#E7E1D6',
		grid: '#E9E3D8',
		paper: '#FBF9F5'
	};
	const SERIF = "'Instrument Serif', 'Times New Roman', serif";
	const MONO = "'Geist Mono', ui-monospace, monospace";
	const f = (n) => +n.toFixed(2);

	/* deterministic PRNG so every render matches the shipped file */
	const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

	function svg(name, w, h, label, body, extra = '') {
		// aria-label supplies the accessible name; a <title> also creates a browser tooltip that
		// sits over the artwork and obscures it in the paper and curriculum cards.
		return `<svg xmlns="http://www.w3.org/2000/svg" class="ill ill-${name}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" ${extra}>${body}</svg>`;
	}
	function grid(id, w, h, step = 24, op = 1) {
		return `<defs><pattern id="g-${id}" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><path d="M${step} 0H0V${step}" fill="none" stroke="${C.grid}" stroke-width="1"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#g-${id})" opacity="${op}"/>`;
	}
	const t = (x, y, s, o = {}) =>
		`<text x="${f(x)}" y="${f(y)}" ${o.anchor ? `text-anchor="${o.anchor}"` : ''} font-family="${o.serif ? SERIF : MONO}" ${o.serif ? 'font-style="italic"' : ''} font-size="${o.size || (o.serif ? 20 : 10.5)}" fill="${o.fill || (o.serif ? C.ink : C.ink2)}" ${o.ls ? `letter-spacing="${o.ls}"` : ''} ${o.cls ? `class="${o.cls}"` : ''}>${s}</text>`;
	const line = (x1, y1, x2, y2, o = {}) =>
		`<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" fill="none" stroke="${o.c || C.ink}" stroke-width="${o.w || 1.1}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''} ${o.op ? `opacity="${o.op}"` : ''} ${o.cls ? `class="${o.cls}"` : ''} stroke-linecap="round" ${o.draw ? 'pathLength="1"' : ''}/>`;
	const arrowHead = (x, y, ang, c = C.ink, s = 6) => {
		const a1 = ang + Math.PI * 0.82,
			a2 = ang - Math.PI * 0.82;
		return `<path d="M${f(x + Math.cos(a1) * s)} ${f(y + Math.sin(a1) * s)}L${f(x)} ${f(y)}L${f(x + Math.cos(a2) * s)} ${f(y + Math.sin(a2) * s)}" fill="none" stroke="${c}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`;
	};
	const hatch = (id) =>
		`<pattern id="h-${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V5" stroke="${C.ink}" stroke-width=".8"/></pattern>`;

	/* ---------------------------------------------------------- 1. neural planes (hero) */
	function neuralPlanes(o = {}) {
		const W = 760,
			H = 600,
			hero = o.hero !== false;
		const r = rng(11),
			P = 5,
			ROWS = 12,
			COLS = 5;
		const pos = (k, rr, c) => [96 + k * 136 + c * 10, 118 + rr * 27 - c * 9];
		let dots = '',
			links = '',
			chain = '';
		for (let k = 0; k < P; k++)
			for (let c = 0; c < COLS; c++)
				for (let rr = 0; rr < ROWS; rr++) {
					const [x, y] = pos(k, rr, c);
					dots += `<circle cx="${f(x)}" cy="${f(y)}" r="1.7" fill="${C.ink}" opacity="${f(0.92 - c * 0.14)}"/>`;
				}
		const nodes = [];
		for (let k = 0; k < P - 1; k++) {
			for (let i = 0; i < 7; i++) {
				const a = Math.floor(r() * ROWS),
					b = Math.max(0, Math.min(ROWS - 1, a + Math.floor(r() * 7) - 3));
				const [x1, y1] = pos(k, a, COLS - 1),
					[x2, y2] = pos(k + 1, b, 0);
				links += line(x1, y1, x2, y2, { c: C.ultra, w: 0.85, op: 0.55 });
			}
		}
		// three activation chains; JS lights them in turn
		for (let ch = 0; ch < 3; ch++) {
			let prev = null;
			const rows = [];
			for (let k = 0; k < P; k++) rows.push(Math.floor(r() * ROWS));
			rows.forEach((rr, k) => {
				const c = k === 0 ? COLS - 1 : 0,
					[x, y] = pos(k, rr, c);
				if (prev)
					chain += `<path class="edge" data-ch="${ch}" data-k="${k}" d="M${f(prev[0])} ${f(prev[1])}L${f(x)} ${f(y)}" fill="none" stroke="${C.ultra}" stroke-width="1.6" pathLength="1"/>`;
				nodes.push(
					`<circle class="node" data-ch="${ch}" data-k="${k}" cx="${f(x)}" cy="${f(y)}" r="4" fill="${C.paper}" stroke="${C.ultra}" stroke-width="1.4"/>`
				);
				// exit from the back column of the same plane
				const [bx, by] = pos(k, rr, COLS - 1);
				if (k > 0 && k < P - 1) chain += line(x, y, bx, by, { c: C.ultra, w: 1, op: 0.6 });
				prev = k < P - 1 ? [bx, by] : null;
			});
		}
		let ann = '';
		// attention annotation
		ann += t(300, 72, 'softmax(QKᵀ/√d) V', { serif: true, size: 22 });
		ann +=
			`<path d="M380 80c6 14 4 22-2 30" fill="none" stroke="${C.ink}" stroke-width="1"/>` +
			arrowHead(378, 110, Math.PI * 0.6);
		['x', 'layer 1', 'layer 2', 'layer 3', 'ŷ'].forEach((s, k) => {
			const [x] = pos(k, 0, 2);
			ann += t(x, 470, s, { anchor: 'middle', size: 10 });
		});
		if (hero) {
			// y = f(x; θ) with swash
			ann += t(560, 40, 'y = f(x; θ)', { serif: true, size: 30 });
			ann += `<path class="draw" pathLength="1" d="M556 52c40 6 96 2 140-8" fill="none" stroke="${C.ultra}" stroke-width="2" stroke-linecap="round"/>`;
			// computational-graph fragment
			const g = [
				[54, 538, 'W'],
				[54, 584, 'x'],
				[138, 561, '×'],
				[222, 561, '+'],
				[306, 561, 'σ'],
				[390, 561, 'L']
			];
			g.forEach(([x, y, s], i) => {
				ann +=
					i < 2
						? `<rect x="${x - 13}" y="${y - 13}" width="26" height="26" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.1"/>`
						: `<circle cx="${x}" cy="${y}" r="16" fill="${i === 5 ? C.ultra : C.paper}" stroke="${i === 5 ? C.ultra : C.ink}" stroke-width="1.1"/>`;
				ann += t(x, y + 6, s, {
					anchor: 'middle',
					serif: true,
					size: 17,
					fill: i === 5 ? C.paper : C.ink
				});
			});
			ann +=
				line(67, 541, 123, 556) +
				line(67, 581, 123, 566) +
				line(154, 561, 206, 561) +
				line(238, 561, 290, 561) +
				line(322, 561, 374, 561);
			ann +=
				`<path class="draw" pathLength="1" d="M384 545C330 500 120 492 62 522" fill="none" stroke="${C.ultra}" stroke-width="1.2" stroke-dasharray="4 4"/>` +
				arrowHead(62, 522, Math.PI * 0.88, C.ultra);
			ann += t(214, 500, '∂L/∂W', { serif: true, size: 19, fill: C.ultra });
			// CUDA kernel launch: one warp of 32 lanes, a few active
			ann += t(512, 520, 'kernel&lt;&lt;&lt;grid, block&gt;&gt;&gt;(x)', { size: 12, fill: C.ink });
			for (let i = 0; i < 32; i++) {
				const on = [4, 5, 6, 7, 18, 19].includes(i);
				ann += `<rect class="${on ? 'lane' : ''}" x="${512 + i * 6.7}" y="${534}" width="4.6" height="26" fill="${on ? C.ultra : 'none'}" stroke="${on ? C.ultra : C.ink3}" stroke-width=".8"/>`;
			}
			ann += `<path d="M512 570h214" stroke="${C.ink}" stroke-width="1"/><path d="M512 566v8M726 566v8" stroke="${C.ink}" stroke-width="1"/>`;
			ann += t(619, 590, 'one warp · 32 threads in lockstep', { size: 10, anchor: 'middle' });
			// accent squares
			ann += `<rect x="40" y="96" width="14" height="14" fill="${C.ultra}"/><rect x="704" y="352" width="10" height="10" fill="${C.ultra}"/>`;
		}
		return svg(
			'neural-planes',
			W,
			H,
			'Layers of a neural network drawn as dotted planes, joined by attention connections',
			grid('np', W, H, 24, 0.9) +
				links +
				dots +
				`<g class="chains">${chain}${nodes.join('')}</g>` +
				ann
		);
	}

	/* ---------------------------------------------------------- 2. attention matrix */
	function attentionMatrix() {
		const W = 520,
			H = 420,
			toks = ['The', 'model', 'reads', 'its', 'own', 'past'],
			n = 6,
			s = 44,
			x0 = 150,
			y0 = 96;
		const r = rng(5);
		let b = grid('am', W, H, 22, 0.9) + `<defs>${hatch('am')}</defs>`;
		for (let i = 0; i < n; i++) {
			let row = [];
			for (let j = 0; j <= i; j++) row.push(r() + (j === i ? 1.2 : 0) + (j === 0 ? 0.5 : 0));
			const sum = row.reduce((a, c) => a + c, 0);
			for (let j = 0; j < n; j++) {
				const x = x0 + j * s,
					y = y0 + i * s;
				if (j > i)
					b += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="url(#h-am)" opacity=".35" stroke="${C.ink3}" stroke-width=".6"/>`;
				else
					b += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${C.ultra}" fill-opacity="${f(0.1 + (0.9 * row[j]) / sum)}" stroke="${C.ink}" stroke-width=".6"/>`;
			}
			b += t(x0 - 12, y0 + i * s + s / 2 + 4, toks[i], { anchor: 'end', size: 11 });
			b += t(x0 + i * s + s / 2, y0 - 12, toks[i], { anchor: 'middle', size: 11 });
		}
		b +=
			t(x0 - 90, y0 + (n * s) / 2, 'Q', { serif: true, size: 26 }) +
			t(x0 + (n * s) / 2 - 6, y0 - 40, 'K', { serif: true, size: 26 });
		b += t(x0, y0 + n * s + 40, 'softmax(QKᵀ / √dₖ), row by row', { serif: true, size: 20 });
		b +=
			line(x0 + n * s + 14, y0 + 30, x0 + n * s + 54, y0 + 8) +
			t(x0 + n * s + 58, y0 + 10, 'causal mask', { size: 10.5 });
		return svg(
			'attention-matrix',
			W,
			H,
			'Causal attention weights between six tokens, upper triangle masked',
			b
		);
	}

	/* ---------------------------------------------------------- 3. computational graph */
	function computationalGraph() {
		const W = 1100,
			H = 300;
		const N = [
			['x', 60, 90, 'in'],
			['W₁', 60, 200, 'in'],
			['matmul', 200, 145],
			['ReLU', 340, 145],
			['W₂', 340, 250, 'in'],
			['matmul', 480, 190],
			['softmax', 640, 190],
			['loss', 800, 190, 'out'],
			['y', 800, 70, 'in']
		];
		const E = [
			[0, 2],
			[1, 2],
			[2, 3],
			[3, 5],
			[4, 5],
			[5, 6],
			[6, 7],
			[8, 7]
		];
		let b = grid('cg', W, H, 24, 0.9);
		const pt = (i) => [N[i][1], N[i][2]];
		E.forEach(([a, c]) => {
			const [x1, y1] = pt(a),
				[x2, y2] = pt(c),
				ang = Math.atan2(y2 - y1, x2 - x1),
				d = 36;
			const sx = x1 + Math.cos(ang) * d,
				sy = y1 + Math.sin(ang) * d,
				ex = x2 - Math.cos(ang) * d,
				ey = y2 - Math.sin(ang) * d;
			b += line(sx, sy, ex, ey, { draw: true, cls: 'draw fw' }) + arrowHead(ex, ey, ang);
		});
		// backward pass
		const back = [
			[7, 6, '∂L/∂p'],
			[6, 5, '∂L/∂z₂'],
			[5, 3, '∂L/∂h'],
			[3, 2, '∂L/∂z₁'],
			[2, 1, '∂L/∂W₁']
		];
		back.forEach(([a, c, lab], i) => {
			const [x1, y1] = pt(a),
				[x2, y2] = pt(c),
				mx = (x1 + x2) / 2,
				my = Math.max(y1, y2) + 62;
			b += `<path class="draw bw" pathLength="1" d="M${x1} ${y1 + 32}Q${mx} ${my} ${x2 + (a === 2 ? 26 : 0)} ${y2 + 32}" fill="none" stroke="${C.ultra}" stroke-width="1.2" stroke-dasharray="4 4"/>`;
			b += t(mx, my - 10 + (i % 2 ? 6 : 0), lab, {
				serif: true,
				size: 17,
				fill: C.ultra,
				anchor: 'middle'
			});
		});
		N.forEach(([s, x, y, k]) => {
			if (k === 'in')
				b +=
					`<rect x="${x - 24}" y="${y - 16}" width="48" height="32" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.1"/>` +
					t(x, y + 6, s, { serif: true, size: 19, anchor: 'middle' });
			else
				b +=
					`<rect x="${x - 40}" y="${y - 20}" width="80" height="40" rx="20" fill="${k === 'out' ? C.ultra : C.paper}" stroke="${k === 'out' ? C.ultra : C.ink}" stroke-width="1.1" class="op"/>` +
					t(x, y + 4, s, { anchor: 'middle', size: 11.5, fill: k === 'out' ? C.paper : C.ink });
		});
		b +=
			t(940, 120, 'forward', { size: 10.5 }) + line(940, 130, 1010, 130) + arrowHead(1010, 130, 0);
		b +=
			t(940, 250, 'backward', { size: 10.5, fill: C.ultra }) +
			line(1010, 260, 940, 260, { c: C.ultra, dash: '4 4' }) +
			arrowHead(940, 260, Math.PI, C.ultra);
		return svg(
			'computational-graph',
			W,
			H,
			'A two-layer network as a computational graph: forward pass in ink, gradients flowing back in ultramarine',
			b
		);
	}

	/* ---------------------------------------------------------- 4. function sketch */
	function functionSketch() {
		const W = 480,
			H = 320,
			ox = 60,
			oy = 250,
			sx = 34,
			sy = 180;
		let b = grid('fs', W, H, 20, 0.9);
		b +=
			line(30, oy, 450, oy) +
			arrowHead(450, oy, 0) +
			line(240, 290, 240, 30) +
			arrowHead(240, 30, -Math.PI / 2);
		let d = '';
		for (let i = 0; i <= 120; i++) {
			const x = -6 + i * 0.1,
				y = 1 / (1 + Math.exp(-x));
			d += (i ? 'L' : 'M') + f(240 + x * sx) + ' ' + f(oy - y * sy);
		}
		b += `<path class="draw" pathLength="1" d="${d}" fill="none" stroke="${C.ink}" stroke-width="1.6"/>`;
		const x0 = 1,
			y0 = 1 / (1 + Math.exp(-x0)),
			m = y0 * (1 - y0);
		const tx = (k) => [240 + (x0 + k) * sx, oy - (y0 + m * k) * sy];
		const [ax, ay] = tx(-3),
			[bx, by] = tx(3);
		b += line(ax, ay, bx, by, { c: C.ultra, w: 1.6, cls: 'draw', draw: true });
		const [px, py] = tx(0);
		b += `<circle cx="${f(px)}" cy="${f(py)}" r="5" fill="${C.ultra}"/>`;
		b += line(px, py, px, oy, { dash: '3 4', c: C.ink3 });
		b += t(50, 70, 'σ(x) = 1 / (1 + e⁻ˣ)', { serif: true, size: 22 });
		b += t(px + 18, py + 34, 'σ′(x) = σ(x)(1 − σ(x))', { serif: true, size: 18, fill: C.ultra });
		b += t(440, oy + 22, 'x', { serif: true, size: 18 });
		return svg(
			'function-sketch',
			W,
			H,
			'The sigmoid function with its tangent line, the derivative drawn in ultramarine',
			b
		);
	}

	/* ---------------------------------------------------------- 5. GPU hierarchy */
	function gpuHierarchy() {
		const W = 960,
			H = 400;
		let b = grid('gh', W, H, 24, 0.9) + `<defs>${hatch('gh')}</defs>`;
		// grid of blocks
		b += t(40, 58, 'GRID', { size: 10.5, ls: 1 });
		for (let i = 0; i < 3; i++)
			for (let j = 0; j < 3; j++) {
				const on = i === 1 && j === 1;
				b += `<rect x="${40 + i * 62}" y="${74 + j * 62}" width="52" height="52" fill="${on ? C.ultra : C.paper}" stroke="${C.ink}" stroke-width="1.1"/>`;
				b += t(66 + i * 62, 104 + j * 62, `(${i},${j})`, {
					anchor: 'middle',
					size: 9,
					fill: on ? C.paper : C.ink3
				});
			}
		// zoom lines
		b +=
			line(154, 136, 300, 70, { c: C.ink3, dash: '3 4' }) +
			line(154, 188, 300, 330, { c: C.ink3, dash: '3 4' });
		b += t(300, 58, 'BLOCK', { size: 10.5, ls: 1 });
		b += `<rect x="300" y="70" width="330" height="260" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.1"/>`;
		for (let w = 0; w < 4; w++) {
			const y = 92 + w * 58;
			b += t(314, y + 12, `warp ${w}`, { size: 9.5 });
			for (let k = 0; k < 32; k++) {
				const on = w === 1,
					hot = w === 1 && k === 9;
				b += `<rect x="${f(314 + k * 9.6)}" y="${y + 20}" width="7" height="16" fill="${hot ? C.ultra : on ? C.peri : 'none'}" stroke="${hot ? C.ultra : C.ink}" stroke-width=".7"/>`;
			}
		}
		b += line(314 + 9 * 9.6 + 3.5, 186, 720, 150, { c: C.ink3, dash: '3 4' });
		b += t(720, 58, 'THREAD', { size: 10.5, ls: 1 });
		b += `<rect x="720" y="70" width="200" height="150" fill="${C.paper}" stroke="${C.ultra}" stroke-width="1.4"/>`;
		b += t(736, 100, 'registers', { size: 10 });
		for (let k = 0; k < 8; k++)
			b += `<rect x="${736 + k * 21}" y="110" width="16" height="16" fill="none" stroke="${C.ink}" stroke-width=".8"/>`;
		b += t(736, 160, 'threadIdx.x = 9', { size: 10.5, fill: C.ultra });
		b += t(736, 182, 'warp lane 9 of 32', { size: 10 });
		b += t(300, 372, 'i = blockIdx.x · blockDim.x + threadIdx.x', { serif: true, size: 22 });
		return svg(
			'gpu-hierarchy',
			W,
			H,
			'CUDA execution hierarchy: a grid of blocks, a block of warps, one thread with its registers',
			b
		);
	}

	/* ---------------------------------------------------------- 6. memory coalescing */
	function coalescing(o = {}) {
		const stride = o.stride || 1,
			W = 960,
			H = 330,
			tY = 64,
			mY = 250,
			n = 32;
		const tw = (W - 80) / 32,
			sw = (W - 80) / 32;
		let b = grid('mc', W, H, 24, 0.9),
			lines = '';
		const touched = new Set();
		for (let k = 0; k < n; k++) {
			const addr = k * stride,
				seg = Math.floor(addr / 32);
			touched.add(seg);
			const x1 = 40 + k * tw + tw / 2,
				x2 = 40 + seg * sw + 3 + ((addr % 32) / 32) * (sw - 6);
			lines += `<path d="M${f(x1)} ${tY + 20}C${f(x1)} ${tY + 110} ${f(x2)} ${mY - 100} ${f(x2)} ${mY - 2}" fill="none" stroke="${C.ultra}" stroke-width="1" opacity=".8"/>`;
		}
		b += lines;
		for (let k = 0; k < n; k++)
			b += `<rect x="${f(40 + k * tw + 2)}" y="${tY}" width="${f(tw - 4)}" height="18" fill="${C.paper}" stroke="${C.ink}" stroke-width=".9"/>`;
		for (let s = 0; s < 32; s++) {
			const on = touched.has(s);
			b += `<rect x="${f(40 + s * sw + 2)}" y="${mY}" width="${f(sw - 4)}" height="24" fill="${on ? C.ultra : 'none'}" stroke="${on ? C.ultra : C.ink3}" stroke-width=".9" ${on ? '' : 'stroke-dasharray="2 3"'}/>`;
		}
		b +=
			t(40, 48, 'warp · 32 threads', { size: 10.5 }) +
			t(40, mY + 48, 'global memory · 128-byte segments', { size: 10.5 });
		b += t(W - 40, mY + 48, `${touched.size} transaction${touched.size > 1 ? 's' : ''}`, {
			size: 10.5,
			anchor: 'end',
			fill: C.ultra
		});
		b += t(W - 40, 48, `addr = threadIdx · ${stride}`, { serif: true, size: 19, anchor: 'end' });
		return svg(
			'memory-coalescing',
			W,
			H,
			`Memory coalescing: 32 threads loading with stride ${stride} touch ${touched.size} memory segments`,
			b,
			`data-tx="${touched.size}"`
		);
	}

	/* ---------------------------------------------------------- 7. bank conflicts */
	function bankConflicts(o = {}) {
		const stride = o.stride || 1,
			W = 960,
			H = 330,
			tY = 64,
			bY = 240,
			n = 32,
			cw = (W - 80) / 32;
		const cnt = new Array(32).fill(0);
		let b = grid('bc', W, H, 24, 0.9),
			lines = '';
		for (let k = 0; k < n; k++) {
			const bank = (k * stride) % 32;
			cnt[bank]++;
			const x1 = 40 + k * cw + cw / 2,
				x2 = 40 + bank * cw + cw / 2;
			lines += `<path d="M${f(x1)} ${tY + 20}C${f(x1)} ${tY + 100} ${f(x2)} ${bY - 90} ${f(x2)} ${bY - 2}" fill="none" stroke="${C.ultra}" stroke-width="1" opacity=".8"/>`;
		}
		const deg = Math.max(...cnt);
		b += lines;
		for (let k = 0; k < n; k++)
			b += `<rect x="${f(40 + k * cw + 2)}" y="${tY}" width="${f(cw - 4)}" height="18" fill="${C.paper}" stroke="${C.ink}" stroke-width=".9"/>`;
		for (let k = 0; k < 32; k++) {
			const c = cnt[k],
				x = 40 + k * cw + 2;
			b += `<rect x="${f(x)}" y="${bY}" width="${f(cw - 4)}" height="40" fill="${c > 1 ? C.ultra : c === 1 ? C.peri : 'none'}" stroke="${c ? C.ultra : C.ink3}" stroke-width=".9" ${c ? '' : 'stroke-dasharray="2 3"'}/>`;
			if (c > 1)
				b += t(x + (cw - 4) / 2, bY + 25, c, { anchor: 'middle', size: 10, fill: C.paper });
		}
		b +=
			t(40, 48, 'warp · 32 threads', { size: 10.5 }) +
			t(40, bY + 62, 'shared memory · 32 banks', { size: 10.5 });
		b += t(W - 40, bY + 62, deg === 1 ? 'conflict-free' : `${deg}-way conflict`, {
			size: 10.5,
			anchor: 'end',
			fill: C.ultra
		});
		b += t(W - 40, 48, `bank = (threadIdx · ${stride}) mod 32`, {
			serif: true,
			size: 19,
			anchor: 'end'
		});
		return svg(
			'bank-conflicts',
			W,
			H,
			`Shared memory bank conflicts at stride ${stride}: ${deg === 1 ? 'no conflict' : deg + '-way conflict'}`,
			b,
			`data-deg="${deg}"`
		);
	}

	/* ---------------------------------------------------------- 8. ring all-reduce */
	function ringState(step, N = 4) {
		// chunk contributors as bitmasks; reduce-scatter then all-gather
		const s = [];
		for (let g = 0; g < N; g++) {
			s.push([]);
			for (let c = 0; c < N; c++) s[g].push(1 << g);
		}
		const moves = [];
		for (let k = 0; k < Math.min(step, 2 * (N - 1)); k++) {
			const m = [];
			for (let g = 0; g < N; g++) {
				const to = (g + 1) % N,
					c = k < N - 1 ? (g - k + N * 4) % N : (g + 1 - (k - (N - 1)) + N * 4) % N;
				m.push([g, to, c, s[g][c]]);
			}
			m.forEach(([g, to, c, val]) => {
				s[to][c] = k < N - 1 ? s[to][c] | val : val;
			});
			if (k === step - 1) moves.push(...m);
		}
		return { s, moves };
	}
	function ringAllReduce(o = {}) {
		const step = o.step || 0,
			N = 4,
			W = 960,
			H = 400;
		const { s, moves } = ringState(step, N);
		const pos = [
			[200, 80],
			[600, 80],
			[600, 260],
			[200, 260]
		];
		const bits = (v) => {
			let c = 0;
			while (v) {
				c += v & 1;
				v >>= 1;
			}
			return c;
		};
		let b = grid('ra', W, H, 24, 0.9);
		// ring arrows
		for (let g = 0; g < N; g++) {
			const [x1, y1] = pos[g],
				[x2, y2] = pos[(g + 1) % N];
			const hot = moves.some((m) => m[0] === g);
			let a, c;
			if (g === 0) {
				a = [x1 + 160, y1 + 30];
				c = [x2 - 20, y2 + 30];
			}
			if (g === 1) {
				a = [x1 + 70, y1 + 64];
				c = [x2 + 70, y2 - 20];
			}
			if (g === 2) {
				a = [x1 - 20, y1 + 30];
				c = [x2 + 160, y2 + 30];
			}
			if (g === 3) {
				a = [x1 + 70, y1 - 20];
				c = [x2 + 70, y2 + 64];
			}
			b +=
				line(a[0], a[1], c[0], c[1], {
					c: hot ? C.ultra : C.ink3,
					w: hot ? 2 : 1.1,
					dash: hot ? '' : '4 4'
				}) + arrowHead(c[0], c[1], Math.atan2(c[1] - a[1], c[0] - a[0]), hot ? C.ultra : C.ink3, 8);
			if (hot) {
				const m = moves.find((m) => m[0] === g);
				b += t(
					(a[0] + c[0]) / 2 + (g % 2 ? 14 : 0),
					(a[1] + c[1]) / 2 + (g % 2 ? 4 : -10),
					`chunk ${m[2]}`,
					{ size: 10, fill: C.ultra, anchor: g % 2 ? 'start' : 'middle' }
				);
			}
		}
		for (let g = 0; g < N; g++) {
			const [x, y] = pos[g];
			b += `<rect x="${x - 20}" y="${y - 20}" width="180" height="84" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.1"/>`;
			b += t(x - 8, y - 2, `GPU ${g}`, { size: 10.5 });
			for (let c = 0; c < N; c++) {
				const k = bits(s[g][c]),
					sending = moves.some((m) => m[0] === g && m[2] === c);
				b += `<rect x="${x - 8 + c * 40}" y="${y + 8}" width="34" height="30" fill="${C.ultra}" fill-opacity="${f(k / N)}" stroke="${sending ? C.ultra : C.ink}" stroke-width="${sending ? 2.2 : 0.9}"/>`;
				b += t(x + 9 + c * 40, y + 28, `${k}/${N}`, {
					anchor: 'middle',
					size: 9,
					fill: k / N > 0.55 ? C.paper : C.ink
				});
			}
		}
		const phase =
			step === 0
				? 'each GPU holds its own gradients'
				: step <= N - 1
					? `reduce-scatter · step ${step} of ${N - 1}`
					: step < 2 * (N - 1)
						? `all-gather · step ${step - (N - 1)} of ${N - 1}`
						: 'done · every GPU holds the full sum';
		b += t(380, 196, phase, { anchor: 'middle', size: 11, fill: C.ultra });
		b += t(380, 384, '2(N − 1) steps, each moving 1/N of the data', {
			serif: true,
			size: 20,
			anchor: 'middle'
		});
		return svg('ring-allreduce', W, H, `Ring all-reduce across four GPUs: ${phase}`, b);
	}

	/* ---------------------------------------------------------- 9. SM anatomy */
	function smAnatomy() {
		const W = 960,
			H = 400;
		let b = grid('sm', W, H, 24, 0.9);
		b += `<rect x="40" y="40" width="880" height="320" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.2"/>`;
		b += t(56, 64, 'STREAMING MULTIPROCESSOR', { size: 10.5, ls: 1 });
		for (let p = 0; p < 4; p++) {
			const x = 56 + p * 214;
			b += `<rect x="${x}" y="80" width="200" height="190" fill="none" stroke="${C.ink}" stroke-width=".9"/>`;
			b +=
				`<rect x="${x + 10}" y="90" width="180" height="22" fill="${p === 1 ? C.ultra : C.peri}" stroke="none"/>` +
				t(x + 18, 105, 'warp scheduler', { size: 9.5, fill: p === 1 ? C.paper : C.ink });
			b +=
				`<rect x="${x + 10}" y="120" width="180" height="30" fill="none" stroke="${C.ink}" stroke-width=".8"/>` +
				t(x + 18, 139, 'register file', { size: 9.5 });
			for (let i = 0; i < 8; i++)
				for (let j = 0; j < 4; j++)
					b += `<rect x="${x + 10 + i * 22.6}" y="${158 + j * 16}" width="18" height="12" fill="none" stroke="${C.ink3}" stroke-width=".7"/>`;
			b += t(x + 10, 238, 'cores', { size: 9 });
			b +=
				`<rect x="${x + 10}" y="244" width="180" height="18" fill="none" stroke="${C.ink}" stroke-width=".8"/>` +
				t(x + 18, 257, 'tensor core', { size: 9.5 });
		}
		b += `<rect x="56" y="284" width="842" height="56" fill="${C.ultra}" fill-opacity=".14" stroke="${C.ultra}" stroke-width="1.2"/>`;
		b += t(72, 316, 'shared memory / L1 · visible to every thread in the block', {
			size: 10.5,
			fill: C.ink
		});
		b += t(900, 388, 'on-chip, but small: spend it on purpose', {
			serif: true,
			size: 19,
			anchor: 'end'
		});
		return svg(
			'sm-anatomy',
			W,
			H,
			'Inside a streaming multiprocessor: four partitions with schedulers, registers and cores over shared memory',
			b
		);
	}

	/* ---------------------------------------------------------- 10. inference: prefill and decode */
	function inference(o = {}) {
		const W = 960,
			H = 380,
			prompt = ['Explain', 'the', 'KV', 'cache'],
			out = ['It', 'stores', 'past', 'keys', 'and', 'values', '.'];
		const step = o.step == null ? out.length : o.step;
		const L = 6,
			x0 = 120,
			cw = 66;
		let b = grid('in', W, H, 24, 0.9);
		// time axis
		b +=
			line(40, 70, 920, 70) +
			arrowHead(920, 70, 0) +
			t(920, 58, 'time', { size: 10, anchor: 'end' });
		b +=
			`<rect x="${x0}" y="80" width="${prompt.length * cw - 6}" height="26" fill="${C.ink}"/>` +
			t(x0 + 10, 97, 'PREFILL · prompt in parallel', { size: 9.5, fill: C.paper });
		for (let i = 0; i < step; i++)
			b += `<rect x="${x0 + (prompt.length + i) * cw}" y="80" width="${cw - 6}" height="26" fill="${C.ultra}"/>`;
		if (step) b += t(x0 + prompt.length * cw + 8, 97, 'DECODE', { size: 9.5, fill: C.paper });
		// KV cache grid
		b += t(40, 136, 'KV cache', { size: 10.5 });
		for (let l = 0; l < L; l++) {
			b += t(104, 160 + l * 26, `L${l + 1}`, { size: 9, anchor: 'end' });
			for (let i = 0; i < prompt.length + out.length; i++) {
				const filled = i < prompt.length + step,
					isPrompt = i < prompt.length,
					newest = i === prompt.length + step - 1 && step > 0;
				b += `<rect x="${x0 + i * cw}" y="${148 + l * 26}" width="${cw - 6}" height="18" fill="${filled ? (isPrompt ? C.peri : C.ultra) : 'none'}" fill-opacity="${filled && !isPrompt && !newest ? 0.55 : 1}" stroke="${filled ? (isPrompt ? C.ink : C.ultra) : C.ink3}" stroke-width=".8" ${filled ? '' : 'stroke-dasharray="2 3"'}/>`;
			}
		}
		// tokens
		[...prompt, ...out].forEach((s, i) => {
			const shown = i < prompt.length + step;
			b += t(x0 + i * cw + (cw - 6) / 2, 328, shown ? s : '·', {
				anchor: 'middle',
				size: 11,
				fill: i < prompt.length ? C.ink : C.ultra
			});
		});
		b += t(940, 370, 'each new token reads every cached key and value, then appends its own', {
			serif: true,
			size: 18,
			anchor: 'end'
		});
		return svg(
			'inference',
			W,
			H,
			'Prefill processes the prompt in parallel; decode adds one token per step and appends to the KV cache',
			b
		);
	}

	/* ---------------------------------------------------------- 11. batching */
	function batching() {
		const W = 760,
			H = 300;
		let b = grid('bt', W, H, 24, 0.9);
		const rows = [
			[0, 5],
			[1, 3],
			[0, 7],
			[3, 4]
		];
		b += t(40, 42, 'continuous batching', { size: 10.5 });
		rows.forEach(([s, len], r) => {
			const y = 62 + r * 44;
			b += t(40, y + 17, `req ${r + 1}`, { size: 10 });
			for (let i = 0; i < 12; i++) {
				const on = i >= s && i < s + len;
				b += `<rect x="${110 + i * 50}" y="${y}" width="42" height="26" fill="${on ? (i === s ? C.ink : C.ultra) : 'none'}" fill-opacity="${on && i !== s ? 0.8 : 1}" stroke="${on ? 'none' : C.ink3}" stroke-dasharray="2 3"/>`;
			}
		});
		b += line(110 + 3 * 50 - 4, 52, 110 + 3 * 50 - 4, 240, { c: C.ultra, dash: '3 3' });
		b += t(110 + 3 * 50, 262, 'a slot frees, a new request joins', { serif: true, size: 18 });
		return svg(
			'batching',
			W,
			H,
			'Continuous batching: requests of different lengths share decode steps',
			b
		);
	}

	/* ---------------------------------------------------------- 12. paper stack */
	function paperStack() {
		const W = 520,
			H = 420;
		let b = '';
		[
			[-5, 40, 52],
			[3, 28, 40]
		].forEach(([rot, dx, dy]) => {
			b += `<g transform="rotate(${rot} 260 210)"><rect x="${80 + dx}" y="${30 + dy}" width="320" height="340" fill="${C.paper}" stroke="${C.ink3}" stroke-width="1"/></g>`;
		});
		b += `<rect x="90" y="40" width="320" height="340" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.1"/>`;
		b += t(250, 82, 'Attention Is All You Need', { anchor: 'middle', serif: true, size: 20 });
		for (let i = 0; i < 12; i++) {
			const y = 110 + i * 18,
				w = i === 11 ? 150 : 270 - (i % 3) * 14;
			if (i === 4) b += `<rect x="110" y="${y - 7}" width="${w}" height="12" fill="${C.peri}"/>`;
			b += line(112, y, 112 + w, y, { c: C.ink3, w: 1.6 });
		}
		b += `<path class="draw" pathLength="1" d="M162 332c-8-24 30-38 70-34 40 4 56 26 30 40-28 14-86 14-100-6" fill="none" stroke="${C.ultra}" stroke-width="1.6" stroke-linecap="round"/>`;
		b += t(210, 330, 'QKᵀ/√dₖ', { serif: true, size: 18, anchor: 'middle' });
		b +=
			line(300, 322, 420, 300, { c: C.ultra }) +
			t(424, 298, 'why √dₖ?', { serif: true, size: 18, fill: C.ultra });
		return svg(
			'paper-stack',
			W,
			H,
			'A research paper with a highlighted line and a circled equation, annotated in the margin',
			b
		);
	}

	/* ---------------------------------------------------------- 13. stable softmax */
	function stableSoftmax() {
		const W = 760,
			H = 300;
		let b = grid('ss', W, H, 20, 0.9);
		// naive
		b += t(40, 40, 'exp(z)', { serif: true, size: 22 });
		const z = [1000, 1001, 1002];
		z.forEach((v, i) => {
			b +=
				`<rect x="${60 + i * 70}" y="80" width="40" height="170" fill="url(#h-ss)" stroke="${C.ink}" stroke-width="1"/>` +
				t(80 + i * 70, 270, v, { anchor: 'middle', size: 10 }) +
				t(80 + i * 70, 70, 'inf', { anchor: 'middle', size: 10, fill: C.clay });
		});
		b = `<defs>${hatch('ss')}</defs>` + b;
		b += t(60, 296, 'overflow → nan', { size: 10.5, fill: C.clay });
		b +=
			line(300, 160, 400, 160) +
			arrowHead(400, 160, 0) +
			t(350, 148, 'z − max z', { serif: true, size: 17, anchor: 'middle' });
		// stable
		b += t(440, 40, 'softmax(z − max z)', { serif: true, size: 22 });
		const p = [0.09, 0.245, 0.665];
		p.forEach((v, i) => {
			const h = v * 170;
			b +=
				`<rect x="${460 + i * 70}" y="${250 - h}" width="40" height="${f(h)}" fill="${C.ultra}"/>` +
				t(480 + i * 70, 270, v.toFixed(3), { anchor: 'middle', size: 10 });
		});
		b += line(450, 250, 690, 250);
		b += t(460, 296, 'same probabilities, no overflow', { size: 10.5, fill: C.ultra });
		return svg(
			'stable-softmax',
			W,
			H,
			'Naive softmax overflows on large logits; subtracting the max keeps it finite',
			b
		);
	}

	/* ---------------------------------------------------------- 14. loss landscape */
	function lossLandscape() {
		const W = 760,
			H = 460;
		const fz = (x, y) =>
			0.9 * Math.exp(-((x + 1.2) ** 2 + (y - 0.6) ** 2) / 0.35) +
			1.3 * Math.exp(-((x - 0.2) ** 2 + (y + 1) ** 2) / 0.25) +
			(0.35 * (x * x + y * y)) / 2 -
			0.9 * Math.exp(-((x - 1) ** 2 + (y - 0.8) ** 2) / 0.6);
		const P = (x, y) => {
			const z = fz(x, y);
			return [380 + (x - y) * 130, 260 + (x + y) * 52 - z * 110];
		};
		let b = '';
		const n = 26,
			R = 2;
		for (let i = 0; i <= n; i++) {
			let d1 = '',
				d2 = '';
			for (let j = 0; j <= n * 2; j++) {
				const a = -R + (2 * R * i) / n,
					c = -R + (2 * R * j) / (n * 2);
				const [x1, y1] = P(a, c),
					[x2, y2] = P(c, a);
				d1 += (j ? 'L' : 'M') + f(x1) + ' ' + f(y1);
				d2 += (j ? 'L' : 'M') + f(x2) + ' ' + f(y2);
			}
			b += `<path d="${d1}" fill="none" stroke="${C.ink}" stroke-width=".7" opacity=".75"/><path d="${d2}" fill="none" stroke="${C.ink}" stroke-width=".7" opacity=".75"/>`;
		}
		// descent path
		let x = -1.7,
			y = -0.2,
			path = '',
			dots = '';
		for (let k = 0; k < 40; k++) {
			const h = 1e-3,
				gx = (fz(x + h, y) - fz(x - h, y)) / (2 * h),
				gy = (fz(x, y + h) - fz(x, y - h)) / (2 * h);
			const [px, py] = P(x, y);
			path += (k ? 'L' : 'M') + f(px) + ' ' + f(py);
			if (k % 4 === 0) dots += `<circle cx="${f(px)}" cy="${f(py)}" r="3.2" fill="${C.ultra}"/>`;
			x -= 0.12 * gx;
			y -= 0.12 * gy;
		}
		b +=
			`<path class="draw" pathLength="1" d="${path}" fill="none" stroke="${C.ultra}" stroke-width="2"/>` +
			dots;
		const [mx, my] = P(x, y);
		b += `<circle cx="${f(mx)}" cy="${f(my)}" r="7" fill="none" stroke="${C.ultra}" stroke-width="1.6"/>`;
		b += t(f(mx) + 16, f(my) + 34, 'θ ← θ − η ∇L(θ)', { serif: true, size: 22 });
		return svg(
			'loss-landscape',
			W,
			H,
			'A wireframe loss surface with a gradient-descent path settling into a minimum',
			b
		);
	}

	/* ---------------------------------------------------------- 15. dot-matrix wordmark */
	const GLYPHS = {
		T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
		r: ['....', '....', '#.##', '##..', '#...', '#...', '#...'],
		e: ['....', '....', '.##.', '#..#', '####', '#...', '.###'],
		n: ['....', '....', '###.', '#..#', '#..#', '#..#', '#..#'],
		o: ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
		c: ['....', '....', '.###', '#...', '#...', '#...', '.###'],
		h: ['#...', '#...', '###.', '#..#', '#..#', '#..#', '#..#']
	};
	function dotMark(o = {}) {
		const P = 10,
			R = o.r || 3.9,
			word = 'TrenTorch',
			rnd = rng(7),
			lit = new Set();
		let col = 0,
			b = '';
		for (const ch of word) {
			const g = GLYPHS[ch];
			g.forEach((row, y) =>
				[...row].forEach((c, x) => {
					if (c === '#') {
						lit.add(`${col + x},${y}`);
						b += `<circle class="d" cx="${(col + x) * P + 5}" cy="${y * P + 5}" r="${R}" style="--d:${rnd().toFixed(3)}"/>`;
					}
				})
			);
			col += g[0].length + 1;
		}
		const end = `<rect class="d end" x="${col * P + 5 - R}" y="${6 * P + 5 - R}" width="${R * 2}" height="${R * 2}" fill="${C.ultra}" style="--d:1"/>`;
		let off = '';
		if (o.grid)
			for (let x = 0; x <= col; x++)
				for (let y = 0; y < 7; y++)
					if (!lit.has(`${x},${y}`) && !(x === col && y === 6))
						off += `<circle cx="${x * P + 5}" cy="${y * P + 5}" r="1.3"/>`;
		const W = (col + 1) * P;
		return `<svg xmlns="http://www.w3.org/2000/svg" class="dotmark" viewBox="0 0 ${W} 70" role="img" aria-label="TrenTorch"><title>TrenTorch</title>${off ? `<g class="off" fill="currentColor" opacity=".16">${off}</g>` : ''}<g class="on" fill="currentColor">${b}</g>${end}</svg>`;
	}

	/* ---------------------------------------------------------- 16. unit-norm features (Uber case) */
	function unitNorm() {
		const W = 760,
			H = 300,
			ox = 150,
			oy = 260,
			s = 46;
		let b = grid('un', W, H, 23, 0.9);
		b +=
			line(40, oy, 380, oy) +
			arrowHead(380, oy, 0) +
			line(ox, 290, ox, 20) +
			arrowHead(ox, 20, -Math.PI / 2);
		b += `<path class="draw" pathLength="1" d="M${ox + s} ${oy}A${s} ${s} 0 0 0 ${ox} ${oy - s}" fill="none" stroke="${C.ultra}" stroke-width="1.3" stroke-dasharray="3 4"/>`;
		b += t(ox + s + 6, oy - 8, '‖x‖ = 1', { size: 10, fill: C.ultra });
		b +=
			line(ox, oy, ox + 3 * s, oy - 4 * s, { w: 1.4 }) +
			arrowHead(ox + 3 * s, oy - 4 * s, Math.atan2(-4, 3), C.ink, 8);
		b +=
			line(ox, oy, ox + 0.6 * s, oy - 0.8 * s, { c: C.ultra, w: 3, cls: 'draw', draw: true }) +
			`<circle cx="${f(ox + 0.6 * s)}" cy="${f(oy - 0.8 * s)}" r="5" fill="${C.ultra}"/>`;
		b +=
			line(ox + 3 * s, oy - 4 * s, ox + 3 * s, oy, { dash: '3 4', c: C.ink3 }) +
			t(ox + 3 * s + 10, oy - 2 * s, '4', { serif: true, size: 17 }) +
			t(ox + 1.5 * s, oy + 22, '3', { serif: true, size: 17, anchor: 'middle' });
		b += t(ox + 3 * s + 12, oy - 4 * s - 4, 'x = (3, 4)', { serif: true, size: 21 });
		b += `<circle cx="${ox}" cy="${oy}" r="3" fill="${C.ink}"/>`;
		b += t(440, 96, 'x / ‖x‖₂', { serif: true, size: 30 });
		b += `<path class="draw" pathLength="1" d="M438 108c40 6 80 4 112-4" fill="none" stroke="${C.ultra}" stroke-width="2" stroke-linecap="round"/>`;
		b += t(440, 150, '‖x‖₂ = √(3² + 4²) = 5', { size: 12 });
		b += t(440, 176, '→ (0.6, 0.8)', { size: 12, fill: C.ultra });
		b +=
			t(440, 230, 'zero vector stays zero:', { size: 10.5 }) +
			t(440, 250, 'no division by 0', { size: 10.5, fill: C.clay });
		return svg(
			'unit-norm',
			W,
			H,
			'A vector (3, 4) scaled down onto the unit circle, becoming (0.6, 0.8)',
			b
		);
	}

	/* ---------------------------------------------------------- 17. entropy of clicks (Google case) */
	function entropyClicks() {
		const W = 760,
			H = 300;
		let b = grid('en', W, H, 23, 0.9);
		const groups = [
			[[0.9, 0.1], 0.469, 40],
			[[0.5, 0.5], 1.0, 200]
		];
		groups.forEach(([p, h, x]) => {
			p.forEach((v, i) => {
				const hh = v * 170;
				b +=
					`<rect x="${x + i * 54}" y="${f(240 - hh)}" width="40" height="${f(hh)}" fill="${C.ultra}" fill-opacity="${i ? 0.45 : 1}"/>` +
					t(x + 20 + i * 54, 258, v.toFixed(1), { size: 10, anchor: 'middle' });
			});
			b += line(x - 6, 240, x + 100, 240);
			b += t(x, 286, `H = ${h === 1 ? '1.000' : h.toFixed(3)} bits`, { size: 11, fill: C.ultra });
		});
		b += t(40, 40, 'H(p) = −Σ p log₂ p', { serif: true, size: 24 });
		// binary entropy curve
		const cx = 420,
			cw = 300,
			cy = 240,
			ch = 170;
		b += line(cx, cy, cx + cw + 10, cy) + line(cx, cy, cx, cy - ch - 16);
		let d = '';
		for (let i = 1; i < 100; i++) {
			const q = i / 100,
				hq = -(q * Math.log2(q) + (1 - q) * Math.log2(1 - q));
			d += (i > 1 ? 'L' : 'M') + f(cx + q * cw) + ' ' + f(cy - hq * ch);
		}
		b += `<path class="draw" pathLength="1" d="${d}" fill="none" stroke="${C.ink}" stroke-width="1.5"/>`;
		[
			[0.9, 0.469],
			[0.5, 1]
		].forEach(([q, hq]) => {
			b +=
				`<circle cx="${f(cx + q * cw)}" cy="${f(cy - hq * ch)}" r="5" fill="${C.ultra}"/>` +
				line(cx + q * cw, cy - hq * ch, cx + q * cw, cy, { dash: '3 4', c: C.ink3 });
		});
		b +=
			t(cx + cw, cy + 18, 'p(click)', { size: 10, anchor: 'end' }) +
			t(cx + 8, cy - ch - 4, '1 bit', { size: 10 });
		b += t(cx + 0.5 * cw, cy - ch - 22, 'most uncertain', {
			serif: true,
			size: 17,
			anchor: 'middle',
			fill: C.ultra
		});
		return svg(
			'entropy-clicks',
			W,
			H,
			'Entropy of click distributions: 0.469 bits for a 90/10 split, 1 bit for 50/50',
			b
		);
	}

	/* ---------------------------------------------------------- 18. tiled matrix multiply (shared memory) */
	function tiledMatmul(o = {}) {
		const k = o.k == null ? 1 : o.k,
			W = 960,
			H = 420,
			T = 38,
			N = 4,
			R0 = 1,
			C0 = 2;
		let b = grid('tm', W, H, 24, 0.9);
		const mat = (x0, y0, name, hot) => {
			let m = '';
			for (let i = 0; i < N; i++)
				for (let j = 0; j < N; j++) {
					const h = hot(i, j);
					m += `<rect x="${x0 + j * T}" y="${y0 + i * T}" width="${T}" height="${T}" fill="${h === 2 ? C.ultra : h === 1 ? C.peri : C.paper}" stroke="${h === 2 ? C.ultra : C.ink}" stroke-width="${h === 2 ? 1.6 : 0.8}"/>`;
				}
			return m + t(x0 + (N * T) / 2, y0 - 12, name, { serif: true, size: 22, anchor: 'middle' });
		};
		const ax = 40,
			ay = 220,
			bx = 250,
			by = 36,
			cx = 250,
			cy = 220;
		b += mat(bx, by, 'B', (i, j) => (j === C0 ? (i === k ? 2 : 1) : 0));
		b += mat(ax, ay, 'A', (i, j) => (i === R0 ? (j === k ? 2 : 1) : 0));
		b += mat(cx, cy, 'C', (i, j) => (i === R0 && j === C0 ? 2 : 0));
		b += t(cx + C0 * T + T / 2, cy + R0 * T + T / 2 + 4, 'Σ', {
			anchor: 'middle',
			serif: true,
			size: 18,
			fill: C.paper
		});
		// shared memory staging
		const sx = 520;
		b += `<rect x="${sx}" y="60" width="400" height="236" fill="${C.paper}" stroke="${C.ultra}" stroke-width="1.3"/>`;
		b += t(sx + 16, 84, 'SHARED MEMORY · one block', { size: 10.5, ls: 1 });
		const tile = (x, y, lab) => {
			let r = '';
			for (let i = 0; i < 4; i++)
				for (let j = 0; j < 4; j++)
					r += `<rect x="${x + j * 22}" y="${y + i * 22}" width="18" height="18" fill="${C.ultra}" fill-opacity=".85"/>`;
			return r + t(x + 42, y + 108, lab, { size: 11, anchor: 'middle' });
		};
		b += tile(sx + 40, 110, 'As[ty][tx]') + tile(sx + 170, 110, 'Bs[ty][tx]');
		b += t(sx + 149, 166, '×', { serif: true, size: 30, anchor: 'middle' });
		b += line(sx + 268, 154, sx + 330, 154) + arrowHead(sx + 330, 154, 0);
		b += `<rect x="${sx + 336}" y="140" width="28" height="28" fill="${C.ultra}"/>`;
		b += t(sx + 350, 190, 'acc', { size: 10.5, anchor: 'middle' });
		b += t(sx + 16, 270, `tile ${k + 1} of ${N}  ·  load → __syncthreads() → multiply`, {
			size: 10.5,
			fill: C.ultra
		});
		// load arrows from the hot tiles
		const aT = [ax + k * T + T / 2, ay + R0 * T],
			bT = [bx + C0 * T + T, by + k * T + T / 2];
		b +=
			`<path d="M${aT[0]} ${aT[1]}C${aT[0]} 204 ${sx - 80} 204 ${sx + 36} 160" fill="none" stroke="${C.ultra}" stroke-width="1.2" stroke-dasharray="4 4"/>` +
			arrowHead(sx + 36, 160, -0.3, C.ultra);
		b +=
			`<path d="M${bT[0]} ${bT[1]}C${sx - 60} ${bT[1]} ${sx + 150} 70 ${sx + 210} 106" fill="none" stroke="${C.ultra}" stroke-width="1.2" stroke-dasharray="4 4"/>` +
			arrowHead(sx + 210, 106, Math.PI * 0.2, C.ultra);
		b += t(W - 40, 392, 'each value leaves global memory once per tile, not once per output', {
			serif: true,
			size: 19,
			anchor: 'end'
		});
		return svg(
			'tiled-matmul',
			W,
			H,
			`Tiled matrix multiply: tile ${k} of A's row and B's column staged in shared memory to build one tile of C`,
			b
		);
	}

	/* ---------------------------------------------------------- motivational plates (page closers) */
	const stars = (pts, op = 0.45) =>
		pts
			.map(
				([x, y, r]) =>
					`<circle cx="${x}" cy="${y}" r="${r || 1.4}" fill="${C.ink}" opacity="${op}"/>`
			)
			.join('');
	const joints = (pts, r = 3.4, fill = C.ink) =>
		pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');
	const poly = (pts, o = {}) =>
		`<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${o.c || C.ink}" stroke-width="${o.w || 2.2}" stroke-linecap="round" stroke-linejoin="round" ${o.op ? `opacity="${o.op}"` : ''} ${o.cls ? `class="${o.cls}"` : ''}/>`;

	// DSA sheet closer: a figure leaping up a staircase toward a flag marked GM
	function summit() {
		const W = 1400,
			H = 432;
		let b = stars([
			[180, 67, 1.6],
			[388, 35],
			[581, 19, 1.6],
			[501, 132, 1.2],
			[885, 27],
			[982, 83, 1.2],
			[276, 212, 1.2],
			[1079, 8],
			[34, 164, 1.2],
			[1384, 373]
		]);
		const st = [
			[82, 405],
			[82, 360],
			[259, 360],
			[259, 315],
			[436, 315],
			[436, 270],
			[613, 270],
			[613, 225],
			[790, 225],
			[790, 180],
			[967, 180],
			[967, 135],
			[1143, 135],
			[1143, 90],
			[1272, 90]
		];
		b += poly(st, { w: 1.6, op: 0.75 }) + joints(st, 4, C.ink);
		b += line(1272, 90, 1320, 90, { w: 1.6, op: 0.55 }) + joints([[1320, 90]], 4);
		// the leap
		b +=
			`<g class="leaper">` +
			`<circle cx="714" cy="80" r="15" fill="none" stroke="${C.ink}" stroke-width="2.4"/>`;
		b += [
			[
				[711, 115],
				[751, 99],
				[790, 67]
			],
			[
				[711, 115],
				[684, 131],
				[664, 151]
			],
			[
				[711, 115],
				[703, 173]
			],
			[
				[703, 173],
				[745, 163],
				[790, 180]
			],
			[
				[703, 173],
				[684, 199],
				[661, 225]
			]
		]
			.map((p) => poly(p, { w: 2.4 }))
			.join('');
		b +=
			joints(
				[
					[714, 80],
					[711, 115],
					[751, 99],
					[790, 67],
					[684, 131],
					[664, 151],
					[703, 173],
					[745, 163],
					[790, 180],
					[684, 199],
					[661, 225]
				],
				3.2
			) + `</g>`;
		b += `<path class="reach" d="M796 66C930 24 1120 22 1252 41" fill="none" stroke="${C.ultra}" stroke-width="2" stroke-dasharray="4 6" stroke-linecap="round"/>`;
		b +=
			line(1272, 16, 1272, 90, { w: 2.4 }) +
			`<polygon points="1272,16 1312,36 1272,56" fill="${C.ultra}"/>` +
			joints([[1272, 16]], 3.6);
		b += `<text x="1330" y="47" font-family="'Instrument Sans', sans-serif" font-weight="700" font-size="26" letter-spacing="1" fill="${C.ink}">GM</text>`;
		return svg(
			'summit',
			W,
			H,
			'A figure drawn as joined points leaps up a staircase toward a flag marked GM',
			b
		);
	}

	// CUDA closer: a constellation climber heading for a lit star while the crowd below says no
	function climb() {
		const W = 960,
			H = 440;
		let b = stars(
			[
				[40, 40],
				[120, 96, 1.2],
				[210, 30, 1.6],
				[330, 70, 1.1],
				[610, 36],
				[720, 90, 1.2],
				[880, 54, 1.6],
				[930, 150, 1.1],
				[60, 210, 1.1],
				[820, 210, 1.2]
			],
			0.5
		);
		const ridge = [
			[30, 330],
			[170, 288],
			[250, 318],
			[380, 210],
			[450, 245],
			[560, 120],
			[610, 150],
			[690, 62],
			[800, 190],
			[870, 160],
			[940, 260]
		];
		b += poly(ridge, { w: 1.3, op: 0.7 }) + joints(ridge, 3, C.ink);
		b +=
			poly(
				[
					[170, 288],
					[380, 210],
					[560, 120]
				],
				{ w: 0.8, op: 0.25 }
			) +
			poly(
				[
					[250, 318],
					[450, 245],
					[610, 150]
				],
				{ w: 0.8, op: 0.25 }
			);
		// the lit star at the top
		b += `<circle cx="690" cy="40" r="22" fill="${C.peri}" opacity=".9" class="glow"/><circle cx="690" cy="40" r="7" fill="${C.ultra}"/>`;
		b += `<path d="M690 22v-10M690 58v10M672 40h-10M708 40h10" stroke="${C.ultra}" stroke-width="1.4" stroke-linecap="round"/>`;
		// the climber, mid-step on the ridge between 450,245 and 560,120
		b += `<g class="climber"><circle cx="508" cy="138" r="9" fill="none" stroke="${C.ink}" stroke-width="2"/>`;
		b += [
			[
				[505, 150],
				[500, 186]
			],
			[
				[505, 160],
				[530, 146],
				[548, 128]
			],
			[
				[505, 160],
				[488, 176]
			],
			[
				[500, 186],
				[520, 196],
				[522, 214]
			],
			[
				[500, 186],
				[486, 206],
				[470, 226]
			]
		]
			.map((p) => poly(p, { w: 2 }))
			.join('');
		b +=
			joints(
				[
					[505, 150],
					[500, 186],
					[530, 146],
					[548, 128],
					[488, 176],
					[520, 196],
					[522, 214],
					[486, 206],
					[470, 226]
				],
				2.6
			) + `</g>`;
		b += `<path d="M552 124C590 92 630 66 666 50" fill="none" stroke="${C.ultra}" stroke-width="1.6" stroke-dasharray="3 6" stroke-linecap="round"/>`;
		// the crowd and what it says
		const crowd = [
			[80, 'you can’t'],
			[205, 'it’s out of fashion'],
			[335, 'give up'],
			[470, 'it won’t work']
		];
		crowd.forEach(([x, say], i) => {
			const y = 424;
			b += `<g opacity=".6"><circle cx="${x}" cy="${y - 40}" r="7" fill="none" stroke="${C.ink}" stroke-width="1.4"/>`;
			b +=
				poly(
					[
						[x, y - 32],
						[x, y - 8]
					],
					{ w: 1.4 }
				) +
				poly(
					[
						[x - 11, y - 20],
						[x, y - 26],
						[x + 11, y - 20]
					],
					{ w: 1.4 }
				) +
				poly(
					[
						[x - 8, y + 8],
						[x, y - 8],
						[x + 8, y + 8]
					],
					{ w: 1.4 }
				) +
				`</g>`;
			b += t(x, y - 62, say, { serif: true, size: 17, anchor: 'middle', fill: C.ink3 });
		});
		return svg(
			'climb',
			W,
			H,
			'A climber drawn as joined stars heads up a constellation ridge toward a lit star while small figures below say you can’t, give up, it won’t work',
			b
		);
	}

	// Reinforcement learning: a policy learns to guide a lander onto a small target pad.
	function rlLanding() {
		const W = 960,
			H = 420;
		let b = grid('rl', W, H, 24, 0.75);
		b += t(42, 42, 'REINFORCEMENT LEARNING · TRAINING EPISODE 184', { size: 10, ls: '.08em' });
		b += `<rect x="42" y="66" width="265" height="286" fill="${C.paper}" stroke="${C.ink3}" stroke-width=".8"/>`;
		b += t(60, 91, 'REWARD / EPISODE', { size: 9, ls: '.08em' });
		b += line(66, 306, 286, 306, { w: 0.8, op: 0.5 }) + line(66, 116, 66, 306, { w: 0.8, op: 0.5 });
		const rewards = [
			[68, 278],
			[92, 264],
			[116, 278],
			[140, 225],
			[164, 242],
			[188, 189],
			[212, 203],
			[236, 153],
			[260, 128],
			[284, 112]
		];
		b += poly(rewards, { c: C.ultra, w: 2 }) + joints(rewards, 2.4, C.ultra);
		b += t(67, 328, '−1.0', { size: 8 }) + t(270, 328, '+1.0', { size: 8, anchor: 'end' });
		b +=
			t(356, 88, 'observe', { size: 9, ls: '.08em' }) +
			t(516, 88, 'choose thrust', { size: 9, ls: '.08em' }) +
			t(710, 88, 'land inside target', { size: 9, ls: '.08em' });
		b += `<path d="M360 114C440 62 518 110 558 162S646 238 728 286" fill="none" stroke="${C.ultra}" stroke-width="1.6" stroke-dasharray="4 7" stroke-linecap="round"/>`;
		b += `<path d="M342 331h548" stroke="${C.ink}" stroke-width="1.4"/><path d="M378 331l-16 20m36-20 16 20m388-20-16 20m36-20 16 20" stroke="${C.ink}" stroke-width="1.1"/>`;
		b += `<ellipse cx="728" cy="327" rx="54" ry="10" fill="${C.peri}"/><path d="M682 324h92M697 318v12m62-12v12" stroke="${C.ultra}" stroke-width="1.5"/>`;
		b += `<circle cx="728" cy="306" r="5" fill="${C.ultra}"/><circle cx="728" cy="306" r="14" fill="none" stroke="${C.ultra}" stroke-width=".9" stroke-dasharray="2 4"/>`;
		/* the descent as five stops: earlier positions ghosted, the touchdown drawn solid */
		const lander = (x, y, op) =>
			`<g transform="translate(${x} ${y})" opacity="${op}"><path d="M0-25L13-7 10 14H-10L-13-7z" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.4"/><path d="M-8-8h16M-7 14l-10 13m24-13 10 13M-17 27h-7m38 0h7" fill="none" stroke="${C.ink}" stroke-width="1.3" stroke-linecap="round"/><circle cx="0" cy="-7" r="5" fill="${C.peri}" stroke="${C.ultra}" stroke-width="1"/><path d="M-6 17l-4 11m10-11 4 11" stroke="${C.ultra}" stroke-width="2" stroke-linecap="round"/></g>`;
		const stops = [
			[360, 114, -32, -2],
			[440, 110, 30, 12],
			[558, 162, 31, -2],
			[646, 238, 31, -2],
			[728, 294, -33, -2]
		];
		for (const [i, [x, y]] of stops.entries()) b += lander(x, y, i === stops.length - 1 ? 1 : 0.34);
		for (const [i, [x, y, dx, dy]] of stops.entries())
			b +=
				`<circle cx="${x + dx}" cy="${y + dy}" r="8.5" fill="${i === stops.length - 1 ? C.ultra : C.paper}" stroke="${C.ultra}" stroke-width="1"/>` +
				t(x + dx, y + dy + 3.2, String(i + 1), {
					size: 9,
					anchor: 'middle',
					fill: i === stops.length - 1 ? C.paper : C.ultra
				});
		b += t(616, 400, '1 observe  ·  2 first burn  ·  3 steer  ·  4 brake  ·  5 touch down', {
			size: 9,
			anchor: 'middle',
			fill: C.ink2
		});
		b += t(724, 374, 'TOUCHDOWN · LOW VELOCITY · TARGET ERROR 0.08 m', {
			size: 9,
			anchor: 'middle',
			fill: C.ultra,
			ls: '.05em'
		});
		return svg(
			'rl-landing',
			W,
			H,
			'A reinforcement learning policy improves its reward; a lander is drawn at five numbered stops of its descent, earlier stops ghosted, ending touched down on a marked target pad',
			b
		);
	}

	// Production reliability: requests pass through services while latency and the SLO are watched.
	function serviceReliability() {
		const W = 960,
			H = 390;
		let b = grid('rel', W, H, 24, 0.7);
		b += t(38, 38, 'PRODUCTION RELIABILITY · LIVE SERVICE WINDOW', { size: 10, ls: '.08em' });
		const nodes = [
			{ x: 64, title: 'REQUESTS', sub: 'rate · queue' },
			{ x: 272, title: 'FEATURES', sub: 'freshness' },
			{ x: 480, title: 'INFERENCE', sub: 'p95 latency' },
			{ x: 688, title: 'GUARDRAIL', sub: 'retry · circuit' }
		];
		b += `<path d="M132 128H826" fill="none" stroke="${C.ink3}" stroke-width="1.1" stroke-dasharray="3 5"/>`;
		for (const [i, node] of nodes.entries()) {
			const active = i === 3;
			b += `<rect x="${node.x}" y="82" width="138" height="92" fill="${active ? C.peri : C.paper}" stroke="${active ? C.ultra : C.ink}" stroke-width="${active ? 1.4 : 1}"/>`;
			b += `<circle cx="${node.x + 20}" cy="104" r="4" fill="${active ? C.ultra : C.ink3}"/>`;
			b += t(node.x + 32, 108, node.title, {
				size: 9,
				ls: '.06em',
				fill: active ? C.ultra : C.ink
			});
			b += t(node.x + 16, 147, node.sub, { size: 9, fill: C.ink2 });
			if (i < nodes.length - 1)
				b += `<path d="M${node.x + 144} 128h59m-7-5 7 5-7 5" fill="none" stroke="${C.ink}" stroke-width="1.1"/>`;
		}
		/* one request shown at each stage of its trip: numbered, the last (current) stop filled */
		for (const [i, node] of nodes.entries()) {
			const last = i === nodes.length - 1;
			b += `<circle cx="${node.x + 69}" cy="125" r="9" fill="${last ? C.ultra : C.paper}" stroke="${C.ultra}" stroke-width="1.2"/>`;
			b += t(node.x + 69, 128.2, String(i + 1), {
				size: 9,
				anchor: 'middle',
				fill: last ? C.paper : C.ultra
			});
		}
		b += t(
			64,
			198,
			'1 request arrives  ·  2 features read  ·  3 model answers  ·  4 guardrail bounds retries',
			{
				size: 9,
				fill: C.ink2
			}
		);
		b += `<rect x="64" y="218" width="518" height="132" fill="${C.paper}" stroke="${C.ink3}" stroke-width=".8"/>`;
		b += t(82, 241, 'LATENCY · LAST 60 MIN', { size: 9, ls: '.06em' });
		b +=
			line(90, 324, 558, 324, { w: 0.8, op: 0.45 }) + line(90, 257, 90, 324, { w: 0.8, op: 0.45 });
		b += `<path d="M90 279h468" fill="none" stroke="${C.ultra}" stroke-width="1" stroke-dasharray="4 5"/>`;
		b += t(552, 272, 'SLO', { size: 8, anchor: 'end', fill: C.ultra });
		const latency = [
			[92, 305],
			[126, 296],
			[160, 301],
			[194, 280],
			[228, 291],
			[262, 286],
			[296, 297],
			[330, 270],
			[364, 287],
			[398, 294],
			[432, 277],
			[466, 287],
			[500, 283],
			[554, 290]
		];
		b += poly(latency, { c: C.ink, w: 1.5 });
		b += `<rect x="632" y="218" width="258" height="132" fill="${C.paper}" stroke="${C.ink3}" stroke-width=".8"/>`;
		b += t(652, 243, 'ERROR BUDGET', { size: 9, ls: '.06em' });
		b += `<path d="M652 266h216" stroke="${C.stone}" stroke-width="8"/><path d="M652 266h176" stroke="${C.ultra}" stroke-width="8"/>`;
		b +=
			t(652, 303, '99.95%', { serif: true, size: 27, fill: C.ink }) +
			t(868, 303, 'SLO', { size: 9, anchor: 'end', fill: C.ink3 });
		b += t(652, 329, 'Retries bounded · circuit breaker ready', { size: 8.5, fill: C.ink2 });
		return svg(
			'service-reliability',
			W,
			H,
			'A reliable serving path of four numbered stages, from request to guardrail, with bounded retries, a circuit breaker, p95 latency and an error budget against its service objective',
			b
		);
	}

	// Paper-reader closer: an astronaut traced as a constellation reaching for a small network
	function voyager() {
		const W = 1200,
			H = 260;
		let b = `<ellipse cx="1120" cy="18" rx="230" ry="95" transform="rotate(-8 1120 18)" fill="none" stroke="${C.ink}" stroke-width="1" opacity=".12"/>`;
		b += stars(
			[
				[42, 34],
				[96, 78, 1],
				[150, 30, 1.6],
				[70, 140, 1.2],
				[190, 100, 1],
				[260, 50],
				[330, 200, 1.1],
				[520, 30, 1.3],
				[610, 210, 1],
				[760, 40, 1.2],
				[1000, 210, 1.1],
				[1150, 150],
				[880, 120, 1]
			],
			0.5
		);
		// astronaut: helmet, visor, torso, pack, arm reaching right, legs trailing
		const A = [
			[400, 96],
			[432, 118],
			[430, 160],
			[404, 182],
			[372, 166],
			[366, 124]
		];
		b += poly([...A, A[0]], { w: 1.3 }) + joints(A, 3);
		b += `<path d="M384 116q20-8 36 4" fill="none" stroke="${C.ultra}" stroke-width="2" stroke-linecap="round"/>`;
		const body = [
				[404, 182],
				[396, 226],
				[358, 246],
				[330, 238]
			],
			leg2 = [
				[396, 226],
				[420, 250],
				[450, 254]
			],
			arm = [
				[430, 160],
				[492, 140],
				[556, 120]
			],
			arm2 = [
				[372, 166],
				[336, 186],
				[318, 214]
			];
		b +=
			[body, leg2, arm, arm2].map((p) => poly(p, { w: 1.3 })).join('') +
			joints([...body, ...leg2, ...arm, ...arm2], 3);
		// the network she reaches for
		const N = [
			[620, 86],
			[660, 132],
			[700, 70],
			[742, 118],
			[790, 84],
			[830, 140],
			[744, 176]
		];
		const E = [
			[0, 1],
			[0, 2],
			[1, 2],
			[1, 3],
			[2, 3],
			[2, 4],
			[3, 4],
			[3, 5],
			[4, 5],
			[3, 6],
			[5, 6]
		];
		b += E.map(([i, j], k) =>
			line(N[i][0], N[i][1], N[j][0], N[j][1], {
				c: k % 3 ? C.ink : C.ultra,
				w: k % 3 ? 0.9 : 1.5,
				op: k % 3 ? 0.45 : 1
			})
		).join('');
		b += N.map(
			([x, y], i) =>
				`<circle cx="${x}" cy="${y}" r="${i === 3 ? 6 : 4}" fill="${i === 3 ? C.ultra : C.paper}" stroke="${i === 3 ? C.ultra : C.ink}" stroke-width="1.3"/>`
		).join('');
		b += `<path d="M562 118C584 110 600 100 614 90" fill="none" stroke="${C.ultra}" stroke-width="1.5" stroke-dasharray="3 5" stroke-linecap="round"/>`;
		return svg(
			'voyager',
			W,
			H,
			'An astronaut traced as a constellation reaches toward a small network of connected stars',
			b
		);
	}

	/* ---------------------------------------------------------- problemset module plates (320 × 200) */
	const pts = (a) => a.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');
	const shape = (a, o = {}) =>
		`<polygon points="${pts(a)}" fill="${o.fill || C.paper}" stroke="${o.c || C.ink}" stroke-width="${o.w || 1.3}" stroke-linejoin="round" ${o.op ? `opacity="${o.op}"` : ''} ${o.cls ? `class="${o.cls}"` : ''}/>`;
	const dot = (x, y, r, fill, o = {}) =>
		`<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${fill}" ${o.s ? `stroke="${o.s}" stroke-width="${o.w || 1.2}"` : ''} ${o.cls ? `class="${o.cls}"` : ''}/>`;
	const shadow = (cx, cy, rx) =>
		`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${f(rx * 0.12)}" fill="${C.ink}" opacity=".07"/>`;

	// Mathematics & Statistics: a drafting compass finishing a bell curve over a histogram, a die beside it
	function modMath() {
		let b = shadow(160, 178, 130);
		const bars = [
			[60, 8],
			[80, 22],
			[100, 48],
			[120, 80],
			[140, 104],
			[160, 112],
			[180, 104],
			[200, 80],
			[220, 48],
			[240, 22],
			[260, 8]
		];
		b += bars
			.map(
				([x, h], i) =>
					`<rect class="mb" style="--i:${i}" x="${x - 8}" y="${172 - h}" width="16" height="${h}" fill="${i === 5 ? C.ultra : C.peri}" stroke="${C.ink}" stroke-width="1"/>`
			)
			.join('');
		let d = '';
		for (let x = 40; x <= 280; x += 4) {
			const y = 172 - 116 * Math.exp(-((x - 160) ** 2) / (2 * 42 ** 2));
			d += `${x === 40 ? 'M' : 'L'}${x} ${f(y)}`;
		}
		b += `<path class="mcurve" d="${d}" fill="none" stroke="${C.ink}" stroke-width="1.8" stroke-linecap="round" pathLength="1"/>`;
		b += line(30, 172, 292, 172, { w: 1.3 });
		// compass: hinge, two legs, pencil tip on the curve's right tail
		b +=
			`<g class="mcomp">` +
			line(214, 22, 196, 94, { w: 2 }) +
			line(214, 22, 246, 92, { w: 2 }) +
			`<path d="M246 92l4 14-9-10z" fill="${C.ultra}" stroke="${C.ink}" stroke-width="1"/>` +
			line(196, 94, 194, 104, { w: 1.2 }) +
			dot(214, 22, 6, C.paper, { s: C.ink, w: 1.6 }) +
			line(214, 16, 214, 6, { w: 2 }) +
			`</g>`;
		// a die
		b +=
			`<g transform="translate(-14 0)">` +
			shape(
				[
					[276, 140],
					[300, 132],
					[312, 146],
					[312, 170],
					[288, 178],
					[276, 164]
				],
				{ fill: C.paper }
			) +
			`<path d="M276 140l12 14 24-8M288 154v24" fill="none" stroke="${C.ink}" stroke-width="1.1"/>` +
			dot(282, 151, 1.8, C.ink) +
			dot(296, 142, 1.8, C.ink) +
			dot(298, 162, 1.8, C.ultra) +
			dot(306, 158, 1.8, C.ink) +
			`</g>`;
		b += t(160, 194, 'μ', { anchor: 'middle', serif: true, size: 13, fill: C.ink2 });
		return svg(
			'mod-math',
			320,
			200,
			'A drafting compass finishing a bell curve drawn over a histogram, with a die beside it',
			b
		);
	}

	// Data Science: a magnifying glass over a scatter; inside the lens the points sort and a trend line appears
	function modData() {
		const r = rng(7);
		let b = shadow(160, 182, 132);
		b +=
			shape(
				[
					[28, 40],
					[210, 40],
					[210, 172],
					[28, 172]
				],
				{ fill: C.paper, w: 1.2 }
			) + line(28, 58, 210, 58, { w: 0.8, op: 0.4 });
		for (let i = 0; i < 4; i++) b += line(40 + i * 18, 49, 50 + i * 18, 49, { w: 2, op: 0.3 });
		const P = [];
		for (let i = 0; i < 46; i++) {
			const x = 40 + r() * 160,
				y = 160 - (x - 40) * 0.55 - r() * 46 + 10;
			P.push([x, Math.max(66, Math.min(164, y))]);
		}
		b += P.map(([x, y]) => dot(x, y, 2, C.ink, { cls: 'pt' })).join('');
		b += `<defs><clipPath id="lens-c"><circle cx="150" cy="104" r="44"/></clipPath></defs>`;
		b +=
			`<g class="lens"><g clip-path="url(#lens-c)"><circle cx="150" cy="104" r="44" fill="${C.peri}"/>` +
			P.map(([x, y]) => dot(x, y, 3, C.ultra)).join('') +
			`<path d="M40 162L210 72" stroke="${C.ink}" stroke-width="1.6" stroke-dasharray="4 4"/></g>`;
		b +=
			dot(150, 104, 44, 'none', { s: C.ink, w: 2.4 }) +
			dot(150, 104, 49, 'none', { s: C.ink, w: 1 });
		b += `<path d="M184 140l38 40" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/><path d="M200 156l34 36" stroke="${C.ink}" stroke-width="11" stroke-linecap="round"/><path d="M200 156l34 36" stroke="${C.paper}" stroke-width="7" stroke-linecap="round"/>`;
		b += `<path d="M126 82a30 30 0 0 1 18-10" fill="none" stroke="${C.paper}" stroke-width="3" stroke-linecap="round"/></g>`;
		b +=
			t(262, 70, 'signal', { anchor: 'middle', serif: true, size: 15, fill: C.ink2 }) +
			`<path d="M248 76C232 84 214 92 196 98" fill="none" stroke="${C.ink2}" stroke-width="1" stroke-dasharray="2 4"/>` +
			arrowHead(196, 98, Math.PI * 0.9, C.ink2, 5);
		return svg(
			'mod-data',
			320,
			200,
			'A magnifying glass over a scatter plot; inside the lens the points line up along a trend',
			b
		);
	}

	// Classical ML: a decision tree drawn as a real tree, dropping points into two baskets
	function modClassic() {
		let b = shadow(160, 184, 128);
		const N = [
			[160, 34],
			[104, 82],
			[216, 82],
			[70, 128],
			[138, 128],
			[250, 128]
		];
		const E = [
			[0, 1],
			[0, 2],
			[1, 3],
			[1, 4],
			[2, 5]
		];
		b += E.map(
			([i, j]) =>
				`<path d="M${N[i][0]} ${N[i][1] + 10}C${N[i][0]} ${N[i][1] + 30} ${N[j][0]} ${N[j][1] - 30} ${N[j][0]} ${N[j][1] - 10}" fill="none" stroke="${C.ink}" stroke-width="${4 - (i ? 1.6 : 0)}" stroke-linecap="round"/>`
		).join('');
		b += `<path d="M160 14v10" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/>`;
		b += N.map(([x, y], i) =>
			i < 3
				? `<rect x="${x - (i ? 24 : 30)}" y="${y - 10}" width="${i ? 48 : 60}" height="20" rx="10" fill="${i ? C.paper : C.ultra}" stroke="${C.ink}" stroke-width="1.3"/>` +
					t(x, y + 4, ['x₁ < 3.5', 'x₂ < 1', 'x₂ < 4'][i], {
						anchor: 'middle',
						size: 9,
						fill: i ? C.ink : C.paper
					})
				: ''
		).join('');
		// leaves: falling points
		const leaf = (x, y, c, k) =>
			dot(x, y, 4.2, c === 'u' ? C.ultra : C.paper, {
				s: c === 'u' ? C.ultra : C.ink,
				w: 1.4,
				cls: `leaf l${k}`
			});
		b +=
			leaf(70, 134, 'i', 0) +
			leaf(138, 134, 'u', 1) +
			leaf(250, 134, 'u', 2) +
			leaf(62, 148, 'i', 3) +
			leaf(146, 150, 'u', 4) +
			leaf(258, 148, 'u', 5);
		// baskets
		const basket = (x, fill) =>
			`<path d="M${x - 34} 156h68l-8 24h-52z" fill="${fill}" stroke="${C.ink}" stroke-width="1.4" stroke-linejoin="round"/><path d="M${x - 28} 164h56M${x - 26} 172h52" stroke="${C.ink}" stroke-width=".8" opacity=".5"/>`;
		b += basket(80, C.paper) + basket(220, C.peri);
		b +=
			dot(70, 160, 3.5, C.paper, { s: C.ink, w: 1.3 }) +
			dot(84, 158, 3.5, C.paper, { s: C.ink, w: 1.3 }) +
			dot(212, 160, 3.5, C.ultra) +
			dot(226, 158, 3.5, C.ultra) +
			dot(236, 161, 3.5, C.ultra);
		return svg(
			'mod-classic',
			320,
			200,
			'A decision tree drawn as a real tree, each split dropping points into one of two baskets',
			b
		);
	}

	// Deep Learning: three stacked layers; a signal goes up, the gradient flows back down in ultramarine
	function modDeep() {
		let b = shadow(160, 184, 120);
		const plane = (y, k) => {
			const A = [
				[60, y],
				[196, y - 26],
				[268, y + 2],
				[132, y + 28]
			];
			let s = shape(A, { fill: k === 1 ? C.peri : C.paper, w: 1.3 });
			for (let i = 1; i < 4; i++)
				for (let j = 1; j < 4; j++) {
					const u = i / 4,
						v = j / 4;
					const x = 60 + (196 - 60) * u + (132 - 60) * v,
						yy = y + -26 * u + 28 * v;
					s += dot(x, yy, 2.4, (i + j + k) % 4 === 0 ? C.ultra : C.ink);
				}
			return s;
		};
		b +=
			plane(146, 0) +
			`<g class="dl1">` +
			plane(100, 1) +
			`</g><g class="dl2">` +
			plane(54, 2) +
			`</g>`;
		const up = [
			[118, 156],
			[150, 108],
			[176, 64]
		];
		b += poly(up, { w: 1.4 }) + joints(up, 3, C.ink);
		b +=
			`<path class="grad" d="M220 64C246 84 244 116 224 132S206 156 226 168" fill="none" stroke="${C.ultra}" stroke-width="2" stroke-dasharray="4 5" stroke-linecap="round"/>` +
			arrowHead(226, 168, Math.PI * 0.3, C.ultra, 6);
		b += t(286, 112, '∂L/∂w', { anchor: 'middle', serif: true, size: 14, fill: C.ultra });
		b += t(44, 40, 'forward', { serif: true, size: 13, fill: C.ink2 });
		return svg(
			'mod-deep',
			320,
			200,
			'Three stacked network layers: a signal travels up and the gradient flows back down',
			b
		);
	}

	// Transformers & LLMs: word tiles with attention arcs, and the next token being written
	function modLLM() {
		let b = shadow(160, 176, 136);
		const W = ['the', 'cat', 'sat', 'on', 'the'],
			x0 = 22,
			w = 40,
			g = 7,
			y = 132;
		const cx = (i) => x0 + i * (w + g) + w / 2;
		const q = 5,
			qx = cx(q);
		const wt = [0.18, 0.62, 0.3, 0.08, 0.2];
		b += wt
			.map((a, i) => {
				const h = 30 + Math.abs(q - i) * 14;
				return `<path class="arc" style="--i:${i}" d="M${cx(i)} ${y - 4}C${cx(i)} ${y - h} ${qx} ${y - h} ${qx} ${y - 4}" fill="none" stroke="${C.ultra}" stroke-width="${f(0.8 + a * 5)}" stroke-linecap="round" opacity="${f(0.35 + a)}"/>`;
			})
			.join('');
		b += W.map(
			(s, i) =>
				`<rect x="${cx(i) - w / 2}" y="${y}" width="${w}" height="30" rx="5" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.3"/>` +
				t(cx(i), y + 19, s, { anchor: 'middle', size: 11, fill: C.ink })
		).join('');
		b +=
			`<rect class="next" x="${qx - w / 2}" y="${y}" width="${w}" height="30" rx="5" fill="${C.ultra}" stroke="${C.ink}" stroke-width="1.3"/>` +
			t(qx, y + 19, 'mat', { anchor: 'middle', size: 11, fill: C.paper });
		b += `<path class="caret" d="M${qx + w / 2 + 6} ${y + 5}v20" stroke="${C.ink}" stroke-width="1.6"/>`;
		b += t(cx(1), 52, '0.62', { anchor: 'middle', size: 10, fill: C.ultra });
		b += t(160, 186, 'next token', { anchor: 'middle', serif: true, size: 14, fill: C.ink2 });
		return svg(
			'mod-llm',
			320,
			200,
			'Word tiles with attention arcs of different weights converging on the next token being written',
			b
		);
	}

	/* ---------------------------------------------------------- problemset hero: three stacked layers, one equation each */
	// f(x) = xᵀAx as a bowl, the matrix as a grid of weights, the chip that runs it. JS animates the descent ball,
	// the weight wave and the data lines; hovering a layer lifts it and lights its equation.
	function psStack() {
		const W = 800,
			H = 492,
			a = 128,
			b = 46,
			X0 = 260;
		const P = (u, v, cy, z = 0) => [X0 + (u - v) * a, cy + (u + v) * b - z];
		const dia = (cy, s = 1) => [P(-s, -s, cy), P(s, -s, cy), P(s, s, cy), P(-s, s, cy)];
		const bowl = (u, v) => (42 * (u * u + 0.6 * v * v)) / 1.6;
		let b1 = '',
			b2 = '',
			b3 = '';
		// layer 1: the bowl
		b1 += shape(dia(138), { fill: C.peri, w: 1.3, op: 0.6 });
		for (let k = -5; k <= 5; k++) {
			const t = k / 5;
			let d1 = '',
				d2 = '';
			for (let j = -10; j <= 10; j++) {
				const s = j / 10,
					p1 = P(t, s, 138, bowl(t, s)),
					p2 = P(s, t, 138, bowl(s, t));
				d1 += `${j === -10 ? 'M' : 'L'}${f(p1[0])} ${f(p1[1])}`;
				d2 += `${j === -10 ? 'M' : 'L'}${f(p2[0])} ${f(p2[1])}`;
			}
			b1 += `<path d="${d1}" fill="none" stroke="${k ? C.ink : C.ultra}" stroke-width="${k ? 0.7 : 1.1}" opacity="${k ? 0.55 : 0.9}"/><path d="${d2}" fill="none" stroke="${k ? C.ink : C.ultra}" stroke-width="${k ? 0.7 : 1.1}" opacity="${k ? 0.55 : 0.9}"/>`;
		}
		b1 += `<path class="ps-trail" d="" fill="none" stroke="${C.ultra}" stroke-width="1.6" stroke-dasharray="2 4" stroke-linecap="round"/>`;
		b1 += `<circle class="ps-ball" r="6" cx="${X0}" cy="138" fill="${C.ultra}" stroke="${C.paper}" stroke-width="2"/>`;
		// layer 2: the weights
		b2 += shape(dia(262), { fill: C.paper, w: 1.3 });
		for (let i = -3; i <= 3; i++)
			for (let j = -3; j <= 3; j++) {
				const [x, y] = P(i / 3.8, j / 3.8, 262);
				b2 += `<circle class="ps-w" style="--k:${i + j + 6}" cx="${f(x)}" cy="${f(y)}" r="3.1" fill="${(i * 3 + j * 5 + 30) % 7 === 0 ? C.ultra : C.ink}"/>`;
			}
		b2 += [
			[-1, -0.33],
			[-1, 0.33],
			[-0.33, -1],
			[0.33, -1]
		]
			.map(([u, v]) => {
				const p = P(u, v, 262),
					q = P(u === -1 ? 1 : v, u === -1 ? v : 1, 262);
				return line(p[0], p[1], q[0], q[1], { w: 0.6, op: 0.25 });
			})
			.join('');
		// layer 3: the chip
		b3 += shape(dia(386), { fill: C.paper, w: 1.3, op: 0.95 });
		const top = dia(386, 0.38).map(([x, y]) => [x, y - 14]);
		b3 +=
			shape(dia(386, 0.38), { fill: C.stone, w: 1.1 }) + shape(top, { fill: '#D8D2C6', w: 1.2 });
		b3 += `<path d="M${f(top[3][0])} ${f(top[3][1])}L${f(dia(386, 0.38)[3][0])} ${f(dia(386, 0.38)[3][1])}L${f(dia(386, 0.38)[2][0])} ${f(dia(386, 0.38)[2][1])}L${f(top[2][0])} ${f(top[2][1])}" fill="#CFC8BB" stroke="${C.ink}" stroke-width="1.1"/>`;
		for (let i = -3; i <= 3; i++) {
			const p = P(0.38, i / 8, 386),
				q = P(0.52, i / 8, 386);
			b3 += line(p[0], p[1], q[0], q[1], { w: 1.2 });
			const r = P(i / 8, 0.38, 386),
				s2 = P(i / 8, 0.52, 386);
			b3 += line(r[0], r[1], s2[0], s2[1], { w: 1.2 });
		}
		// data lines from chip to weights to bowl
		const up = (x, y1, y2, d) =>
			`<path class="ps-flow" style="--fd:${d}" d="M${x} ${y1}V${y2}" stroke="${C.ultra}" stroke-width="1.4" stroke-dasharray="3 7" stroke-linecap="round"/>`;
		const flows = up(X0 - 20, 358, 290, 0) + up(X0 + 22, 358, 290, 0.4) + up(X0 - 4, 236, 168, 0.2);
		// equations
		const eq = (y, html, i) =>
			`<g class="ps-eq" data-l="${i}"><path d="M${X0 + 2 * a - 30} ${y + 30}C${X0 + 2 * a + 4} ${y + 30} ${X0 + 2 * a + 4} ${y} ${X0 + 2 * a + 30} ${y}H${X0 + 2 * a + 44}" fill="none" stroke="${C.ink}" stroke-width="1" opacity=".45"/><text x="${X0 + 2 * a + 52}" y="${y + 7}" font-family="${SERIF}" font-style="italic" font-size="24" fill="${C.ink}">${html}</text></g>`;
		const eqs =
			eq(110, 'f(x) = x<tspan baseline-shift="super" font-size="15">T</tspan>Ax', 0) +
			eq(232, '∇f(x) = 2Ax', 1) +
			eq(
				356,
				'x<tspan baseline-shift="sub" font-size="15">t+1</tspan> = x<tspan baseline-shift="sub" font-size="15">t</tspan> − η∇f(x<tspan baseline-shift="sub" font-size="15">t</tspan>)',
				2
			);
		const body = `<g class="ps-l" data-l="2">${b3}</g>${flows}<g class="ps-l" data-l="1">${b2}</g><g class="ps-l" data-l="0">${b1}</g>${eqs}`;
		return svg(
			'ps-stack',
			W,
			H,
			'Three stacked layers: a quadratic loss bowl with a ball descending to its minimum, a grid of weights, and the chip that computes it, each beside its equation',
			body,
			`data-x0="${X0}" data-a="${a}" data-b="${b}"`
		);
	}

	/* a kernel launch in 3D: a grid of blocks, one block pulled out into its 4 x 4 x 2 threads, which are exactly one warp */
	function kernel3d() {
		const W = 820,
			H = 372;
		const iso = (X0, Y0, k) => (x, y, z) => [
			X0 + (x - y) * 30 * k,
			Y0 + (x + y) * 17 * k - z * 34 * k
		];
		const poly = (pts, fill, extra = '') =>
			`<path d="M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z" fill="${fill}" stroke="${C.ink}" stroke-width="1" stroke-linejoin="round"${extra}/>`;
		const cube = (P, x, y, z, s, top, l, r, cls = '', st = '') => {
			const T = [P(x, y, z + s), P(x + s, y, z + s), P(x + s, y + s, z + s), P(x, y + s, z + s)];
			const R = [P(x + s, y, z), P(x + s, y + s, z), P(x + s, y + s, z + s), P(x + s, y, z + s)];
			const L = [P(x, y + s, z), P(x + s, y + s, z), P(x + s, y + s, z + s), P(x, y + s, z + s)];
			return `<g${cls ? ` class="${cls}"` : ''}${st ? ` style="${st}"` : ''}>${poly(L, l)}${poly(R, r)}${poly(T, top, ' class="tp"')}</g>`;
		};
		const order = (n, m, d) => {
			const o = [];
			for (let z = 0; z < d; z++)
				for (let x = 0; x < n; x++) for (let y = 0; y < m; y++) o.push([x, y, z]);
			return o.sort((a, b) => a[2] - b[2] || a[0] + a[1] - (b[0] + b[1]));
		};
		// the grid: 3 x 3 x 2 blocks
		const G = iso(210, 96, 1),
			gs = 1.4,
			HB = [2, 1, 1];
		let grid = '';
		order(3, 3, 2).forEach(([x, y, z]) => {
			const on = x === HB[0] && y === HB[1] && z === HB[2];
			grid += cube(
				G,
				x * gs,
				y * gs,
				z * gs,
				1,
				on ? C.ultra : C.paper,
				on ? '#B01A1A' : C.stone,
				on ? '#8E1414' : '#D8D2C6',
				on ? 'k3-hb' : ''
			);
		});
		// the block, enlarged: 4 x 4 x 2 threads = 32 = one warp
		const B = iso(610, 122, 1.7),
			ts = 0.62;
		let blk = '',
			k = 0;
		const lane = {};
		order(4, 4, 2).forEach(([x, y, z]) => {
			lane[`${x},${y},${z}`] = z * 16 + y * 4 + x;
		});
		order(4, 4, 2).forEach(([x, y, z]) => {
			const n = lane[`${x},${y},${z}`];
			blk += cube(B, x * ts, y * ts, z * ts, 0.5, C.paper, C.stone, '#D8D2C6', 'k3-th', `--k:${n}`);
			k++;
		});
		// dashed lines from the chosen block to the enlarged one
		const a1 = G(HB[0] * gs, HB[1] * gs, HB[2] * gs + 1),
			a2 = G(HB[0] * gs + 1, HB[1] * gs + 1, HB[2] * gs);
		const e = 3 * ts + 0.5,
			b1 = B(0, 0, ts + 0.5),
			b2 = B(e, e, 0);
		const lead = `<path d="M${f(a1[0])} ${f(a1[1])}L${f(b1[0])} ${f(b1[1])}M${f(a2[0])} ${f(a2[1])}L${f(b2[0])} ${f(b2[1])}" stroke="${C.ultra}" stroke-width="1" stroke-dasharray="3 4" opacity=".7"/>`;
		const lab =
			t(210, 286, 'GRID · gridDim (3, 3, 2)', { ls: '.08em', anchor: 'middle' }) +
			t(210, 303, '18 blocks', { fill: C.ink3, anchor: 'middle' }) +
			t(610, 286, 'BLOCK (2, 1, 1) · blockDim (4, 4, 2)', {
				ls: '.08em',
				fill: C.ultra,
				anchor: 'middle'
			}) +
			t(610, 303, '32 threads = one warp, lit in lane order', { fill: C.ink3, anchor: 'middle' }) +
			t(W / 2, 352, 'x = blockIdx.x · blockDim.x + threadIdx.x', {
				serif: true,
				anchor: 'middle',
				size: 21
			});
		return svg(
			'kernel3d',
			W,
			H,
			'A CUDA kernel launch in three dimensions: a 3 by 3 by 2 grid of blocks, one highlighted block enlarged into its 4 by 4 by 2 threads, which make up one 32-thread warp',
			grid + lead + blk + lab
		);
	}

	/* ---------- isometric helpers shared by the curriculum figures ---------- */
	const isoAt =
		(X0, Y0, a, b, h) =>
		(x, y, z = 0) => [X0 + (x - y) * a, Y0 + (x + y) * b - z * h];
	const isoPoly = (pts, fill, extra = '') =>
		`<path d="M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z" fill="${fill}" stroke="${C.ink}" stroke-width="1" stroke-linejoin="round"${extra}/>`;
	const isoBox = (P, x, y, z, sx, sy, sz, top, l, r, topExtra = '') => {
		const T = [
			P(x, y, z + sz),
			P(x + sx, y, z + sz),
			P(x + sx, y + sy, z + sz),
			P(x, y + sy, z + sz)
		];
		const R = [
			P(x + sx, y, z),
			P(x + sx, y + sy, z),
			P(x + sx, y + sy, z + sz),
			P(x + sx, y, z + sz)
		];
		const L = [
			P(x, y + sy, z),
			P(x + sx, y + sy, z),
			P(x + sx, y + sy, z + sz),
			P(x, y + sy, z + sz)
		];
		return isoPoly(L, l) + isoPoly(R, r) + isoPoly(T, top, ` class="tp"${topExtra}`);
	};
	const SIDE_L = C.stone,
		SIDE_R = '#D8D2C6';

	/* AI Systems: the four tiers as stacked slabs, Foundations at the bottom, one cube per subject.
     Each slab links to its tier. opts.tiers = [[name, id, [subject names]], ...] bottom to top. */
	function aiStack(o = {}) {
		const tiers = o.tiers || [
			['Foundations', 't-foundations', ['', '', '']],
			['Core', 't-core', ['', '', '']],
			['Frontier', 't-frontier', ['', '', '', '']],
			['Systems', 't-systems', ['', '']]
		];
		const W = 820,
			H = 380,
			X0 = 190,
			gap = 78;
		let body = '';
		tiers.forEach(([name, id, subs], i) => {
			const cy = H - 82 - i * gap,
				P = isoAt(X0, cy, 84, 22, 30);
			let g = isoBox(
				P,
				-1,
				-1,
				0,
				2,
				2,
				0.3,
				i === tiers.length - 1 ? C.peri : C.paper,
				SIDE_L,
				SIDE_R
			);
			const n = subs.length,
				step = 1.5 / Math.max(1, n);
			subs.forEach((_, k) => {
				const u = -0.75 + step * (k + 0.5) - 0.14;
				g += `<g class="ai-c" style="--k:${i * 4 + k}">${isoBox(P, u, -0.14, 0.3, 0.28, 0.28, 0.5, k % 3 === 1 ? C.ultra : C.paper, SIDE_L, SIDE_R)}</g>`;
			});
			const ly = P(1, -1, 0.3);
			g += `<path d="M${f(ly[0] + 6)} ${f(ly[1])}H${X0 + 220}" stroke="${C.ink}" stroke-width=".8" opacity=".35"/>`;
			g +=
				t(X0 + 232, ly[1] - 4, name.toUpperCase(), { ls: '.1em', fill: C.ink }) +
				t(X0 + 232, ly[1] + 13, subs.filter(Boolean).join(' · '), { fill: C.ink3, size: 10 });
			body += `<a class="ai-t" href="#${id}" style="--i:${i}" aria-label="${name}"><g>${g}</g></a>`;
		});
		// requests travelling up the stack
		body += [0, 1, 2]
			.map(
				(i) =>
					`<path class="ai-up" style="--d:${i * 0.35}s" d="M${X0 - 8 + i * 8} ${H - 68 - i * gap}V${H - 68 - (i + 1) * gap + 34}" stroke="${C.ultra}" stroke-width="1.4" stroke-dasharray="3 7" stroke-linecap="round"/>`
			)
			.join('');
		return svg(
			'ai-stack',
			W,
			H,
			`The ML track as four stacked layers, ${tiers.map((t) => `${t[0]} with ${t[2].length} subjects`).join(', ')}`,
			body
		);
	}

	/* DSA: binary search over a sorted array drawn as four stacked looks; lo, mid and hi close in on the target, then it is found */
	function dsaSearch() {
		const W = 820,
			H = 372,
			N = 16,
			T = 10,
			X0 = 76,
			CW = 34,
			Y0 = 112,
			GAP = 54;
		const steps = [];
		let lo = 0,
			hi = N - 1;
		while (lo <= hi) {
			const m = (lo + hi) >> 1;
			steps.push([lo, m, hi]);
			if (m === T) break;
			if (m < T) lo = m + 1;
			else hi = m - 1;
		}
		/* the class (not the fill) carries each state, so the theme's CSS colours it in light and dark */
		const cx = (i) => X0 + i * CW + CW / 2;
		let cols = '';
		for (let i = 0; i < N; i++)
			cols += t(cx(i), Y0 - 8, String(i), { anchor: 'middle', fill: C.ink3, size: 9.5 });
		steps.forEach(([l, m, r], k) => {
			const y = Y0 + k * GAP,
				found = m === T;
			cols += `<circle cx="42" cy="${y + 12}" r="9" fill="${found ? C.ultra : C.paper}" stroke="${C.ultra}" stroke-width="1.1"/>`;
			cols += t(42, y + 15.2, String(k + 1), {
				anchor: 'middle',
				size: 9,
				fill: found ? C.paper : C.ultra
			});
			for (let i = 0; i < N; i++) {
				const cls = i === m ? 'ds-m' : i >= l && i <= r ? 'ds-r' : 'ds-o';
				cols += `<rect class="${cls}" x="${X0 + i * CW}" y="${y}" width="${CW}" height="24" fill="${cls === 'ds-m' ? C.ultra : cls === 'ds-r' ? C.peri : C.paper}" stroke="${C.ink}" stroke-width="1"${cls === 'ds-o' ? ' opacity=".45"' : ''}/>`;
			}
			const tag = (i, s, col) => t(cx(i), y + 36, s, { anchor: 'middle', size: 9.5, fill: col });
			if (l === m && m === r) cols += tag(m, 'lo · mid · hi', C.ultra);
			else cols += tag(l, 'lo', C.ink2) + tag(r, 'hi', C.ink2) + tag(m, 'mid', C.ultra);
			const left = r - l + 1,
				next = m < T ? r - m : m > T ? m - l : 0;
			cols += t(
				X0 + N * CW + 16,
				y + 11,
				found ? `a[${m}] = target` : `a[${m}] ${m < T ? '&lt;' : '&gt;'} target`,
				{
					size: 10,
					fill: found ? C.ultra : C.ink
				}
			);
			cols += t(
				X0 + N * CW + 16,
				y + 24,
				found ? 'found' : `${left} in range → ${m < T ? 'right' : 'left'} part: ${next}`,
				{
					size: 9,
					fill: found ? C.ultra : C.ink3
				}
			);
		});
		const lab =
			t(X0, 56, 'SORTED ARRAY · n = 16 · TARGET AT INDEX ' + T, { ls: '.08em' }) +
			t(X0, 74, `found in ${steps.length} looks, not ${T + 1}: each look halves what is left`, {
				fill: C.ink3
			}) +
			t(W / 2, 350, 'mid = (lo + hi) // 2   ·   O(log n)', {
				serif: true,
				anchor: 'middle',
				size: 21
			});
		return svg(
			'dsa-search',
			W,
			H,
			`Binary search over a sorted array of ${N} values, drawn as ${steps.length} numbered looks stacked in order: the lo, mid and hi pointers halve the range each look and find the target in ${steps.length} looks`,
			cols + lab
		);
	}

	/* Research papers: a stack of papers, the top one marked up, its equation becoming code */
	function papersIso(o = {}) {
		const W = 820,
			H = 372,
			P = isoAt(230, 168, 62, 36, 14);
		let s = '';
		for (let k = 3; k >= 0; k--)
			s += `<g class="pp-s" style="--k:${k}">${isoBox(P, -1 + k * 0.06, -1.4 - k * 0.05, k * 0.9, 2, 2.8, 0.25, C.paper, SIDE_L, SIDE_R)}</g>`;
		const top = 3 * 0.9 + 0.25,
			Q = (x, y) => P(x, y, top);
		for (let i = 0; i < 9; i++) {
			const y = -1.15 + i * 0.26,
				a = Q(-0.75, y),
				b = Q(i === 4 ? 0.3 : 0.75 - (i % 3) * 0.2, y);
			s += `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" stroke="${i === 4 ? C.ultra : C.ink}" stroke-width="${i === 4 ? 3 : 1}" opacity="${i === 4 ? 0.9 : 0.35}" stroke-linecap="round"${i === 4 ? ' class="pp-hl"' : ''}/>`;
		}
		const e0 = Q(0.4, -0.1);
		s += `<ellipse cx="${f(e0[0] + 14)}" cy="${f(e0[1] - 2)}" rx="34" ry="11" fill="none" stroke="${C.ultra}" stroke-width="1.3" class="pp-ring"/>`;
		// code block
		const C2 = isoAt(600, 190, 62, 36, 14);
		s += isoBox(C2, -1.5, -1.2, 0, 3, 2.4, 0.5, '#22232D', '#17181F', '#101117');
		const code = ['def attn(q, k, v):', '  s = q @ k.T / d ** .5', '  return softmax(s) @ v'];
		code.forEach((ln, i) => {
			const p = C2(-1.3, -0.8 + i * 0.55, 0.5);
			s += `<text font-family="${MONO}" font-size="10" fill="${i === 1 ? '#FF9A8F' : '#ECEAE4'}" transform="matrix(.865 .502 -.865 .502 ${f(p[0])} ${f(p[1])})" x="0" y="0" class="pp-code" style="--i:${i}">${ln.replace(/</g, '&lt;')}</text>`;
		});
		const from = [e0[0] + 48, e0[1]],
			to = C2(-1.5, -0.2, 0.5);
		s += `<path class="pp-flow" d="M${f(from[0])} ${f(from[1])}C${f(from[0] + 90)} ${f(from[1] - 60)} ${f(to[0] - 90)} ${f(to[1] - 60)} ${f(to[0])} ${f(to[1])}" fill="none" stroke="${C.ultra}" stroke-width="1.4" stroke-dasharray="3 6"/>`;
		s +=
			t(230, 340, o.n ? `${o.n} PAPERS, GUIDED LINE BY LINE` : 'PAPERS, GUIDED LINE BY LINE', {
				ls: '.08em',
				anchor: 'middle'
			}) +
			t(600, 340, 'THEN THE CORE IDEA, CODED BY YOU', {
				ls: '.08em',
				anchor: 'middle',
				fill: C.ultra
			});
		return svg(
			'papers-iso',
			W,
			H,
			'A stack of research papers, the top one marked up, and its key equation becoming a few lines of code',
			s
		);
	}

	/* Computer vision: a 3 x 3 kernel slides over a 7 x 7 image; each stop writes one cell of the 5 x 5 feature map.
	   Four stops (1, 5, 21, 25) are drawn as ghosted outlines on a numbered path, with the feature-map cells they fill. */
	function cvConv() {
		const W = 820,
			H = 372,
			I = isoAt(210, 66, 26, 15, 16),
			O = isoAt(600, 120, 26, 15, 16),
			N = 7,
			K = 3,
			M = N - K + 1;
		let img = '';
		const shade = (i, j) => {
			const v =
				Math.abs(Math.sin(i * 1.7 + j * 0.9)) * 0.6 + (i > 1 && i < 5 && j > 1 && j < 5 ? 0.35 : 0);
			return v > 0.7 ? '#8A8780' : v > 0.45 ? '#C9C2B4' : v > 0.25 ? '#E1DACC' : C.paper;
		};
		for (let i = 0; i < N; i++)
			for (let j = 0; j < N; j++)
				img += isoPoly([I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)], shade(i, j));
		/* stops are [column, row] of the kernel; stop number = row * M + column + 1 */
		const stopNo = (c, r) => r * M + c + 1,
			center = (c, r) => I(c + K / 2, r + K / 2, 1.45),
			end = M - 1;
		const kern = (c, r, op) =>
			`<g opacity="${op}">${isoBox(I, c, r, 1.2, K, K, 0.25, 'rgba(209,31,31,.28)', 'rgba(209,31,31,.35)', 'rgba(209,31,31,.5)')}${[
				[0, 0],
				[K, 0],
				[K, K],
				[0, K]
			]
				.map(([x, y]) => {
					const a = I(c + x, r + y, 1.2),
						b = I(c + x, r + y, 0);
					return `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" stroke="${C.ultra}" stroke-width="1" stroke-dasharray="2 3"/>`;
				})
				.join('')}</g>`;
		const corners = [
			[0, 0],
			[end, 0],
			[0, end],
			[end, end]
		];
		let ghosts = '';
		for (const [c, r] of corners) ghosts += kern(c, r, c === 0 && r === 0 ? 1 : 0.5);
		/* path: along the first row, back to the start of the last row, along that row; arrows stop short of the badges */
		const seg = (from, to, dash, w) => {
			const [x1, y1] = center(...from),
				[x2, y2] = center(...to),
				ang = Math.atan2(y2 - y1, x2 - x1),
				ux = Math.cos(ang),
				uy = Math.sin(ang),
				sx = x1 + ux * 13,
				sy = y1 + uy * 13,
				ex = x2 - ux * 13,
				ey = y2 - uy * 13;
			return (
				`<path d="M${f(sx)} ${f(sy)}L${f(ex)} ${f(ey)}" fill="none" stroke="${C.ultra}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round"/>` +
				arrowHead(ex, ey, ang, C.ultra, 5)
			);
		};
		let path =
			seg([0, 0], [end, 0], '4 4', 1.2) +
			seg([end, 0], [0, end], '1 5', 1) +
			seg([0, end], [end, end], '4 4', 1.2);
		/* stride-1 stops between the numbered ones on the swept rows */
		for (const r of [0, end])
			for (let c = 1; c < end; c++) {
				const [x, y] = center(c, r);
				path += `<circle cx="${f(x)}" cy="${f(y)}" r="2.6" fill="${C.ultra}"/>`;
			}
		let badges = '';
		for (const [c, r] of corners) {
			const [x, y] = center(c, r),
				cur = c === end && r === end;
			badges += `<circle cx="${f(x)}" cy="${f(y)}" r="10" fill="${cur ? C.ultra : C.paper}" stroke="${C.ultra}" stroke-width="1.2"/>`;
			badges += t(x, y + 3.2, String(stopNo(c, r)), {
				size: 9,
				anchor: 'middle',
				fill: cur ? C.paper : C.ultra
			});
		}
		/* feature map: every cell the swept rows write is tinted; the four numbered stops are solid */
		const isStop = (i, j) => corners.some(([c, r]) => c === i && r === j);
		let out = '';
		for (let j = 0; j < M; j++)
			for (let i = 0; i < M; i++) {
				const swept = j === 0 || j === end;
				out += isoPoly(
					[O(i, j), O(i + 1, j), O(i + 1, j + 1), O(i, j + 1)],
					isStop(i, j) ? C.ultra : swept ? C.peri : C.paper
				);
				if (swept) {
					const [x, y] = O(i + 0.5, j + 0.5);
					out += t(x, y + 3.2, String(stopNo(i, j)), {
						size: 9,
						anchor: 'middle',
						fill: isStop(i, j) ? C.paper : C.ultra
					});
				}
			}
		const lab =
			t(210, 300, 'IMAGE · 7 × 7', { ls: '.08em', anchor: 'middle' }) +
			t(210, 316, 'kernel 3 × 3, stride 1: ghosts are later stops', {
				fill: C.ultra,
				anchor: 'middle'
			}) +
			t(600, 300, 'FEATURE MAP · 5 × 5', { ls: '.08em', anchor: 'middle' }) +
			t(600, 316, 'one weighted sum per stop; stops 1, 5, 21, 25 solid', {
				fill: C.ink3,
				anchor: 'middle'
			}) +
			t(W / 2, 352, 'y[i, j] = Σ x[i + m, j + n] · w[m, n]', {
				serif: true,
				anchor: 'middle',
				size: 21
			});
		return svg(
			'cv-conv',
			W,
			H,
			'A 3 by 3 convolution kernel drawn at four of its 25 stops, numbered 1, 5, 21 and 25 along a dashed path over a 7 by 7 image, with the matching cells of the 5 by 5 feature map filled',
			img + ghosts + path + badges + out + lab
		);
	}

	const lib = {
		'tiled-matmul': tiledMatmul,
		'ps-stack': psStack,
		'kernel-3d': kernel3d,
		'ai-stack': aiStack,
		'dsa-search': dsaSearch,
		'papers-iso': papersIso,
		'cv-conv': cvConv,
		'mod-math': modMath,
		'mod-data': modData,
		'mod-classic': modClassic,
		'mod-deep': modDeep,
		'mod-llm': modLLM,
		summit,
		climb,
		voyager,
		'unit-norm': unitNorm,
		'entropy-clicks': entropyClicks,
		'neural-planes': neuralPlanes,
		'attention-matrix': attentionMatrix,
		'computational-graph': computationalGraph,
		'function-sketch': functionSketch,
		'gpu-hierarchy': gpuHierarchy,
		'sm-anatomy': smAnatomy,
		'memory-coalescing': coalescing,
		'bank-conflicts': bankConflicts,
		'ring-allreduce': ringAllReduce,
		inference: inference,
		batching: batching,
		'service-reliability': serviceReliability,
		'rl-landing': rlLanding,
		'paper-stack': paperStack,
		'stable-softmax': stableSoftmax,
		'loss-landscape': lossLandscape
	};
	return { lib, dotMark, colors: C };
})(typeof globalThis !== 'undefined' ? globalThis : {});

// ES module exports (the only edit to the prototype file: the UMD tail became exports).
export const { lib, dotMark, colors } = api;
export default api;
