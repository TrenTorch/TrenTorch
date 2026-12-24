// Pen-and-ink sketch plates for the CUDA theory chapters (modeled on NVIDIA CUDA Programming Guide v13.1 figures).
// Run: node processes/cuda/build-figures.mjs
// Writes data/cuda/figures/<name>.svg. Output is deterministic (seeded per plate name).
// Only the design-system hexes are used, so tokens.css repaints every plate in dark mode automatically.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = join('data', 'cuda', 'figures');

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
function hashName(name) {
	let h = 2166136261;
	for (let i = 0; i < name.length; i++) {
		h ^= name.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return ((h >>> 0) % 2147483646) + 1;
}
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const j = (a = 1.0) => (rnd() - 0.5) * 2 * a;
const f = (n) => +n.toFixed(1);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const path = (d, o = {}) =>
	`<path d="${d}" fill="none" stroke="${o.c ?? C.ink}" stroke-width="${o.w ?? 1.2}" stroke-linecap="round" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op !== undefined ? ` opacity="${o.op}"` : ''}/>`;

// Hand-drawn stroke: slightly bowed quadratic curve with seeded jitter + light second pass.
const stroke = (x1, y1, x2, y2, o) =>
	path(
		`M${f(x1 + j())} ${f(y1 + j())}Q${f((x1 + x2) / 2 + j(2.0))} ${f((y1 + y2) / 2 + j(2.0))} ${f(x2 + j())} ${f(y2 + j())}`,
		o
	);

const line = (x1, y1, x2, y2, o = {}) =>
	stroke(x1, y1, x2, y2, o) +
	(o.dash || o.single ? '' : stroke(x1, y1, x2, y2, { ...o, w: (o.w ?? 1.2) * 0.55 }));

const box = (x, y, w, h, o = {}) => {
	let s = o.fill
		? `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${o.fill}"${o.op !== undefined ? ` opacity="${o.op}"` : ''}/>`
		: '';
	if (o.hatch) {
		for (let k = 7; k < w + h; k += 8) {
			const x1 = x + Math.min(k, w);
			const y1 = y + Math.max(0, k - w);
			const x2 = x + Math.max(0, k - h);
			const y2 = y + Math.min(k, h);
			s += path(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`, { c: o.hc ?? C.ink3, w: 0.7 });
		}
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

const biarrow = (x1, y1, x2, y2, o = {}) => {
	const a = Math.atan2(y2 - y1, x2 - x1);
	const h2 = (d) => `${f(x2 - Math.cos(a + d) * 7)} ${f(y2 - Math.sin(a + d) * 7)}`;
	const h1 = (d) => `${f(x1 + Math.cos(a + d) * 7)} ${f(y1 + Math.sin(a + d) * 7)}`;
	return (
		line(x1, y1, x2, y2, o) +
		path(`M${h2(0.45)}L${f(x2)} ${f(y2)}L${h2(-0.45)}`, o) +
		path(`M${h1(0.45)}L${f(x1)} ${f(y1)}L${h1(-0.45)}`, o)
	);
};

const text = (x, y, s, o = {}) =>
	`<text x="${f(x)}" y="${f(y)}" text-anchor="${o.a ?? 'middle'}" fill="${o.c ?? C.ink}" font-family="${o.serif ? "'Instrument Serif', 'Times New Roman', serif" : "'Geist Mono', ui-monospace, monospace"}"${o.serif ? ' font-style="italic"' : ''} font-size="${o.s ?? (o.serif ? 17 : 10.5)}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${esc(s)}</text>`;

const note = (x, y, s, o = {}) => text(x, y, s, { serif: true, c: C.ink2, ...o });

const label = (x, y, w, h, s, o = {}) =>
	box(x, y, w, h, o) +
	text(x + w / 2, y + h / 2 + (o.dy ?? 4), s, {
		s: o.s ?? 10.5,
		c: o.tc ?? (o.fill === C.red ? C.paper : C.ink)
	});

const W = 720;
function plate(name, h, alt, body) {
	seed = hashName(name);
	let grid = '';
	for (let x = 24; x < W; x += 24) grid += `M${x} 0V${h}`;
	for (let y = 24; y < h; y += 24) grid += `M0 ${y}H${W}`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(alt)}"><path d="${grid}" fill="none" stroke="${C.grid}" stroke-width="1"/>${body()}</svg>\n`;
}

const FIGS = {};
const fig = (name, h, alt, body) => {
	FIGS[name] = { h, alt, body };
};

/* ============================================================================
 * PART A · GPU FOUNDATIONS
 * ============================================================================ */

// A1 · NVIDIA CUDA Guide Fig 1: CPU vs GPU Silicon Allocation
fig(
	'cpu-vs-gpu-silicon',
	310,
	'CPU devotes most chip area to control and caches for low latency; GPU devotes most area to thousands of ALUs for parallel throughput',
	() => {
		let s = '';
		// Left: CPU
		s += text(172, 26, 'CPU · latency-oriented', { s: 12 });
		s += box(28, 42, 288, 224, { fill: C.paper, w: 1.3 });
		for (let r = 0; r < 2; r++) {
			for (let c = 0; c < 2; c++) {
				const cx = 42 + c * 134,
					cy = 56 + r * 66;
				s += box(cx, cy, 126, 56, { fill: C.stone, w: 1.0 });
				s += label(cx + 8, cy + 8, 52, 40, 'CTRL', { fill: C.paper, s: 9.5 });
				s += label(cx + 66, cy + 8, 52, 40, 'ALU', { fill: C.red, s: 10 });
			}
		}
		s += label(42, 186, 260, 34, 'L1 / L2 Cache (per core)', { fill: C.stone, s: 10 });
		s += label(42, 226, 260, 30, 'Shared L3 Cache (tens of MB)', { fill: C.tint, s: 10 });
		s += note(172, 290, 'control + caches hide 1-thread latency', { s: 14.5 });

		s += line(352, 34, 352, 284, { dash: '4 5', c: C.ink3 });

		// Right: GPU
		s += text(536, 26, 'GPU · throughput-oriented', { s: 12 });
		s += box(382, 42, 310, 224, { fill: C.paper, w: 1.3 });
		for (let sm = 0; sm < 6; sm++) {
			const sy = 52 + sm * 28;
			s += box(394, sy, 286, 23, { fill: C.stone, w: 0.9 });
			s += label(398, sy + 4, 36, 15, 'Ctrl', { fill: C.paper, s: 8 });
			s += label(438, sy + 4, 40, 15, 'SMEM', { fill: C.stone, s: 8 });
			for (let k = 0; k < 12; k++) {
				s += `<rect x="${484 + k * 16}" y="${sy + 4}" width="13" height="15" fill="${C.red}" opacity="0.82"/>`;
				s += box(484 + k * 16, sy + 4, 13, 15, { w: 0.65 });
			}
		}
		s += label(394, 224, 286, 32, 'Shared L2 Cache + HBM Controllers', { fill: C.tint, s: 10 });
		s += note(536, 290, 'dense ALUs keep thousands of threads busy', { s: 14.5 });
		return s;
	}
);

// A2 · NVIDIA CUDA Guide Fig 8: NVCC Compilation Pipeline, PTX, SASS CUBIN, Fatbin
fig(
	'nvcc-compilation-pipeline',
	290,
	'NVCC separates host C++ and device CUDA paths into PTX virtual ISA, SASS cubin, and a fatbin executable',
	() => {
		let s = label(24, 108, 104, 52, 'kernel.cu', { fill: C.stone, s: 11.5 });
		s += arrow(130, 120, 174, 68) + arrow(130, 148, 174, 200);
		// Host path
		s += label(178, 42, 118, 46, 'Host C++ compiler', { fill: C.paper, s: 9.5 });
		s += arrow(298, 65, 344, 65);
		s += label(348, 42, 106, 46, 'x86 / ARM obj', { fill: C.stone, s: 9.5 });
		s += arrow(456, 65, 536, 112);

		// Device path
		s += label(172, 174, 118, 46, 'cicc -> PTX', { fill: C.tint, s: 9.5 });
		s += note(231, 238, 'virtual ISA (compute_90)', { s: 14 });
		s += arrow(292, 197, 350, 197);
		s += label(354, 174, 108, 46, 'ptxas -> CUBIN', { fill: C.red, s: 9.5 });
		s += note(408, 238, 'native SASS (sm_90)', { s: 14 });
		s += arrow(464, 197, 536, 150);

		// Fatbin + Runtime JIT
		s += box(540, 88, 156, 94, { fill: C.paper, w: 1.3 });
		s += text(618, 108, 'FATBIN executable', { s: 10.5 });
		s += label(554, 118, 128, 22, 'sm_80 / sm_90 SASS', { fill: C.red, s: 9 });
		s += label(554, 146, 128, 22, 'compute_90 PTX', { fill: C.tint, s: 9 });
		s += note(618, 206, 'unknown future GPU?');
		s += note(618, 226, 'driver JIT-compiles PTX');
		s += note(618, 246, 'and caches SASS locally');
		return (
			s +
			note(360, 274, 'PTX gives forward architecture portability; embedded SASS avoids startup JIT')
		);
	}
);

// A3 · NVIDIA SM Architecture: 4 Sub-partitions & Unified Data Cache
fig(
	'sm-subpartition-pipeline',
	320,
	'One Streaming Multiprocessor has four warp-scheduler sub-partitions over a shared L1/shared memory carveout and shared L2',
	() => {
		let s = box(28, 20, 664, 212, { fill: C.paper, w: 1.3 });
		s += text(164, 38, 'Streaming Multiprocessor (1 SM)', { s: 11.5 });
		for (let p = 0; p < 4; p++) {
			const px = 42 + p * 162;
			s += box(px, 50, 150, 126, { fill: C.stone, w: 1.0 });
			s += text(px + 75, 66, `Sub-partition ${p}`, { s: 9.5 });
			s += label(px + 10, 74, 130, 22, 'Warp Scheduler + Disp', { fill: C.tint, s: 8.5 });
			s += label(px + 10, 100, 130, 22, '16K x 32b Registers', { fill: C.paper, s: 8.5 });
			s += label(px + 10, 126, 62, 20, 'FP32/INT', { fill: C.red, s: 8 });
			s += label(px + 76, 126, 64, 20, 'TensorCore', { fill: C.red, s: 8 });
			s += label(px + 10, 150, 62, 20, 'LD / ST', { fill: C.paper, s: 8 });
			s += label(px + 76, 150, 64, 20, 'SFU', { fill: C.paper, s: 8 });
		}
		// Unified Data Cache split
		s += box(42, 184, 636, 38, { fill: C.paper, w: 1.1 });
		s += label(48, 189, 396, 28, 'Shared Memory (carveout, e.g. 164 KB A100 / 228 KB H100)', {
			fill: C.tint,
			s: 9.5
		});
		s += label(450, 189, 222, 28, 'L1 Data Cache + Texture', { fill: C.stone, s: 9.5 });

		// L2 and HBM
		s += biarrow(360, 224, 360, 250);
		s += label(
			120,
			252,
			480,
			34,
			'Chip-wide L2 Cache (32B sectors)  <-->  HBM / GDDR Global Memory',
			{
				fill: C.stone,
				s: 10
			}
		);
		return (
			s +
			note(
				360,
				306,
				'all 4 sub-partitions share one register budget (64K 32-bit regs) and one L1/SMEM SRAM pool'
			)
		);
	}
);

// A4 · NVIDIA CUDA Guide Fig 2 & Table 1: Full GPU Memory Hierarchy
fig(
	'gpu-memory-hierarchy',
	340,
	'Memory scopes from per-thread registers and interleaved local DRAM up to shared, cluster DSMEM, L2, constant, and global memory',
	() => {
		let s = '';
		// Top row: 2 threads inside Block 0 + Block 1
		s += box(28, 18, 372, 174, { fill: C.paper, w: 1.2 });
		s += text(214, 34, 'Block 0 (on one SM)', { s: 10.5 });
		[0, 1].forEach((i) => {
			const tx = 40 + i * 178;
			s += box(tx, 46, 168, 86, { fill: C.stone, w: 0.9 });
			s += text(tx + 84, 62, `Thread ${i}`, { s: 10 });
			s += label(tx + 8, 70, 72, 24, 'Regs (~1c)', { fill: C.red, s: 8.5 });
			s += label(tx + 86, 70, 74, 24, 'Local (DRAM)', { fill: C.paper, dash: '3 3', s: 8 });
			s += note(tx + 84, 118, i === 0 ? 'private to thread 0' : 'spill lands in DRAM!', { s: 15 });
		});
		s += label(40, 142, 346, 38, 'Shared Memory / L1 (~25-30c, block-visible)', {
			fill: C.tint,
			s: 10
		});

		// Cluster neighbor Block 1
		s += box(458, 18, 234, 174, { fill: C.paper, w: 1.2, dash: '4 4' });
		s += text(575, 34, 'Block 1 (same Cluster, CC 9.0+)', { s: 9.5 });
		s += label(474, 58, 202, 44, 'Threads + Registers', { fill: C.stone, s: 9.5 });
		s += label(474, 142, 202, 38, 'Block 1 SMEM', { fill: C.tint, s: 10 });
		s += biarrow(388, 161, 472, 161, { c: C.red });
		s += note(430, 148, 'DSMEM', { s: 13.5, c: C.red });

		// Arrows down
		s += biarrow(214, 194, 214, 224) + biarrow(575, 194, 575, 224);

		// Bottom wide slabs: L2 + Global + Constant/Texture
		s += label(
			28,
			226,
			664,
			32,
			'Shared L2 Cache (~200c, all SMs)  +  64 KB Constant Broadcast Cache (8 KB/SM)',
			{
				fill: C.stone,
				s: 10
			}
		);
		s += biarrow(360, 260, 360, 282);
		s += label(28, 284, 440, 36, 'Global Memory HBM / GDDR (~450c, grid + host)', {
			fill: C.tint,
			s: 10
		});
		s += label(484, 284, 208, 36, 'Host RAM (NVLink-C2C / PCIe)', {
			fill: C.paper,
			dash: '4 4',
			s: 9.5
		});
		s += biarrow(470, 302, 482, 302);
		return s;
	}
);

/* ============================================================================
 * PART B · THE PROGRAMMING MODEL
 * ============================================================================ */

// B1 · NVIDIA CUDA Guide Figs 3, 5, 6, 19: Grid -> Cluster -> Block -> Warp
fig(
	'grid-cluster-block-warp',
	300,
	'Hierarchy from Grid to Thread Block Cluster (CC 9.0+), Thread Block, and Warps of 32 consecutive linearized threads',
	() => {
		let s = '';
		// Grid
		s += box(20, 24, 214, 232, { fill: C.paper, w: 1.2 });
		s += text(127, 42, 'Grid (1D / 2D / 3D)', { s: 10.5 });
		// Cluster inside Grid
		s += box(34, 56, 186, 184, { fill: C.tint, dash: '4 4', w: 1.1 });
		s += text(127, 74, 'Cluster (1 GPC, CC 9.0+)', { s: 9 });
		for (let r = 0; r < 2; r++) {
			for (let c = 0; c < 2; c++) {
				const bx = 46 + c * 84,
					by = 86 + r * 72;
				s += label(bx, by, 76, 62, `Blk (${c},${r})`, {
					fill: r === 0 && c === 0 ? C.red : C.paper,
					s: 9
				});
			}
		}

		s += arrow(236, 118, 284, 118);

		// Middle: Thread Block
		s += box(288, 24, 196, 232, { fill: C.paper, w: 1.2 });
		s += text(386, 42, 'Thread Block (0,0)', { s: 10.5 });
		for (let w = 0; w < 4; w++) {
			s += label(304, 62 + w * 44, 164, 34, `Warp ${w}  (tid ${w * 32}..${w * 32 + 31})`, {
				fill: w === 0 ? C.red : C.stone,
				s: 9
			});
		}
		s += arrow(486, 79, 530, 79);

		// Right: Warp lanes
		s += box(534, 24, 166, 232, { fill: C.paper, w: 1.2 });
		s += text(617, 42, 'Warp 0 (32 lanes)', { s: 10.5 });
		for (let i = 0; i < 8; i++) {
			for (let c = 0; c < 4; c++) {
				const lx = 548 + c * 36,
					ly = 58 + i * 23;
				s += label(lx, ly, 31, 18, `L${i * 4 + c}`, { fill: C.tint, s: 8 });
			}
		}
		return s + note(360, 282, 'x varies fastest in tid = tx + ty*Bx + tz*Bx*By; warp = tid / 32');
	}
);

// B2 · NVIDIA CUDA Guide Fig 4: Automatic Scalability Across SMs
fig(
	'automatic-scalability',
	290,
	'The same 8-block grid automatically runs across 2 SMs in 4 waves or 4 SMs in 2 waves in arbitrary order',
	() => {
		let s = '';
		// Grid of 8 blocks top left
		s += text(360, 24, 'Compiled Grid (8 independent blocks) — runs unmodified on any GPU', {
			s: 10.5
		});
		for (let i = 0; i < 8; i++) {
			s += label(108 + i * 64, 38, 56, 30, `Blk ${i}`, { fill: i % 2 ? C.stone : C.tint, s: 9.5 });
		}
		s += arrow(220, 72, 160, 108) + arrow(500, 72, 540, 108);

		// Small GPU: 2 SMs
		s += box(28, 114, 276, 134, { fill: C.paper, w: 1.2 });
		s += text(166, 132, 'Small GPU (2 SMs) · 4 time waves', { s: 10 });
		[
			[0, 2, 4, 6],
			[1, 3, 5, 7]
		].forEach((row, sm) => {
			s += text(54, 166 + sm * 42, `SM ${sm}`, { s: 9.5 });
			row.forEach((b, t) => {
				s += label(84 + t * 52, 146 + sm * 42, 46, 30, `B${b}`, {
					fill: b % 2 ? C.stone : C.tint,
					s: 9.5
				});
			});
		});

		// Bigger GPU: 4 SMs
		s += box(348, 114, 344, 134, { fill: C.paper, w: 1.2 });
		s += text(520, 132, 'Larger GPU (4 SMs) · 2 time waves', { s: 10 });
		[
			[0, 4],
			[1, 5],
			[2, 6],
			[3, 7]
		].forEach((row, sm) => {
			s += text(382, 158 + sm * 23, `SM ${sm}`, { s: 9 });
			row.forEach((b, t) => {
				s += label(416 + t * 84, 142 + sm * 23, 74, 18, `Blk ${b}`, {
					fill: b % 2 ? C.stone : C.tint,
					s: 8.5
				});
			});
		});
		return (
			s + note(360, 274, 'blocks execute in arbitrary order — never busy-wait on another block')
		);
	}
);

// B4 · SM Resource Partitioning & Occupancy Staircase (256-reg/warp rounding)
fig(
	'sm-occupancy-limits',
	290,
	'Register rounding in 256-register per warp units creates discrete occupancy drops as register count crosses boundaries',
	() => {
		let s = '';
		// Left: staircase plot
		const ax = 68,
			ay = 224,
			aw = 330,
			ah = 166;
		s += arrow(ax, ay, ax + aw, ay) + arrow(ax, ay, ax, ay - ah);
		s += text(ax + aw / 2, 252, 'registers / thread (block = 256, A100 65,536/SM)', { s: 9 });
		s += text(36, 46, 'occ %', { s: 9 });
		const pts = [
			[32, 100],
			[32, 75],
			[40, 75],
			[40, 62.5],
			[48, 62.5],
			[48, 50],
			[64, 50],
			[64, 37.5],
			[80, 37.5],
			[80, 25],
			[96, 25]
		];
		const px = (r) => ax + ((r - 16) / 90) * (aw - 20);
		const py = (o) => ay - (o / 100) * (ah - 18);
		let prev = [px(16), py(100)];
		pts.forEach(([r, o]) => {
			const cur = [px(r), py(o)];
			s += line(prev[0], prev[1], cur[0], cur[1], { c: C.red, w: 2 });
			prev = cur;
		});
		s += `<circle cx="${f(px(37))}" cy="${f(py(62.5))}" r="4.5" fill="${C.red}"/>`;
		s += note(275, 84, '37 regs rounds to 40 -> drops 1 block', { s: 14 });
		[32, 48, 64, 80].forEach((r) => (s += text(px(r), 237, String(r), { s: 8.5 })));
		[25, 50, 75, 100].forEach((o) => (s += text(ax - 14, py(o) + 3, `${o}`, { s: 8.5 })));

		// Right: SM register budget boxes
		s += box(434, 36, 258, 210, { fill: C.paper, w: 1.2 });
		s += text(563, 56, '65,536 SM Register Budget', { s: 10 });
		for (let b = 0; b < 5; b++) {
			s += label(452, 72 + b * 27, 222, 22, `Block ${b}: 8 warps x 256 x 40r`, {
				fill: C.tint,
				s: 8.5
			});
		}
		s += label(452, 207, 222, 24, 'unused remainder (< 1 block)', { hatch: true, s: 8.5 });
		return (
			s +
			note(360, 276, 'minimum over {maxBlocks, maxThreads, registers, sharedMem} sets residency')
		);
	}
);

// B5 · Host Async Command Queue & Pageable vs Pinned DMA
fig(
	'host-async-pinned-copy',
	270,
	'Pageable cudaMemcpy requires a CPU staging copy into pinned driver memory before DMA, whereas pinned buffers transfer directly',
	() => {
		let s = '';
		s += text(172, 26, 'Pageable host buffer (malloc / vector)', { s: 10.5 });
		s += label(30, 44, 90, 44, 'Pageable', { fill: C.paper, s: 9.5 });
		s += arrow(122, 66, 152, 66);
		s += label(154, 44, 100, 44, 'CPU staging', { fill: C.stone, s: 9.5 });
		s += arrow(256, 66, 286, 66);
		s += label(288, 44, 56, 44, 'DMA', { fill: C.tint, s: 9.5 });
		s += note(186, 112, 'CPU blocks copying to staging', { s: 13.5 });

		s += line(360, 20, 360, 228, { dash: '4 5', c: C.ink3 });

		s += text(540, 26, 'Pinned host buffer (cudaMallocHost)', { s: 10.5 });
		s += label(386, 44, 126, 44, 'Pinned RAM', { fill: C.tint, s: 9.5 });
		s += arrow(514, 66, 568, 66, { c: C.red, w: 1.8 });
		s += label(570, 44, 118, 44, 'Direct DMA -> GPU', { fill: C.red, s: 9.5 });
		s += note(536, 112, 'direct DMA; async overlaps kernels', { s: 13.5 });

		// Bottom strip: launch queue vs error check
		s += box(30, 146, 660, 76, { fill: C.paper, w: 1.1 });
		s += text(
			360,
			166,
			'Host Queue: launch<<<>>>() -> returns at once | cudaGetLastError() catches bad config | DeviceSync() surfaces async trap',
			{
				s: 8.8
			}
		);
		s += note(
			360,
			204,
			'cudaDeviceSynchronize() or Device->Host copy is the fence where host finally waits'
		);
		return (
			s +
			note(360, 254, 'pin long-lived transfer buffers, never over-pin so OS paging stays healthy')
		);
	}
);

/* ============================================================================
 * PART C · CONTROL FLOW
 * ============================================================================ */

// C1 · NVIDIA CUDA Guide Fig 7 + §3.2.2.1: Warp Divergence & Independent Thread Scheduling
fig(
	'warp-divergence-its',
	300,
	'Conditional branches serialize inactive masked lanes, while Volta+ Independent Thread Scheduling tracks a PC per thread',
	() => {
		let s = '';
		s += text(360, 24, 'if (cond) Path A; else Path B;   (warp of 32 lanes)', { s: 10.5 });
		const row = (y, name, fn) => {
			s += text(132, y + 18, name, { a: 'end', s: 9.5 });
			for (let i = 0; i < 16; i++) {
				const active = fn(i);
				s += box(148 + i * 33, y, 27, 26, {
					fill: active === true ? C.red : active === 'alt' ? C.tint : C.paper,
					hatch: active === false,
					w: 0.8
				});
			}
		};
		row(42, 'Pass 1 (Path A)', (i) => i % 2 === 0);
		row(80, 'Pass 2 (Path B)', (i) => (i % 2 === 1 ? 'alt' : false));
		row(118, 'Reconverge', () => true);

		// Bottom comparison: legacy single PC vs Volta+ ITS per-thread PC
		s += box(32, 166, 316, 92, { fill: C.paper, w: 1.1 });
		s += text(190, 186, 'Pre-Volta (CC < 7.0)', { s: 10 });
		s += label(50, 198, 280, 28, '1 shared PC + 1 active mask / warp', { fill: C.stone, s: 9 });
		s += note(190, 246, 'implicit lockstep across warp');

		s += box(372, 166, 316, 92, { fill: C.paper, w: 1.1 });
		s += text(530, 186, 'Volta+ ITS (CC >= 7.0)', { s: 10 });
		s += label(390, 198, 280, 28, '32 per-thread PCs + call stacks', { fill: C.tint, s: 9 });
		s += note(530, 246, 'call __syncwarp(mask) before shuffles', { s: 14.5 });
		return (
			s +
			note(360, 284, 'divergent time = time(A) + time(B); uniform warp conditions pay 0 overhead', {
				s: 15
			})
		);
	}
);

// C2 · NVIDIA §3.2.2.3 & §3.2.3: __syncthreads vs Split-Phase Arrive/Wait Barrier
fig(
	'barrier-split-arrive-wait',
	280,
	'Blocking syncthreads stalls fast warps, while split-phase cuda::barrier overlaps independent compute between arrive and wait',
	() => {
		let s = '';
		// Top: __syncthreads
		s += text(360, 24, 'Classic __syncthreads() — all threads freeze at one point', { s: 10.5 });
		s += text(96, 56, 'Warp 0 (fast)', { a: 'end', s: 9.5 });
		s += label(112, 38, 130, 26, 'work', { fill: C.tint, s: 9 });
		s += label(244, 38, 150, 26, 'idle wait', { hatch: true, s: 9 });
		s += label(402, 38, 150, 26, 'post-barrier', { fill: C.stone, s: 9 });

		s += text(96, 90, 'Warp 1 (slow)', { a: 'end', s: 9.5 });
		s += label(112, 72, 282, 26, 'work (hits DRAM miss)', { fill: C.tint, s: 9 });
		s += label(402, 72, 150, 26, 'post-barrier', { fill: C.stone, s: 9 });
		s += line(398, 34, 398, 102, { c: C.red, w: 2 });

		// Bottom: split-phase arrive / wait
		s += text(
			360,
			138,
			'Split-phase Async Barrier (CC 8.0+ cuda::barrier) — overlap arrive -> wait',
			{ s: 10.5 }
		);
		s += text(96, 172, 'Warp 0', { a: 'end', s: 9.5 });
		s += label(112, 154, 118, 26, 'produce', { fill: C.tint, s: 9 });
		s += label(232, 154, 160, 26, 'independent ALU!', { fill: C.red, s: 9 });
		s += label(402, 154, 150, 26, 'consume', { fill: C.stone, s: 9 });

		s += text(96, 206, 'Warp 1', { a: 'end', s: 9.5 });
		s += label(112, 188, 280, 26, 'produce (slow)', { fill: C.tint, s: 9 });
		s += label(402, 188, 150, 26, 'consume', { fill: C.stone, s: 9 });
		s += note(232, 232, 'arrive()');
		s += note(398, 232, 'wait()');
		return (
			s + note(360, 264, 'Cluster barriers (cluster.sync()) generalize this across blocks on a GPC')
		);
	}
);

// C3 · NVIDIA §3.2.2.2 & §4.9-4.10: Memory Consistency Scopes & Async Proxy
fig(
	'memory-scopes-proxies',
	290,
	'CUDA thread scopes control how far writes propagate (.cta L1, .gpu L2, .sys system) and proxies require async fences',
	() => {
		let s = '';
		s += box(30, 28, 206, 198, { fill: C.tint, w: 1.1 });
		s += text(133, 48, 'thread_scope_block (.cta)', { s: 9.5 });
		s += label(46, 62, 174, 40, 'SMEM + L1 Cache', { fill: C.paper, s: 9.5 });
		s += note(133, 128, 'visible to same Block only');
		s += label(46, 152, 174, 46, '__threadfence_block()', { fill: C.stone, s: 8.5 });

		s += box(256, 28, 208, 198, { fill: C.stone, w: 1.1 });
		s += text(360, 48, 'thread_scope_device (.gpu)', { s: 9.5 });
		s += label(272, 62, 176, 40, 'Chip-wide L2 Cache', { fill: C.paper, s: 9.5 });
		s += note(360, 128, 'visible to all SMs / Cluster');
		s += label(272, 152, 176, 46, '__threadfence()', { fill: C.red, s: 8.5 });

		s += box(484, 28, 206, 198, { fill: C.paper, w: 1.1 });
		s += text(587, 48, 'thread_scope_system (.sys)', { s: 9.5 });
		s += label(500, 62, 174, 40, 'L2 + Peer GPUs + CPU', { fill: C.tint, s: 9 });
		s += note(587, 128, 'required for host/peer flags');
		s += label(500, 152, 174, 46, '__threadfence_system()', { fill: C.stone, s: 8.5 });

		return (
			s +
			note(
				360,
				252,
				'Async engines (TMA / memcpy_async) use Async Proxy -> bridge via fence_proxy_async',
				{
					s: 14
				}
			) +
			note(360, 274, 'release atomic publishes writes at its scope; acquire atomic observes them', {
				s: 14.5
			})
		);
	}
);

/* ============================================================================
 * PART D · MEMORY PERFORMANCE
 * ============================================================================ */

// D1 · NVIDIA CUDA Guide Figs 10 & 11: Coalesced 32-Byte Sector Transactions
fig(
	'global-coalescing-sectors',
	310,
	'Contiguous warp loads fit in four 32-byte sectors (100% utilized), while offset or strided loads touch extra sectors and waste bandwidth',
	() => {
		let s = '';
		// Top case: Aligned Coalesced (4 sectors = 128B)
		s += text(40, 28, '1. Aligned contiguous (stride 1): 4 sectors = 128 B moved -> 100% useful', {
			a: 'start',
			s: 10
		});
		for (let sec = 0; sec < 6; sec++) {
			const sx = 40 + sec * 106;
			const lit = sec < 4;
			s += box(sx, 40, 98, 34, { fill: lit ? C.tint : C.paper, hatch: !lit, w: 1 });
			s += text(sx + 49, 61, lit ? `Sector ${sec} (32B)` : 'unused', { s: 8.5 });
		}

		// Middle case: Misaligned by 16B (5 sectors = 160B -> 80%)
		s += text(
			40,
			114,
			'2. Offset by +4 floats (+16 B): straddles 5 sectors = 160 B -> 80% useful',
			{
				a: 'start',
				s: 10
			}
		);
		s += box(40, 126, 48, 34, { hatch: true, w: 1 });
		s += label(88, 126, 376, 34, '128 B requested across Sectors 0..4', { fill: C.tint, s: 9 });
		s += box(464, 126, 76, 34, { hatch: true, w: 1 });
		s += note(626, 148, 'hatched = discarded', { s: 14 });

		// Bottom case: Strided access (stride 32 -> 32 sectors = 1024B -> 12.5%)
		s += text(40, 200, '3. Stride 32 floats (column read): 32 sectors = 1,024 B -> 12.5% useful', {
			a: 'start',
			s: 10
		});
		for (let sec = 0; sec < 8; sec++) {
			const sx = 40 + sec * 80;
			s += box(sx, 212, 72, 34, { hatch: true, w: 0.9 });
			s += `<rect x="${sx}" y="212" width="10" height="34" fill="${C.red}"/>`;
			s += box(sx, 212, 10, 34, { w: 0.7 });
		}
		return (
			s +
			note(360, 274, 'DRAM / L2 transfers 32-byte sectors (4 sectors = 128-byte cache line)') +
			note(360, 294, 'each red sliver (4 B) pulls an entire 32-byte sector into the SM')
		);
	}
);

// D2 · Roofline Model (HBM vs L2 Slopes + Scalar vs Tensor Core Ceilings)
fig(
	'roofline-model',
	310,
	'Log-log roofline showing HBM and L2 bandwidth slopes meeting FP32 scalar and Tensor Core compute ceilings',
	() => {
		const X = (ai) => 96 + (Math.log10(ai) + 1) * 142;
		const Y = (tf) => 222 - Math.log10(tf) * 48;
		let s = arrow(84, 248, 690, 248) + arrow(84, 248, 84, 26);
		s += text(390, 294, 'Arithmetic Intensity (FLOPs / DRAM Byte, log)', { s: 10, c: C.ink3 });
		s += text(92, 20, 'TFLOP/s (log)', { a: 'start', s: 10, c: C.ink3 });

		// FP32 Roof (19.5 TFLOPS, ridge 9.6) & Tensor Core Roof (312 TFLOPS, ridge 153)
		s += line(X(0.25), Y(0.5), X(9.6), Y(19.5), { w: 2 });
		s += line(X(9.6), Y(19.5), X(900), Y(19.5), { w: 2 });
		s += line(X(9.6), Y(19.5), X(153), Y(312), { c: C.red, w: 1.8, dash: '5 4' });
		s += line(X(153), Y(312), X(900), Y(312), { c: C.red, w: 2 });

		// Ridge vertical markers
		s += line(X(9.6), Y(19.5), X(9.6), 248, { dash: '3 4', c: C.ink3 });
		s += text(X(9.6), 266, '9.6');
		s += line(X(153), Y(312), X(153), 248, { dash: '3 4', c: C.ink3 });
		s += text(X(153), 266, '153');
		[0.25, 1, 64, 512].forEach((v) => (s += text(X(v), 266, String(v), { s: 9 })));

		const dot = (ai, tf, lbl, dy) =>
			`<circle cx="${f(X(ai))}" cy="${f(Y(tf))}" r="5.5" fill="${C.red}"/>` +
			text(X(ai), Y(tf) + dy, lbl, { s: 9.5 });

		s += dot(0.25, 0.5, 'ReLU (0.125)', -12);
		s += dot(2.0, 4.0, 'Naive GEMM', -12);
		s += dot(24, 19.5, 'Tiled FP32', 20);
		s += dot(280, 312, 'Tensor Core GEMM', -12);

		s += note(210, 128, 'slope = HBM BW (~2 TB/s)', { s: 14.5 });
		s += note(550, 184, 'FP32 roof (19.5)', { s: 14.5 });
		s += note(550, 74, 'FP16 TC roof (312)', { c: C.red, s: 14.5 });
		return s;
	}
);

// D3 · Scalar LD.E.32 vs float4 LD.E.128 & CC 8.0 LDGSTS
fig(
	'vectorized-float4-and-ldgsts',
	270,
	'float4 issues one 128-bit LD.E.128 instruction per four floats, while LDGSTS bypasses registers straight to shared memory',
	() => {
		let s = '';
		s += text(175, 24, 'Scalar (4 x LD.E.32)', { s: 10.5 });
		for (let i = 0; i < 4; i++) {
			s += label(38 + i * 70, 42, 62, 34, `f[${i}]`, { fill: C.stone, s: 9.5 });
			s += arrow(69 + i * 70, 78, 69 + i * 70, 112);
		}
		s += label(38, 116, 272, 34, '4 load instructions -> 4 regs', { fill: C.paper, s: 9.5 });

		s += line(352, 20, 352, 224, { dash: '4 5', c: C.ink3 });

		s += text(536, 24, 'Vectorized (1 x LD.E.128, float4)', { s: 10.5 });
		s += label(388, 42, 296, 34, 'float4  (16-byte aligned!)', { fill: C.tint, s: 10 });
		s += arrow(536, 78, 536, 112, { c: C.red, w: 1.8 });
		s += label(388, 116, 296, 34, '1 load instruction -> r0..r3', { fill: C.red, s: 9.5 });

		// Bottom bar: LDGSTS
		s += box(38, 174, 646, 56, { fill: C.paper, w: 1.1 });
		s += label(54, 186, 168, 32, 'Global Memory', { fill: C.stone, s: 9.5 });
		s += arrow(226, 202, 434, 202, { c: C.red, w: 1.8 });
		s += text(330, 194, 'LDGSTS (cuda::memcpy_async, CC 8.0+)', { s: 9 });
		s += note(330, 220, 'direct copy bypasses RF');
		s += label(438, 186, 228, 32, 'Shared Memory (no reg trip)', { fill: C.tint, s: 9.5 });
		return (
			s +
			note(
				360,
				254,
				'4x fewer load/issue instructions reduces scheduler pressure; unaligned float4 faults'
			)
		);
	}
);

// D4 · Double-Buffered Tiling Pipeline + TMA Descriptor (CC 9.0+)
fig(
	'shared-tiling-and-tma',
	290,
	'Double-buffered shared memory overlaps async stage k+1 copy with stage k math, and TMA offloads 2D address generation to hardware',
	() => {
		let s = '';
		s += text(360, 24, '2-Stage Double-Buffered cuda::pipeline (As[0]/Bs[0]  <->  As[1]/Bs[1])', {
			s: 10
		});
		// Timeline
		s += text(96, 62, 'Copy Engine', { a: 'end', s: 9.5 });
		[0, 1, 2, 3].forEach((k) => {
			s += label(112 + k * 142, 42, 134, 28, `Tile ${k} -> buf[${k % 2}]`, { fill: C.tint, s: 9 });
		});
		s += text(96, 108, 'FMA / Tensor', { a: 'end', s: 9.5 });
		[0, 1, 2].forEach((k) => {
			s += label(254 + k * 142, 88, 134, 28, `Math on buf[${k % 2}]`, { fill: C.red, s: 9 });
		});
		s += note(360, 138, 'copy latency of Tile k+1 hidden behind math of Tile k');

		// Hopper TMA box
		s += box(32, 158, 656, 98, { fill: C.paper, w: 1.2 });
		s += text(360, 178, 'Hopper+ TMA (Tensor Memory Accelerator, CC 9.0+)', { s: 10 });
		s += label(48, 194, 154, 42, '1 Elected Thread', { fill: C.stone, s: 9.5 });
		s += arrow(206, 215, 254, 215, { c: C.red, w: 1.6 });
		s += label(258, 194, 196, 42, 'CUtensorMap (2D-5D Box)', { fill: C.tint, s: 9 });
		s += arrow(458, 215, 506, 215, { c: C.red, w: 1.6 });
		s += label(510, 194, 162, 42, 'Swizzled SMEM + Barrier', { fill: C.paper, s: 9 });
		return (
			s +
			note(
				360,
				278,
				'only 1 thread per warp/CTA issues TMA; the rest compute while TMA tracks arrival bytes'
			)
		);
	}
);

// D5 · NVIDIA CUDA Guide Figs 13-16 & 48-50: 32 Banks, Column Conflict, Padding & Swizzle
fig(
	'shared-bank-conflicts-swizzle',
	320,
	'Shared memory has 32 4-byte banks: unpadded columns cause a 32-way conflict, while [32][33] padding or XOR swizzling gives zero conflicts',
	() => {
		let s = '';
		// Panel 1: [32][32] unpadded column -> 32-way
		s += text(124, 26, 'float s[32][32] · column c', { s: 10 });
		for (let r = 0; r < 5; r++) {
			for (let c = 0; c < 5; c++) {
				const bx = 42 + c * 32,
					by = 40 + r * 28;
				s += label(bx, by, 28, 24, `B${c}`, {
					fill: c === 2 ? C.red : C.paper,
					s: 8.5
				});
			}
		}
		s += note(124, 200, 's[lane][2] -> all 32 hit B2');
		s += note(124, 220, '32-way conflict (32x slower)', { c: C.red });

		// Panel 2: [32][33] padded -> shifted banks
		s += text(360, 26, 'float s[32][33] · +1 padding', { s: 10 });
		for (let r = 0; r < 5; r++) {
			for (let c = 0; c < 5; c++) {
				const bx = 278 + c * 32,
					by = 40 + r * 28;
				const bank = (c + r) % 32;
				s += label(bx, by, 28, 24, `B${bank}`, {
					fill: c === 2 ? C.tint : C.paper,
					s: 8.5
				});
			}
		}
		s += note(360, 200, 's[lane][2] -> B2, B3, B4...');
		s += note(360, 220, '0 conflicts (costs 1/32 SMEM)');

		// Panel 3: XOR swizzle (keeps 32-wide power-of-2 pitch for float4/TMA!)
		s += text(596, 26, 'XOR swizzle: col ^ row', { s: 10 });
		for (let r = 0; r < 5; r++) {
			for (let c = 0; c < 5; c++) {
				const bx = 514 + c * 32,
					by = 40 + r * 28;
				const physCol = c ^ r;
				s += label(bx, by, 28, 24, `B${physCol}`, {
					fill: c === 2 ? C.tint : C.paper,
					s: 8.5
				});
			}
		}
		s += note(596, 200, 'permutes cols across banks');
		s += note(596, 220, '0 conflicts + 16B aligned');

		return (
			s +
			note(
				360,
				290,
				'bank = (word_address) % 32; broadcast of 1 address to many lanes has 0 conflicts'
			)
		);
	}
);

// D6 · SM Private Registers, Interleaved Local Memory & Constant/Read-Only Caches
fig(
	'sm-caches-spill-constant',
	290,
	'Spilled registers and dynamic local arrays interleave words across threads in global DRAM, while constant cache broadcasts one word per cycle',
	() => {
		let s = '';
		// Top left: Register -> Local Interleave
		s += box(24, 24, 330, 214, { fill: C.paper, w: 1.2 });
		s += text(189, 44, 'Register Pressure -> Interleaved Local Memory', { s: 9.5 });
		s += label(44, 60, 290, 32, 'Registers (max 255/thread, ~1 cycle)', { fill: C.tint, s: 9 });
		s += arrow(189, 94, 189, 122);
		s += note(274, 112, 'spill / dyn idx');
		// Interleaved words diagram
		for (let t = 0; t < 4; t++) {
			s += label(44 + t * 72, 128, 66, 28, `T${t}.w0`, { fill: C.stone, s: 8.5 });
			s += label(44 + t * 72, 162, 66, 28, `T${t}.w1`, { fill: C.stone, s: 8.5 });
		}
		s += note(189, 218, 'interleaved by tid -> coalesced in L2/DRAM', { s: 13.5 });

		// Right: Constant & __ldg
		s += box(374, 24, 322, 214, { fill: C.paper, w: 1.2 });
		s += text(535, 44, 'Constant (64 KB) & Read-Only (__ldg)', { s: 9.5 });
		s += label(394, 64, 282, 34, 'all lanes read c[idx] (1 addr)', { fill: C.red, s: 9 });
		s += note(535, 116, '8 KB broadcast cache -> 1 cycle!');
		s += label(394, 134, 282, 34, 'lanes read c[tid] (32 addrs)', { hatch: true, s: 9 });
		s += note(535, 186, 'serializes 32 cycles — avoid!');
		s += label(394, 198, 282, 28, 'const T* __restrict__ -> Texture/RO path', {
			fill: C.tint,
			s: 8.5
		});
		return (
			s +
			note(
				360,
				270,
				'inspect real spill bytes and reg counts with nvcc --resource-usage / -Xptxas -v'
			)
		);
	}
);

/* ============================================================================
 * PART E · PARALLEL PATTERNS
 * ============================================================================ */

// E2 · Tree Reduction: Divergent Interleaved vs Conflict-Free Sequential + Warp Shuffle
fig(
	'tree-reduction-warps',
	290,
	'Sequential addressing removes divergence and bank conflicts in shared memory before finishing the last 32 items with register shuffles',
	() => {
		let s = '';
		s += text(174, 24, 'Interleaved (strided, divergent)', { s: 10 });
		for (let lvl = 0; lvl < 3; lvl++) {
			const stride = 1 << lvl;
			const y = 42 + lvl * 48;
			for (let i = 0; i < 8; i++) {
				const act = i % (stride * 2) === 0;
				s += label(34 + i * 36, y, 30, 26, String(i), {
					fill: act ? C.tint : C.paper,
					hatch: !act,
					s: 9
				});
				if (act && lvl < 2) s += arrow(49 + (i + stride * 2) * 36, y + 26, 49 + i * 36, y + 46);
			}
		}
		s += note(174, 200, 'threads 0,2,4,6 -> 0,4 -> bank conflicts!');

		s += line(360, 20, 360, 232, { dash: '4 5', c: C.ink3 });

		s += text(540, 24, 'Sequential (contiguous, conflict-free)', { s: 10 });
		for (let lvl = 0; lvl < 3; lvl++) {
			const half = 4 >> lvl;
			const y = 42 + lvl * 48;
			for (let i = 0; i < 8; i++) {
				const act = i < half;
				s += label(388 + i * 38, y, 32, 26, String(i), {
					fill: act ? C.red : C.paper,
					s: 9
				});
			}
		}
		s += label(388, 186, 300, 30, 'tid < 32 -> __shfl_down_sync (no sync!)', {
			fill: C.tint,
			s: 9
		});
		return (
			s +
			note(360, 266, 'first-add-during-load halves block launch count before the tree even starts')
		);
	}
);

// E4 · 2D Stencil / Convolution Halo Tile in Shared Memory
fig(
	'halo-tile-stencils',
	290,
	'Shared memory caches a padded input tile including the boundary halo apron so interior cells reuse neighbor loads',
	() => {
		let s = '';
		s += text(204, 26, 'Shared Memory Tile (B + 2R)^2', { s: 10.5 });
		const g = 28;
		for (let r = 0; r < 6; r++) {
			for (let c = 0; c < 6; c++) {
				const halo = r === 0 || r === 5 || c === 0 || c === 5;
				s += box(106 + c * g, 42 + r * g, g - 3, g - 3, {
					fill: halo ? C.stone : C.tint,
					hatch: halo,
					w: 0.9
				});
				if (!halo) {
					s += `<circle cx="${106 + c * g + 12}" cy="${42 + r * g + 12}" r="4.5" fill="${C.red}"/>`;
				}
			}
		}
		s += arrow(284, 126, 344, 126, { c: C.red, w: 1.6 });

		// Output tile
		s += box(352, 42, 326, 174, { fill: C.paper, w: 1.1 });
		s += text(515, 64, 'Output Tile (B x B valid centers)', { s: 10 });
		s += label(376, 82, 278, 34, 'Filter weights in 64 KB Constant Cache', { fill: C.tint, s: 9 });
		s += label(376, 126, 278, 34, 'Out-of-bounds apron clamped to 0.0f', { fill: C.stone, s: 9 });
		s += note(515, 192, 'reuse ~ (2R+1)^2 reads per element loaded');
		return (
			s +
			note(
				360,
				260,
				'every thread participates in loading tile + halo, then only interior threads write output'
			)
		);
	}
);

// E6 · Hillis-Steele vs Blelloch Scan + Decoupled Lookback
fig(
	'scan-blelloch-lookback',
	290,
	'Hillis-Steele runs in log N steps with O(N log N) adds; Blelloch uses up-sweep and down-sweep for O(N) work plus single-pass lookback',
	() => {
		let s = '';
		s += text(174, 24, 'Blelloch Up-Sweep + Down-Sweep · O(N)', { s: 10 });
		for (let i = 0; i < 8; i++)
			s += label(32 + i * 36, 44, 30, 24, `x${i}`, { fill: C.stone, s: 8.5 });
		s += label(70, 92, 224, 26, 'Up-sweep tree (log N steps)', { fill: C.tint, s: 9 });
		s += arrow(182, 120, 182, 144);
		s += label(70, 146, 224, 26, 'Set root = 0, Down-sweep tree', { fill: C.red, s: 9 });
		s += note(182, 200, 'offset idx + (idx >> 5) kills bank conflicts');

		s += line(360, 20, 360, 232, { dash: '4 5', c: C.ink3 });

		s += text(540, 24, 'Single-Pass Decoupled Lookback', { s: 10 });
		['Blk 0 (P)', 'Blk 1 (P)', 'Blk 2 (A)', 'Blk 3 (X)'].forEach((b, i) => {
			const x = 382 + i * 80;
			s += label(x, 58, 72, 36, b, { fill: i < 2 ? C.tint : i === 2 ? C.stone : C.paper, s: 8.5 });
			if (i > 0 && i < 3) s += arrow(x, 122, x - 44, 98, { c: C.red });
		});
		s += note(540, 152, 'A = block aggregate; P = inclusive prefix', { s: 14 });
		s += note(540, 174, 'block inspects predecessors back to first P', { s: 14 });
		s += label(404, 194, 272, 28, '1 global read + 1 write = 2 passes -> 1 pass!', {
			fill: C.tint,
			s: 8.5
		});
		return (
			s +
			note(360, 264, 'Hillis-Steele fits warp scans; Blelloch & lookback scale to whole grids', {
				s: 15
			})
		);
	}
);

// E7 · Matrix Multiplication Blocking Hierarchy
fig(
	'matmul-tile-hierarchy',
	300,
	'Three-level matrix multiply hierarchy maps Global GEMM into Shared block tiles and per-thread Register outer products or Tensor Cores',
	() => {
		let s = '';
		// Left: Global -> Block tile in C
		s += text(136, 26, 'Global Matrix C = A x B', { s: 10.5 });
		s += label(28, 44, 62, 130, 'A tile', { fill: C.stone, s: 9 });
		s += label(102, 44, 130, 52, 'B tile', { fill: C.stone, s: 9 });
		s += box(102, 106, 130, 68, { fill: C.paper, w: 1 });
		s += label(134, 120, 66, 40, 'C BMxBN', { fill: C.tint, s: 9 });

		s += arrow(238, 138, 280, 138);

		// Middle: Shared Memory Block Tile -> Thread Microtile
		s += box(284, 34, 196, 200, { fill: C.paper, w: 1.2 });
		s += text(382, 54, 'SMEM Tile (1 block)', { s: 10 });
		s += label(302, 70, 160, 34, 'As[BM][BK], Bs[BK][BN]', { fill: C.tint, s: 9 });
		s += arrow(382, 106, 382, 136);
		s += box(302, 140, 160, 76, { fill: C.red, w: 1.0 });
		s += text(382, 172, '1 Thread Register Tile', { c: C.paper, s: 9 });
		s += text(382, 194, 'TM x TN = 8x8 acc', { c: C.paper, s: 9 });

		s += arrow(486, 178, 524, 178);

		// Right: Tensor Core / Outer Product reuse
		s += box(528, 34, 168, 200, { fill: C.paper, w: 1.2 });
		s += text(612, 54, 'Arithmetic Intensity', { s: 10 });
		s += label(544, 72, 136, 34, 'Naive: ~0.25 FLOP/B', { fill: C.paper, s: 8.5 });
		s += label(544, 114, 136, 34, 'SMEM 32: ~16 FLOP/B', { fill: C.stone, s: 8.5 });
		s += label(544, 156, 136, 34, 'Reg 8x8: ~64 FLOP/B', { fill: C.tint, s: 8.5 });
		s += label(544, 196, 136, 28, 'MMA Tensor Cores', { fill: C.red, s: 8.5 });
		return (
			s +
			note(
				360,
				274,
				'register outer products slash SMEM read pressure from 128 B/cycle/SM bottleneck'
			)
		);
	}
);

// E9 · Sparse Matrix Representations: CSR vs ELL
fig(
	'sparse-csr-vs-ell',
	290,
	'CSR packs nonzeros tightly per row causing warp imbalance, whereas ELL pads rows to uniform width at the cost of wasted zeros',
	() => {
		let s = '';
		s += text(108, 26, '4x4 Sparse Matrix', { s: 10 });
		const mat = [
			[1, 0, 2, 0],
			[0, 3, 0, 0],
			[4, 5, 6, 7],
			[0, 0, 0, 8]
		];
		mat.forEach((row, r) =>
			row.forEach((v, c) => {
				s += label(44 + c * 32, 44 + r * 32, 28, 28, v ? String(v) : '.', {
					fill: v ? C.tint : C.paper,
					s: 9.5
				});
			})
		);

		// CSR arrays
		s += text(446, 26, 'CSR · compact, irregular row lengths', { s: 10 });
		s += text(254, 62, 'row_ptr', { a: 'end', s: 9 });
		[0, 2, 3, 7, 8].forEach(
			(v, i) => (s += label(266 + i * 38, 44, 34, 26, String(v), { fill: C.stone, s: 9 }))
		);
		s += text(254, 100, 'col_ind', { a: 'end', s: 9 });
		[0, 2, 1, 0, 1, 2, 3, 3].forEach(
			(v, i) => (s += label(266 + i * 38, 82, 34, 26, String(v), { fill: C.paper, s: 9 }))
		);
		s += text(254, 138, 'values', { a: 'end', s: 9 });
		[1, 2, 3, 4, 5, 6, 7, 8].forEach(
			(v, i) => (s += label(266 + i * 38, 120, 34, 26, String(v), { fill: C.tint, s: 9 }))
		);

		// ELL padded
		s += text(446, 174, 'ELL · coalesced columns, hatched zero padding', { s: 10 });
		const ell = [
			['1', '2', '', ''],
			['3', '', '', ''],
			['4', '5', '6', '7'],
			['8', '', '', '']
		];
		ell.forEach((row, r) =>
			row.forEach((v, c) => {
				s += label(266 + c * 48, 188 + r * 20, 42, 17, v, {
					fill: v ? C.tint : C.paper,
					hatch: !v,
					s: 8
				});
			})
		);
		s += note(580, 224, '1 skewed long row pads');
		s += note(580, 244, 'every short row -> waste!');
		return (
			s + note(360, 278, 'CSR uses warp-per-row for long rows; ELL prefers uniform degree per row')
		);
	}
);

/* ============================================================================
 * PART F · ADVANCED AND SYSTEMS
 * ============================================================================ */

// F1 · Warp Shuffle Butterfly & Ballot Mask
fig(
	'warp-shuffle-butterfly',
	280,
	'Warp shuffle intrinsics exchange values directly across lane registers via shfl_down and butterfly XOR without touching shared memory',
	() => {
		let s = '';
		s += text(360, 24, '__shfl_down_sync(0xffffffff, v, delta)  ·  register-to-register', {
			s: 10
		});
		for (let i = 0; i < 8; i++) {
			s += label(68 + i * 76, 46, 56, 30, `L${i}`, { fill: C.stone, s: 9.5 });
		}
		// Step delta=4
		for (let i = 0; i < 4; i++) {
			const xFrom = 96 + (i + 4) * 76;
			const xTo = 96 + i * 76;
			s += `<path d="M${xFrom} 78Q${(xFrom + xTo) / 2} 122 ${xTo} 138" fill="none" stroke="${C.red}" stroke-width="1.3"/>`;
			s += label(68 + i * 76, 138, 56, 30, `L${i}+L${i + 4}`, { fill: C.tint, s: 8.5 });
		}
		for (let i = 4; i < 8; i++) {
			s += label(68 + i * 76, 138, 56, 30, 'idle', { hatch: true, s: 8.5 });
		}
		s += note(
			360,
			198,
			'XOR butterfly (__shfl_xor_sync) lets all active lanes end with the full reduction'
		);
		s += label(
			88,
			214,
			544,
			30,
			'__ballot_sync(mask, pred)  ->  32-bit predicate mask (1 bit per lane)',
			{
				fill: C.paper,
				s: 9.5
			}
		);
		return (
			s +
			note(
				360,
				266,
				'on CC 7.0+ (ITS), always pass the exact active mask in *_sync so hardware waits on those lanes'
			)
		);
	}
);

// F2 · NVIDIA CUDA Guide Fig 17 & Figs 39-41: Multi-Stream Overlap + Hopper PDL
fig(
	'streams-overlap-and-pdl',
	310,
	'Multiple non-blocking streams overlap H2D copy, compute, and D2H copy engines, and Programmatic Dependent Launch overlaps kernel tails with the next preamble',
	() => {
		let s = '';
		s += text(
			360,
			22,
			'Chunked Multi-Stream Overlap (pinned host memory + cudaStreamNonBlocking)',
			{
				s: 10
			}
		);
		s += text(94, 56, 'H2D', { a: 'end', s: 9.5 });
		s += text(94, 92, 'Compute', { a: 'end', s: 9.5 });
		s += text(94, 128, 'D2H', { a: 'end', s: 9.5 });
		for (let k = 0; k < 4; k++) {
			const x = 110 + k * 102;
			s += label(x, 38, 96, 26, `H2D ${k}`, { fill: C.stone, s: 8.5 });
			s += label(x + 96, 74, 96, 26, `Kern ${k}`, { fill: C.tint, s: 8.5 });
			s += label(x + 192, 110, 96, 26, `D2H ${k}`, { fill: C.red, s: 8.5 });
		}
		// Bottom: PDL
		s += text(360, 168, 'Programmatic Dependent Launch (PDL · CC 9.0+)', { s: 10 });
		s += label(110, 184, 240, 32, 'Primary Kernel  |  tail flush', { fill: C.tint, s: 9 });
		s += arrow(270, 218, 270, 229, { c: C.red });
		s += note(256, 250, 'TriggerLaunchCompletion()', { a: 'end', s: 14 });
		s += label(270, 230, 310, 32, 'Secondary Preamble (concurrent)  |  Wait -> Read', {
			fill: C.red,
			s: 9
		});
		return (
			s +
			note(
				360,
				290,
				'legacy NULL stream forces implicit sync across default streams unless cudaStreamNonBlocking is set'
			)
		);
	}
);

// F3 · FlashAttention SRAM Tiling vs O(N^2) HBM Materialization
fig(
	'flashattention-sram-tiling',
	300,
	'Standard attention writes and re-reads the N by N score matrix in HBM, while FlashAttention keeps score tiles inside SM shared memory',
	() => {
		let s = '';
		s += text(174, 24, 'Standard Attention · O(N^2) HBM', { s: 10.5 });
		s += label(34, 42, 76, 36, 'Q, K', { fill: C.stone, s: 9 });
		s += arrow(112, 60, 140, 60);
		s += label(144, 42, 86, 36, 'S [N x N]', { fill: C.red, s: 9 });
		s += arrow(232, 60, 260, 60);
		s += label(264, 42, 62, 36, 'P [N^2]', { fill: C.red, s: 9 });
		s += box(74, 114, 224, 54, { hatch: true, w: 1.0 });
		s += text(186, 136, '2.1 GB+ HBM round-trips', { s: 9 });
		s += text(186, 156, 'for N = 16,384!', { c: C.red, s: 9 });
		s += note(174, 198, 'memory bandwidth bottlenecked');

		s += line(360, 20, 360, 244, { dash: '4 5', c: C.ink3 });

		s += text(540, 24, 'FlashAttention · SRAM Tiling + Online (m, d)', { s: 10 });
		s += box(386, 40, 306, 178, { fill: C.paper, w: 1.2 });
		s += text(539, 58, 'On-Chip SM Shared Memory (~80 KB)', { s: 9.5 });
		s += label(402, 72, 88, 34, 'Pin Qi tile', { fill: C.tint, s: 8.5 });
		s += label(502, 72, 174, 34, 'Stream Kj, Vj tiles', { fill: C.stone, s: 8.5 });
		s += label(402, 120, 274, 40, 'Sij in SRAM -> update running (m, d, Oi)', {
			fill: C.red,
			s: 8.8
		});
		s += label(402, 170, 274, 34, 'Write Oi once -> O(N) HBM!', { fill: C.tint, s: 9 });
		return (
			s +
			note(
				360,
				274,
				'exact math (no approximation); K and V re-reads often stay resident in shared L2 cache'
			)
		);
	}
);

// F4 · Ring AllReduce (Reduce-Scatter + All-Gather)
fig(
	'ring-allreduce-phases',
	290,
	'Ring AllReduce runs N-1 steps of Reduce-Scatter then N-1 steps of All-Gather so each GPU sends 2(p-1)/p D bytes independent of ring size',
	() => {
		let s = '';
		s += text(174, 24, 'Phase 1: Reduce-Scatter (p-1 steps)', { s: 10 });
		const nodes = [
			[90, 62],
			[258, 62],
			[258, 174],
			[90, 174]
		];
		nodes.forEach(
			([x, y], i) => (s += label(x - 36, y - 16, 72, 32, `GPU ${i} [${i}]`, { fill: C.tint, s: 9 }))
		);
		s += arrow(128, 62, 220, 62, { c: C.red }) + arrow(258, 80, 258, 156, { c: C.red });
		s += arrow(220, 174, 128, 174, { c: C.red }) + arrow(90, 156, 90, 80, { c: C.red });
		s += note(174, 122, 'send 1/p, add', { s: 14.5 });

		s += line(360, 20, 360, 234, { dash: '4 5', c: C.ink3 });

		s += text(540, 24, 'Phase 2: All-Gather (p-1 steps)', { s: 10 });
		const nodes2 = [
			[456, 62],
			[624, 62],
			[624, 174],
			[456, 174]
		];
		nodes2.forEach(
			([x, y], i) => (s += label(x - 36, y - 16, 72, 32, `GPU ${i} [all]`, { fill: C.red, s: 9 }))
		);
		s += arrow(494, 62, 586, 62) + arrow(624, 80, 624, 156);
		s += arrow(586, 174, 494, 174) + arrow(456, 156, 456, 80);
		s += note(540, 122, 'circulate shards', { s: 14.5 });
		return (
			s +
			note(
				360,
				266,
				'bytes per GPU = 2(p-1)/p D — constant as p scales; same call order avoids deadlock',
				{ s: 14.5 }
			)
		);
	}
);

// F7 · NVIDIA CUDA Guide Figs 21-38: CUDA Graphs & Conditional / Device Launch
fig(
	'cuda-graphs-and-pdl',
	300,
	'Stream launches incur repeated CPU driver gaps, whereas CUDA Graphs instantiate an entire DAG once with optional conditional and device tail nodes',
	() => {
		let s = '';
		// Top: Stream-by-stream launches with CPU gaps
		s += text(360, 24, 'Repeated Kernel Launches (each pays ~3-10 us host launch gap)', { s: 10 });
		for (let i = 0; i < 4; i++) {
			const x = 60 + i * 160;
			s += label(x, 42, 74, 28, `Kern ${i}`, { fill: C.stone, s: 9 });
			if (i < 3) s += label(x + 76, 42, 82, 28, 'launch gap', { hatch: true, s: 8 });
		}

		// Bottom: CUDA Graph Instantiate & Launch
		s += text(
			360,
			108,
			'CUDA Graph: Capture DAG -> Instantiate (cudaGraphExec_t) -> Launch < 1 us/node',
			{
				s: 10
			}
		);
		s += box(40, 124, 640, 128, { fill: C.paper, w: 1.2 });
		s += label(60, 166, 94, 40, 'K0 (root)', { fill: C.tint, s: 9 });
		s += arrow(156, 178, 198, 156) + arrow(156, 194, 198, 214);
		s += label(202, 136, 104, 34, 'Memcpy H2D', { fill: C.stone, s: 8.5 });
		s += label(202, 198, 104, 34, 'IF / WHILE node', { fill: C.tint, s: 8.5 });
		s += arrow(308, 153, 354, 176) + arrow(308, 215, 354, 192);
		s += label(358, 166, 118, 40, 'Alloc + Kernel', { fill: C.red, s: 9 });
		s += arrow(478, 186, 520, 186);
		s += label(524, 166, 138, 40, 'Free + TailLaunch', { fill: C.stone, s: 8.5 });
		return (
			s +
			note(
				360,
				278,
				'graphs cut launch tax without changing memory traffic; memory nodes reuse virtual/physical pools'
			)
		);
	}
);

// F8 · Floating-Point Formats & FMA Single Rounding (NVIDIA §5.5)
fig(
	'fp-formats-and-fma',
	300,
	'Bit layouts across FP32, TF32, FP16, BF16, FP8 E4M3, and FP8 E5M2 plus single-rounding FMA versus double-rounding mul+add',
	() => {
		let s = '';
		const fmts = [
			['FP32 (32b)', 1, 8, 23, 'u = 6e-8, max 3.4e38'],
			['TF32 (19b)', 1, 8, 10, 'u = 5e-4, tensor input'],
			['FP16 (16b)', 1, 5, 10, 'u = 5e-4, max 65,504!'],
			['BF16 (16b)', 1, 8, 7, 'u = 4e-3, FP32 range'],
			['E4M3 (8b)', 1, 4, 3, 'max 448'],
			['E5M2 (8b)', 1, 5, 2, 'max 57,344']
		];
		fmts.forEach(([name, , ex, ma, noteTxt], r) => {
			const y = 26 + r * 32;
			s += text(122, y + 15, name, { a: 'end', s: 9 });
			s += label(134, y, 22, 22, 'S', { fill: C.stone, s: 8.5 });
			s += label(158, y, ex * 13, 22, `E(${ex})`, { fill: C.red, s: 8.5 });
			s += label(160 + ex * 13, y, Math.max(44, ma * 10), 22, `M(${ma})`, {
				fill: C.tint,
				s: 8.5
			});
			s += note(530, y + 15, noteTxt, { a: 'start' });
		});

		s += box(34, 226, 652, 46, { fill: C.paper, w: 1.1 });
		s += text(
			360,
			246,
			'FMA: fmaf(a, b, c) rounds a*b+c ONCE at full intermediate precision; a*b + c rounds TWICE!',
			{
				s: 8.8
			}
		);
		s += note(
			360,
			265,
			'exponent bits set dynamic range; mantissa bits set precision (accumulators stay FP32)',
			{ s: 14 }
		);
		return s;
	}
);

// F9 · Multi-GPU Topologies & NVIDIA CUDA Guide Fig 52 Virtual Memory Management
fig(
	'multi-gpu-nvlink-vmm',
	300,
	'NVLink and NVSwitch enable direct GPU-to-GPU P2P transfers bypassing host PCIe bottlenecks, while VMM decouples virtual addresses from physical allocations',
	() => {
		let s = '';
		s += text(174, 24, 'Peer-to-Peer: NVLink vs Host PCIe', { s: 10 });
		s += label(28, 48, 82, 42, 'GPU 0', { fill: C.tint, s: 9.5 });
		s += biarrow(114, 69, 234, 69, { c: C.red, w: 1.8 });
		s += note(174, 56, 'NVLink P2P', { s: 13.5, c: C.red });
		s += label(238, 48, 82, 42, 'GPU 1', { fill: C.tint, s: 9.5 });
		s += path('M69 92Q174 148 279 92', { dash: '4 4', c: C.ink3 });
		s += note(174, 134, 'no P2P? staged through CPU Host RAM', { s: 14 });
		s += label(44, 166, 260, 44, 'cudaDeviceEnablePeerAccess(peer, 0)', { fill: C.stone, s: 8.5 });

		s += line(360, 20, 360, 238, { dash: '4 5', c: C.ink3 });

		s += text(540, 24, 'VMM (cuMemMap) & EGM · CUDA Guide Fig 52', { s: 9.5 });
		s += label(392, 48, 296, 34, 'Contiguous VA Range (cuMemAddressReserve)', {
			fill: C.paper,
			s: 8.5
		});
		s += arrow(454, 84, 454, 130) + arrow(540, 84, 540, 130) + arrow(626, 84, 626, 130);
		s += label(392, 134, 90, 38, 'Handle A (0)', { fill: C.tint, s: 8 });
		s += label(494, 134, 90, 38, 'Handle B (1)', { fill: C.stone, s: 8 });
		s += label(596, 134, 92, 38, 'EGM CPU RAM', { fill: C.paper, s: 8 });
		s += note(540, 204, 'grow buffers without cudaMemcpy reallocation!', { s: 14 });
		return (
			s +
			note(360, 274, 'EGM lets GPUs access peer CPU RAM coherently over NVLink-NVSwitch', {
				s: 14.5
			})
		);
	}
);

// F10 · LLM Prefill vs Decode & Paged KV Cache
fig(
	'paged-kv-and-decode',
	290,
	'Prefill runs compute-bound over P prompt tokens while decode reads the whole KV cache per token; PagedAttention maps logical tokens to fixed blocks',
	() => {
		let s = '';
		s += text(174, 24, 'Prefill vs Decode GPU Regime', { s: 10.5 });
		s += label(30, 44, 288, 44, 'Prefill (P tokens): High AI -> Compute-bound', {
			fill: C.red,
			s: 9
		});
		s += label(30, 102, 288, 44, 'Decode (1 token): Reads entire KV -> HBM-bound', {
			fill: C.tint,
			s: 9
		});
		s += note(174, 174, 'each step appends 2*L*H_kv*d bytes', { s: 14.5 });
		s += label(30, 194, 288, 34, 'Batching shares weights, NOT KV cache', {
			fill: C.stone,
			s: 8.8
		});

		s += line(352, 20, 352, 244, { dash: '4 5', c: C.ink3 });

		s += text(536, 24, 'Paged KV Cache (no contiguous waste)', { s: 10 });
		s += label(376, 52, 114, 34, 'Seq A -> [0, 3]', { fill: C.tint, s: 8.8 });
		s += label(376, 110, 114, 34, 'Seq B -> [1]', { fill: C.stone, s: 8.8 });
		s +=
			arrow(492, 65, 534, 65) +
			path('M492 52Q575 26 654 44', { c: C.ink }) +
			path('M646 43L654 44L650 37', { c: C.ink });
		s += arrow(492, 126, 534, 126);
		[
			['0: A', C.tint],
			['3: A', C.tint],
			['1: B', C.stone],
			['2: free', C.paper]
		].forEach(([txt, fill], i) => {
			s += label(536 + (i % 2) * 82, 46 + Math.floor(i / 2) * 56, 74, 42, txt, {
				fill,
				dash: txt.includes('free') ? '4 4' : undefined,
				s: 9
			});
		});
		s += note(536, 178, 'waste bounded to < 1 block per request', { s: 14.5 });
		s += label(376, 194, 314, 34, 'Speculative decode: draft K, verify 1 pass', {
			fill: C.paper,
			s: 8.8
		});
		return (
			s +
			note(
				360,
				274,
				'PagedAttention eliminates fragmentation; GQA & FP8 KV shrink decode bandwidth',
				{ s: 15 }
			)
		);
	}
);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [name, { h, alt, body }] of Object.entries(FIGS)) {
	writeFileSync(join(OUT, `${name}.svg`), plate(name, h, alt, body));
}
console.log(JSON.stringify({ figures: Object.keys(FIGS).length, out: OUT }));
