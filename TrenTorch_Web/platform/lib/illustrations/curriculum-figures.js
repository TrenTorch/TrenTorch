/* eslint-disable */
// @ts-nocheck -- plain-JS plates in the same pen-and-ink style as ./illustrations.js (typed through ./index.ts)
/* Curriculum figures added after the prototype library: thin ink strokes, a faint grid, Torch red as the
   only accent, serif-italic notes, mono labels. Colours are the library's default hexes, so the global
   repaint rules recolour them in dark mode. Colour changes in SMIL animate `class` (ds-o / ds-r / ds-m,
   defined in styles/tt/tokens.css), never `fill`. */
const C = {
	ink: '#171820',
	ink2: '#4A4B55',
	ink3: '#8A8780',
	red: '#D11F1F',
	peri: '#F8DADA',
	paper: '#FBF9F5',
	grid: '#E9E3D8'
};
const SERIF = "'Instrument Serif', 'Times New Roman', serif";
const MONO = "'Geist Mono', ui-monospace, monospace";
const f = (n) => +n.toFixed(2);

const svg = (name, w, h, label, body) =>
	`<svg xmlns="http://www.w3.org/2000/svg" class="ill ill-${name}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>`;
const grid = (id, w, h, step = 24, op = 0.7) =>
	`<defs><pattern id="g-${id}" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><path d="M${step} 0H0V${step}" fill="none" stroke="${C.grid}" stroke-width="1"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#g-${id})" opacity="${op}"/>`;
const t = (x, y, s, o = {}) =>
	`<text x="${f(x)}" y="${f(y)}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''} font-family="${o.serif ? SERIF : MONO}"${o.serif ? ' font-style="italic"' : ''} font-size="${o.size || (o.serif ? 17 : 9)}" fill="${o.fill || (o.serif ? C.ink : C.ink2)}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.extra ? ' ' + o.extra : ''}>${s}</text>`;
const path = (d, o = {}) =>
	`<path d="${d}" fill="none" stroke="${o.c || C.ink}" stroke-width="${o.w || 1.1}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op ? ` opacity="${o.op}"` : ''} stroke-linecap="round" stroke-linejoin="round"${o.extra ? ' ' + o.extra : ''}/>`;
const box = (x, y, w, h, o = {}) =>
	`<rect x="${x}" y="${y}" width="${w}" height="${h}"${o.r ? ` rx="${o.r}"` : ''} fill="${o.fill || C.paper}" stroke="${o.c || C.ink}" stroke-width="${o.w || 1}"${o.extra ? ' ' + o.extra : ''}/>`;
// show the child only inside [a, b] of the loop (fractions of dur); `hold` keeps it up to the end
const only = (a, b, dur) =>
	`<animate attributeName="opacity" calcMode="discrete" values="0;0;1;1;0;0" keyTimes="0;${a};${f(a + 0.001)};${b};${f(b + 0.001)};1" dur="${dur}s" repeatCount="indefinite"/>`;
const arrow = (x, y, dir = 1, c = C.ink) =>
	`<path d="M${x - 5 * dir} ${y - 4}L${x} ${y}L${x - 5 * dir} ${y + 4}" fill="none" stroke="${c}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>`;

/* ----------------------------------------------------------------------------- Reinforcement learning */
function rlRocket() {
	const W = 960,
		H = 420,
		DUR = 16;
	let b = grid('rlr', W, H);
	b += t(40, 36, 'REINFORCEMENT LEARNING · A ROCKET LEARNS TO LAND', { size: 10, ls: '.08em' });

	// ---- sky panel
	b += box(40, 54, 580, 330, { c: C.ink3, w: 0.8 });
	b += t(56, 76, 'EPISODES', { ls: '.08em', fill: C.ink3 });
	// ground, pad, hatch
	b += path('M40 336H620', { w: 1.3 });
	for (let x = 56; x < 620; x += 22) b += path(`M${x} 336l-8 12`, { w: 0.8, op: 0.45 });
	b += box(474, 332, 92, 5, { fill: C.red, c: C.red, w: 1 });
	b += t(520, 366, 'LANDING PAD', { anchor: 'middle', fill: C.red, ls: '.06em' });
	// start marker
	b +=
		`<circle cx="110" cy="110" r="3.5" fill="${C.ink}"/>` +
		t(58, 106, 'start', { serif: true, size: 15, fill: C.ink2 });

	// failed episodes (faint) and the successful one (bold)
	const fails = [
		{
			d: 'M110 110C200 92 300 130 332 204S306 300 312 330',
			end: [312, 332],
			note: 'ep 1 · crash',
			nx: 322,
			ny: 350
		},
		{
			d: 'M110 110C250 98 430 70 540 150S600 262 590 330',
			end: [590, 332],
			note: 'ep 2 · overshoot',
			nx: 590,
			ny: 350,
			na: 'middle'
		},
		{
			d: 'M110 110C170 170 232 240 258 330',
			end: [258, 332],
			note: 'ep 3 · too fast',
			nx: 200,
			ny: 350
		}
	];
	const win = 'M110 110C214 66 372 112 446 206S520 292 520 318';
	for (const e of fails) {
		b += path(e.d, { c: C.ink3, w: 1.2, dash: '4 5', op: 0.8 });
		const [ex, ey] = e.end;
		b += path(`M${ex - 5} ${ey - 5}l10 10m0 -10l-10 10`, { c: C.ink3, w: 1.2 });
		b += t(e.nx, e.ny, e.note, { size: 8.5, fill: C.ink3, anchor: e.na || 'middle' });
	}
	b += path(win, { c: C.red, w: 2.6 });
	b += t(430, 120, 'episode 184: it lands', { serif: true, size: 17, fill: C.red });

	// the lander drawn around the origin, flown along each path in its own slot of the loop
	const lander = (c) =>
		`<path d="M0 -17L7 -6 6 6H-6L-7 -6z" fill="${C.paper}" stroke="${c}" stroke-width="1.3"/><path d="M-6 6l-6 8m12-8 6 8M-14 14h-4m20 0h4" fill="none" stroke="${c}" stroke-width="1.2" stroke-linecap="round"/><circle cx="0" cy="-5" r="2.4" fill="${C.peri}" stroke="${c}" stroke-width=".8"/>`;
	const flames = (op) =>
		`<path d="M-3 8l-2 7m5-7 0 9m3-9 2 7" fill="none" stroke="${C.red}" stroke-width="1.5" stroke-linecap="round"${op}/>`;
	const slots = [
		[0, 0.17],
		[0.17, 0.34],
		[0.34, 0.51],
		[0.51, 0.74]
	];
	const paths = [...fails.map((e) => e.d), win];
	paths.forEach((d, i) => {
		const [a, z] = slots[i];
		const win_ = i === 3;
		const kp = `0;0;1;1`,
			kt = `0;${a};${z};1`;
		const vis = win_
			? `<animate attributeName="opacity" calcMode="discrete" values="0;0;1;1" keyTimes="0;${a};${f(a + 0.01)};1" dur="${DUR}s" repeatCount="indefinite"/>`
			: only(a, f(z + 0.02), DUR);
		b += `<g opacity="0">${vis}<g>${lander(win_ ? C.ink : C.ink3)}${flames(win_ ? '' : ' opacity=".5"')}<animateMotion path="${d}" dur="${DUR}s" repeatCount="indefinite" calcMode="linear" keyPoints="${kp}" keyTimes="${kt}"/></g></g>`;
	});
	// episode counter, one readout per slot
	const reads = [
		['EPISODE 001', 'reward −1.00 · crashed'],
		['EPISODE 047', 'reward −0.62 · overshot'],
		['EPISODE 119', 'reward −0.31 · too fast'],
		['EPISODE 184', 'reward +0.94 · landed']
	];
	reads.forEach(([ep, r], i) => {
		const [a, z] = slots[i];
		const end = i === 3 ? 1 : z;
		b += `<g opacity="0">${i === 3 ? `<animate attributeName="opacity" calcMode="discrete" values="0;0;1;1" keyTimes="0;${a};${f(a + 0.01)};1" dur="${DUR}s" repeatCount="indefinite"/>` : only(a, end, DUR)}${t(604, 76, ep, { anchor: 'end', fill: i === 3 ? C.red : C.ink, ls: '.06em' })}${t(604, 90, r, { anchor: 'end', size: 8.5, fill: i === 3 ? C.red : C.ink3 })}</g>`;
	});

	// ---- reward curve
	b += box(650, 54, 270, 138, { c: C.ink3, w: 0.8 });
	b += t(664, 76, 'REWARD / EPISODE', { ls: '.08em', fill: C.ink3 });
	b += path('M668 168H904M668 168V88', { w: 0.8, op: 0.5 });
	b += path('M668 128H904', { w: 0.6, op: 0.35, dash: '2 4' });
	b += t(904, 124, '0', { size: 8, anchor: 'end', fill: C.ink3 });
	const curve = 'M670 162C700 160 716 150 736 152S772 140 790 126 826 108 846 100 884 92 902 90';
	b += path(curve, {
		c: C.red,
		w: 1.9,
		extra: 'pathLength="1" stroke-dasharray="1" stroke-dashoffset="0"'
	}).replace(
		'/>',
		`><animate attributeName="stroke-dashoffset" values="1;0;0" keyTimes="0;.74;1" dur="${DUR}s" repeatCount="indefinite"/></path>`
	);
	b += `<circle r="3.6" fill="${C.red}"><animateMotion path="${curve}" dur="${DUR}s" repeatCount="indefinite" calcMode="linear" keyPoints="0;1;1" keyTimes="0;.74;1"/></circle>`;
	b +=
		t(664, 184, 'episodes', { serif: true, size: 13, fill: C.ink3 }) +
		t(904, 184, 'learning', { serif: true, size: 13, fill: C.ink3, anchor: 'end' });

	// ---- agent-environment loop
	b += box(650, 208, 270, 176, { c: C.ink3, w: 0.8 });
	b += t(664, 230, 'THE LOOP', { ls: '.08em', fill: C.ink3 });
	b += box(700, 242, 170, 34, { c: C.ink });
	b += t(785, 263, 'AGENT · policy π', { anchor: 'middle', fill: C.ink });
	b += box(700, 336, 170, 34, { c: C.ink });
	b += t(785, 357, 'ENVIRONMENT · physics', { anchor: 'middle', fill: C.ink });
	// action: agent -> environment (left side), state + reward: environment -> agent (right side)
	b +=
		path('M722 276V336') +
		`<path d="M718 330L722 336L726 330" fill="none" stroke="${C.ink}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>`;
	b +=
		path('M848 336V276') +
		`<path d="M844 282L848 276L852 282" fill="none" stroke="${C.ink}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>`;
	b +=
		t(732, 300, 'action', { serif: true, size: 14, fill: C.ink }) +
		t(732, 316, 'a = thrust', { size: 8, fill: C.ink3 });
	b +=
		t(838, 297, 'state sₜ', { serif: true, size: 14, anchor: 'end', fill: C.ink }) +
		t(838, 312, 'reward rₜ', { serif: true, size: 14, anchor: 'end', fill: C.red });
	b += `<circle r="4" fill="${C.red}" stroke="${C.paper}" stroke-width="1.5"><animateMotion path="M722 276V336H848V276H722" dur="3.2s" repeatCount="indefinite"/></circle>`;
	return svg(
		'rl-rocket',
		W,
		H,
		'A rocket learning to land: three faint failed episode trajectories and one bold successful descent onto a landing pad, beside a reward curve that rises over episodes and the agent and environment loop of state, action and reward',
		b
	);
}

/* ----------------------------------------------------------------------------- Production & reliability */
function prodPipeline() {
	const W = 960,
		H = 420,
		DUR = 12;
	let b = grid('prod', W, H);
	b += t(40, 36, 'PRODUCTION · SERVING PIPELINE, WATCHED', { size: 10, ls: '.08em' });

	// ---- top row: request -> router -> replicas -> monitor -> alert
	const lbl = (x, y, w, title, sub, c = C.ink) =>
		box(x, y, w, 100, { c }) +
		t(x + w / 2, y + 44, title, { anchor: 'middle', fill: c, ls: '.06em' }) +
		t(x + w / 2, y + 66, sub, { serif: true, size: 15, anchor: 'middle', fill: C.ink2 });
	b += lbl(40, 70, 110, 'REQUESTS', 'users, jobs');
	b += lbl(190, 70, 100, 'ROUTER', '95 / 5 split');
	// replica block
	b += box(330, 62, 260, 116, { c: C.ink });
	const chips = [
		['replica-a · v1.4 · stable', 76, false],
		['replica-b · v1.4 · stable', 108, false],
		['replica-c · v1.5 · canary', 140, true]
	];
	chips.forEach(([label, y, canary], i) => {
		b += box(344, y, 232, 26, {
			r: 2,
			c: canary ? C.red : C.ink3,
			fill: canary ? C.peri : C.paper,
			w: canary ? 1.2 : 0.9
		});
		b += `<circle cx="358" cy="${y + 13}" r="4" fill="${C.paper}" stroke="${canary ? C.red : C.ink3}" stroke-width="1" class="ds-o"><animate attributeName="class" values="ds-o;ds-m;ds-o" keyTimes="0;.5;1" dur="${i + 2}s" calcMode="discrete" repeatCount="indefinite"/></circle>`;
		b += t(372, y + 17, label, { size: 9, fill: canary ? C.red : C.ink });
	});
	b += lbl(640, 70, 110, 'MONITOR', 'metrics, logs');
	b += box(800, 70, 120, 100, { c: C.ink3 });
	b += t(860, 114, 'ALERTS', { anchor: 'middle', ls: '.06em', fill: C.ink });
	b += t(860, 136, 'on-call paged', { serif: true, size: 15, anchor: 'middle', fill: C.ink2 });
	// arrows
	b += path('M150 120H190') + arrow(190, 120) + path('M290 120H330') + arrow(330, 120);
	b += path('M590 120H640') + arrow(640, 120) + path('M750 120H800') + arrow(800, 120);
	// packets: most go to a stable replica, a few to the canary
	b += `<circle r="4" fill="${C.ink}" stroke="${C.paper}" stroke-width="1.5"><animateMotion path="M150 120H310L344 89" dur="2.4s" repeatCount="indefinite"/></circle>`;
	b += `<circle r="4" fill="${C.ink}" stroke="${C.paper}" stroke-width="1.5"><animateMotion path="M150 120H310L344 121" dur="2.4s" begin="0.8s" repeatCount="indefinite"/></circle>`;
	b += `<circle r="4" fill="${C.red}" stroke="${C.paper}" stroke-width="1.5"><animateMotion path="M150 120H310L344 153" dur="2.4s" begin="1.6s" repeatCount="indefinite"/></circle>`;
	b += `<circle r="3.5" fill="${C.red}"><animateMotion path="M590 120H640" dur="1.2s" repeatCount="indefinite"/></circle>`;
	b += t(460, 198, 'A new version takes a few percent of traffic first', {
		serif: true,
		size: 15,
		anchor: 'middle',
		fill: C.ink2
	});

	// ---- latency panel
	const py = 222,
		ph = 170;
	b += box(40, py, 290, ph, { c: C.ink3, w: 0.8 });
	b += t(54, py + 22, 'P95 LATENCY', { ls: '.08em', fill: C.ink3 });
	b += `<g>${t(316, py + 24, '148 ms', { serif: true, size: 22, anchor: 'end', fill: C.ink, extra: '' })}<animate attributeName="opacity" calcMode="discrete" values="1;1;0;0;1" keyTimes="0;.4;.41;.64;.65" dur="${DUR}s" repeatCount="indefinite"/></g>`;
	b += `<g opacity="0">${t(316, py + 24, '171 ms', { serif: true, size: 22, anchor: 'end', fill: C.red })}<animate attributeName="opacity" calcMode="discrete" values="0;0;1;1;0;0" keyTimes="0;.4;.41;.64;.65;1" dur="${DUR}s" repeatCount="indefinite"/></g>`;
	b += path(`M58 ${py + ph - 24}H316M58 ${py + ph - 24}V${py + 54}`, { w: 0.8, op: 0.5 });
	b +=
		path(`M58 ${py + 86}H316`, { c: C.red, w: 1, dash: '4 5' }) +
		t(314, py + 80, 'SLO 200 ms', { size: 8, anchor: 'end', fill: C.red });
	const lat = [
		[60, 128],
		[84, 124],
		[108, 130],
		[132, 120],
		[156, 126],
		[180, 112],
		[204, 124],
		[228, 118],
		[252, 128],
		[276, 120],
		[300, 126],
		[314, 122]
	].map(([x, y]) => [x, py + y + 8]);
	const latD = 'M' + lat.map((p) => p.join(' ')).join('L');
	b += path(latD, { c: C.ink, w: 1.5 });
	b += `<circle r="3.6" fill="${C.red}"><animateMotion path="${latD}" dur="${DUR / 2}s" repeatCount="indefinite"/></circle>`;
	b +=
		t(58, py + ph - 8, '60 min ago', { serif: true, size: 13, fill: C.ink3 }) +
		t(316, py + ph - 8, 'now', { serif: true, size: 13, anchor: 'end', fill: C.ink3 });

	// ---- canary rollout panel
	b += box(350, py, 270, ph, { c: C.ink3, w: 0.8 });
	b += t(364, py + 22, 'CANARY ROLLOUT', { ls: '.08em', fill: C.ink3 });
	const tx = 370,
		tw = 232,
		ty = py + 64;
	b += box(tx, ty, tw, 16, { c: C.ink3, w: 0.9 });
	b += `<rect x="${tx}" y="${ty}" width="0" height="16" fill="${C.red}"><animate attributeName="width" values="0;${tw * 0.05};${tw * 0.25};${tw * 0.5};${tw};${tw}" keyTimes="0;.14;.34;.54;.74;1" calcMode="discrete" dur="${DUR}s" repeatCount="indefinite"/></rect>`;
	[
		['5%', 0.05],
		['25%', 0.25],
		['50%', 0.5],
		['100%', 1]
	].forEach(([s, p]) => {
		const x = tx + tw * p;
		b += path(`M${x} ${ty + 16}v7`, { c: C.ink3, w: 0.9 });
		b += t(x, ty + 36, s, { anchor: p === 1 ? 'end' : 'middle', size: 8.5, fill: C.ink2 });
	});
	b += t(tx, ty - 12, 'traffic on v1.5', { serif: true, size: 15, fill: C.ink2 });
	b += path(`M${tx} ${py + 134}H${tx + tw}`, { c: C.ink3, w: 0.6, op: 0.4 });
	b += t(tx, py + 150, 'gate: error rate < 0.1%', { size: 8.5, fill: C.ink2 });
	b += `<g>${t(tx + tw, py + 150, 'PASS', { size: 8.5, anchor: 'end', fill: C.red, ls: '.06em' })}<animate attributeName="opacity" calcMode="discrete" values="0;0;1;1" keyTimes="0;.14;.15;1" dur="${DUR}s" repeatCount="indefinite"/></g>`;

	// ---- drift panel
	b += box(640, py, 280, ph, { c: C.ink3, w: 0.8 });
	b += t(654, py + 22, 'INPUT DRIFT', { ls: '.08em', fill: C.ink3 });
	b += `<circle cx="898" cy="${py + 18}" r="5.5" class="ds-o" fill="${C.paper}" stroke="${C.red}" stroke-width="1.2"><animate attributeName="class" values="ds-o;ds-o;ds-m;ds-m;ds-o" keyTimes="0;.4;.41;.64;.65" calcMode="discrete" dur="${DUR}s" repeatCount="indefinite"/></circle>`;
	const base = py + 118,
		bars = [6, 14, 28, 46, 58, 46, 28, 14, 7, 3],
		shift = [2, 4, 8, 14, 26, 42, 56, 44, 24, 8];
	bars.forEach((h, i) => {
		const x = 662 + i * 24;
		b += `<rect x="${x}" y="${base - h}" width="20" height="${h}" fill="none" stroke="${C.ink3}" stroke-width="1"/>`;
		const s = shift[i];
		b += `<rect x="${x + 4}" y="${base - h}" width="12" height="${h}" fill="${C.red}" opacity=".8"><animate attributeName="height" values="${h};${h};${s};${s};${h}" keyTimes="0;.4;.41;.64;.65;1" dur="${DUR}s" calcMode="discrete" repeatCount="indefinite"/><animate attributeName="y" values="${base - h};${base - h};${base - s};${base - s};${base - h}" keyTimes="0;.4;.41;.64;.65;1" dur="${DUR}s" calcMode="discrete" repeatCount="indefinite"/></rect>`;
	});
	b += path(`M658 ${base}H904`, { w: 0.9, op: 0.6 });
	b +=
		`<rect x="662" y="${py + 133}" width="8" height="8" fill="none" stroke="${C.ink3}" stroke-width="1"/>` +
		t(676, py + 141, 'training', { serif: true, size: 13, fill: C.ink3 });
	b +=
		`<rect x="748" y="${py + 133}" width="8" height="8" fill="${C.red}" opacity=".8"/>` +
		t(762, py + 141, 'live traffic', { serif: true, size: 13, fill: C.red });
	b += `<g>${t(904, py + 158, 'PSI 0.08 · stable', { size: 8.5, anchor: 'end', fill: C.ink2 })}<animate attributeName="opacity" calcMode="discrete" values="1;1;0;0;1" keyTimes="0;.4;.41;.64;.65" dur="${DUR}s" repeatCount="indefinite"/></g>`;
	b += `<g opacity="0">${t(904, py + 158, 'PSI 0.31 · above 0.2, alarm', { size: 8.5, anchor: 'end', fill: C.red })}<animate attributeName="opacity" calcMode="discrete" values="0;0;1;1;0;0" keyTimes="0;.4;.41;.64;.65;1" dur="${DUR}s" repeatCount="indefinite"/></g>`;
	return svg(
		'prod-pipeline',
		W,
		H,
		'A serving pipeline: requests go through a router to stable and canary model replicas and into monitoring and alerts, with a p95 latency readout against its service objective, a canary rollout widening step by step, and an input drift histogram that trips an alarm',
		b
	);
}

export const extraLib = { 'rl-rocket': rlRocket, 'prod-pipeline': prodPipeline };
