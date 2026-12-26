/* eslint-disable */
// @ts-nocheck -- plain-JS plates in the same pen-and-ink style as ./illustrations.js (typed through ./index.ts)
/* Curriculum figures added after the prototype library: thin ink strokes, a faint grid, Torch red as the
   only accent, serif-italic notes, mono labels. Colours are the library's default hexes, so the global
   repaint rules recolour them in dark mode. Status dots use the static `class` (ds-o / ds-r / ds-m,
   defined in styles/tt/tokens.css), never `fill`. Every plate is a still: no motion. */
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
const arrow = (x, y, dir = 1, c = C.ink) =>
	`<path d="M${x - 5 * dir} ${y - 4}L${x} ${y}L${x - 5 * dir} ${y + 4}" fill="none" stroke="${c}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>`;

/* ----------------------------------------------------------------------------- Reinforcement learning */
function rlRocket() {
	const W = 660,
		H = 390;
	let b = '';
	b += t(40, 36, 'REINFORCEMENT LEARNING · A ROCKET LEARNS TO LAND', { size: 10, ls: '.08em' });

	// ---- sky panel
	// ground, pad, hatch
	b += path('M40 336H620', { w: 1.3 });
	for (let x = 56; x < 620; x += 22) b += path(`M${x} 336l-8 12`, { w: 0.8, op: 0.45 });
	b += box(474, 332, 92, 5, { fill: C.red, c: C.red, w: 1 });
	b += t(520, 378, 'LANDING PAD', { anchor: 'middle', fill: C.red, ls: '.06em' });
	// start marker
	b +=
		`<circle cx="110" cy="110" r="3.5" fill="${C.ink}"/>` +
		t(58, 106, 'start', { serif: true, size: 15, fill: C.ink2 });

	// all four episodes at once: three faint failed paths (dashed, ending in a cross) and the bold winner
	const fails = [
		{
			d: 'M110 110C200 92 300 130 332 204S306 300 312 330',
			end: [312, 332],
			note: 'ep 1 · crash',
			nx: 322,
			ny: 360
		},
		{
			d: 'M110 110C250 98 430 70 540 150S600 262 590 330',
			end: [590, 332],
			note: 'ep 47 · overshoot',
			nx: 600,
			ny: 360
		},
		{
			d: 'M110 110C170 170 232 240 258 330',
			end: [258, 332],
			note: 'ep 119 · too fast',
			nx: 268,
			na: 'end',
			ny: 360
		}
	];
	const win = 'M110 110C214 66 372 112 446 206S520 292 520 318';
	for (const e of fails) {
		b += path(e.d, { c: C.ink3, w: 1.2, dash: '4 5', op: 0.8 });
		const [ex, ey] = e.end;
		b += path(`M${ex - 5} ${ey - 5}l10 10m0 -10l-10 10`, { c: C.ink3, w: 1.2 });
		// a short arrowhead on the way down, so each path reads as a flight with a direction
		b += path(`M${ex - 5} ${ey - 20}L${ex} ${ey - 14}L${ex + 5} ${ey - 20}`, { c: C.ink3, w: 1.2 });
		b += t(e.nx, e.ny, e.note, { size: 8.5, fill: C.ink3, anchor: e.na || 'middle' });
	}
	b += path(win, { c: C.red, w: 2.6 });
	b += t(500, 360, 'ep 184 · landed', { size: 8.5, fill: C.red, anchor: 'middle' });
	b += t(440, 262, 'episode 184:', { serif: true, size: 15, fill: C.red, anchor: 'end' });
	b += t(440, 279, 'it lands', { serif: true, size: 15, fill: C.red, anchor: 'end' });

	// the lander, standing on the pad where the winning path ends
	b += `<g transform="translate(520 318)"><path d="M0 -17L7 -6 6 6H-6L-7 -6z" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.3"/><path d="M-6 6l-6 8m12-8 6 8M-14 14h-4m20 0h4" fill="none" stroke="${C.ink}" stroke-width="1.2" stroke-linecap="round"/><circle cx="0" cy="-5" r="2.4" fill="${C.peri}" stroke="${C.ink}" stroke-width=".8"/></g>`;

	// episode readouts, side by side in a strip above the sky (a key to the four paths)
	const reads = [
		['EPISODE 001', 'reward −1.00 · crashed'],
		['EPISODE 047', 'reward −0.62 · overshot'],
		['EPISODE 119', 'reward −0.31 · too fast'],
		['EPISODE 184', 'reward +0.94 · landed']
	];
	reads.forEach(([ep, r], i) => {
		const x = 40 + i * 150,
			won = i === 3;
		b += won
			? path(`M${x} 56h18`, { c: C.red, w: 2.6 })
			: path(`M${x} 56h18`, { c: C.ink3, w: 1.2, dash: '4 5' });
		b += t(x + 24, 59, ep, { fill: won ? C.red : C.ink, ls: '.06em' });
		b += t(x + 24, 72, r, { size: 8.5, fill: won ? C.red : C.ink3 });
	});

	return svg(
		'rl-rocket',
		W,
		H,
		'A rocket learning to land, all four episodes shown together: three faint dashed trajectories that end in a cross (episode 1 crashed, episode 47 overshot the pad, episode 119 came in too fast) and one bold red descent from episode 184 that ends on the landing pad, with a reward readout for each episode above',
		b
	);
}

/* ----------------------------------------------------------------------------- Production & reliability */
function prodPipeline() {
	const W = 960,
		H = 420;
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
	chips.forEach(([label, y, canary]) => {
		b += box(344, y, 232, 26, {
			r: 2,
			c: canary ? C.red : C.ink3,
			fill: canary ? C.peri : C.paper,
			w: canary ? 1.2 : 0.9
		});
		b += `<circle cx="358" cy="${y + 13}" r="4" fill="${C.paper}" stroke="${canary ? C.red : C.ink3}" stroke-width="1" class="${canary ? 'ds-m' : 'ds-o'}"/>`;
		b += t(372, y + 17, label, { size: 9, fill: canary ? C.red : C.ink });
	});
	b += lbl(640, 70, 110, 'MONITOR', 'metrics, logs');
	b += box(800, 70, 120, 100, { c: C.ink3 });
	b += t(860, 114, 'ALERTS', { anchor: 'middle', ls: '.06em', fill: C.ink });
	b += t(860, 136, 'on-call paged', { serif: true, size: 15, anchor: 'middle', fill: C.ink2 });
	// arrows
	b += path('M150 120H190') + arrow(190, 120) + path('M290 120H330') + arrow(330, 120);
	b += path('M590 120H640') + arrow(640, 120) + path('M750 120H800') + arrow(800, 120);
	// the router fans out: two forks to the other replicas, with the packets caught mid-route
	// (ink = to a stable replica, red = the few that go to the canary)
	b +=
		path('M310 120L342 89', { c: C.ink3, w: 0.9 }) + path('M310 120L342 153', { c: C.red, w: 0.9 });
	const dot = (x, y, c, r = 4) =>
		`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${C.paper}" stroke-width="1.5"/>`;
	b += dot(164, 120, C.ink) + dot(176, 120, C.ink);
	b += dot(326, 104, C.ink) + dot(306, 120, C.ink) + dot(326, 136, C.red);
	b += dot(615, 120, C.red, 3.5);
	b += t(460, 198, 'A new version takes a few percent of traffic first', {
		serif: true,
		size: 15,
		anchor: 'middle',
		fill: C.ink2
	});

	// a before / after tag, same wording in every panel
	const tag = (x, y, s, c = C.ink3) => t(x, y, s, { size: 8.5, fill: c, ls: '.08em' });

	// ---- latency panel: before the canary, then with it
	const py = 222,
		ph = 170;
	b += box(40, py, 290, ph, { c: C.ink3, w: 0.8 });
	b += t(54, py + 22, 'P95 LATENCY', { ls: '.08em', fill: C.ink3 });
	b += t(214, py + 24, '148 ms', { serif: true, size: 22, anchor: 'end', fill: C.ink });
	b += arrow(238, py + 18, 1, C.ink3) + path(`M222 ${py + 18}H238`, { c: C.ink3, w: 1.1 });
	b += t(316, py + 24, '171 ms', { serif: true, size: 22, anchor: 'end', fill: C.red });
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
		[228, 118]
	].map(([x, y]) => [x, py + y + 8]);
	const latAfter = [
		[252, 112],
		[276, 106],
		[300, 100],
		[314, 98]
	].map(([x, y]) => [x, py + y + 8]);
	const pts = (a) => 'M' + a.map((p) => p.join(' ')).join('L');
	b += path(pts(lat), { c: C.ink, w: 1.5 });
	b += path(pts([lat[lat.length - 1], ...latAfter]), { c: C.red, w: 1.5 });
	// the moment the canary takes traffic
	b += path(`M240 ${py + 52}V${py + ph - 24}`, { c: C.ink3, w: 0.9, dash: '2 4' });
	b += tag(60, py + 66, 'BEFORE');
	b += tag(246, py + 66, 'AFTER', C.red);
	const l0 = lat[lat.length - 1],
		l1 = latAfter[latAfter.length - 1];
	b += `<circle cx="${l0[0]}" cy="${l0[1]}" r="3.6" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.4"/>`;
	b += `<circle cx="${l1[0]}" cy="${l1[1]}" r="3.6" fill="${C.red}"/>`;
	b +=
		t(58, py + ph - 8, '60 min ago', { serif: true, size: 13, fill: C.ink3 }) +
		t(316, py + ph - 8, 'now', { serif: true, size: 13, anchor: 'end', fill: C.ink3 });

	// ---- canary rollout panel: every step of the widening, stacked, each past its gate
	b += box(350, py, 270, ph, { c: C.ink3, w: 0.8 });
	b += t(364, py + 22, 'CANARY ROLLOUT', { ls: '.08em', fill: C.ink3 });
	b += t(364, py + 46, 'traffic on v1.5, step by step', { serif: true, size: 15, fill: C.ink2 });
	const tx = 400,
		tw = 170;
	[
		['5%', 0.05],
		['25%', 0.25],
		['50%', 0.5],
		['100%', 1]
	].forEach(([s, p], i) => {
		const ty = py + 58 + i * 20;
		b += t(392, ty + 10, s, { size: 8.5, anchor: 'end', fill: C.ink2 });
		b += box(tx, ty, tw, 12, { c: C.ink3, w: 0.9 });
		b += `<rect x="${tx}" y="${ty}" width="${f(tw * p)}" height="12" fill="${C.red}" opacity="${f(0.45 + i * 0.18)}"/>`;
		b += t(578, ty + 10, 'PASS', { size: 8.5, fill: C.red, ls: '.06em' });
	});
	b += path(`M364 ${py + 142}H606`, { c: C.ink3, w: 0.6, op: 0.4 });
	b += t(364, py + 158, 'gate at every step: error rate &lt; 0.1%', { size: 8.5, fill: C.ink2 });

	// ---- drift panel: the same histogram before and after the live traffic moves
	b += box(640, py, 280, ph, { c: C.ink3, w: 0.8 });
	b += t(654, py + 22, 'INPUT DRIFT', { ls: '.08em', fill: C.ink3 });
	b += t(906, py + 22, 'alarm above PSI 0.2', { size: 8.5, anchor: 'end', fill: C.ink3 });
	const base = py + 118,
		bars = [6, 14, 28, 46, 58, 46, 28, 14, 7, 3],
		shift = [2, 4, 8, 14, 26, 42, 56, 44, 24, 8],
		hist = (x0, live) =>
			bars
				.map((h, i) => {
					const x = x0 + i * 12.5,
						s = live[i];
					return `<rect x="${f(x)}" y="${base - h}" width="10" height="${h}" fill="none" stroke="${C.ink3}" stroke-width="1"/><rect x="${f(x + 2)}" y="${base - s}" width="6" height="${s}" fill="${C.red}" opacity=".8"/>`;
				})
				.join('');
	b += hist(652, bars) + hist(786, shift);
	b += path(`M648 ${base}H776M782 ${base}H912`, { w: 0.9, op: 0.6 });
	b += path(`M780 ${py + 40}V${py + 122}`, { c: C.ink3, w: 0.9, dash: '2 4' });
	b += tag(652, py + 50, 'BEFORE') + tag(786, py + 50, 'AFTER', C.red);
	b +=
		`<rect x="652" y="${py + 133}" width="8" height="8" fill="none" stroke="${C.ink3}" stroke-width="1"/>` +
		t(666, py + 141, 'training', { serif: true, size: 13, fill: C.ink3 });
	b +=
		`<rect x="738" y="${py + 133}" width="8" height="8" fill="${C.red}" opacity=".8"/>` +
		t(752, py + 141, 'live traffic', { serif: true, size: 13, fill: C.red });
	b += `<circle cx="656" cy="${py + 157}" r="4" class="ds-o" fill="${C.paper}" stroke="${C.ink3}" stroke-width="1.2"/>`;
	b += t(665, py + 160, 'PSI 0.08 · stable', { size: 8.5, fill: C.ink2 });
	b += `<circle cx="790" cy="${py + 157}" r="4" class="ds-m" fill="${C.paper}" stroke="${C.red}" stroke-width="1.2"/>`;
	b += t(799, py + 160, 'PSI 0.31 · alarm', { size: 8.5, fill: C.red });
	return svg(
		'prod-pipeline',
		W,
		H,
		'A serving pipeline: requests go through a router to stable and canary model replicas and into monitoring and alerts. Below, three panels show each change as a before and after. P95 latency goes from 148 ms to 171 ms, still under its 200 ms objective. The canary rollout is stacked as four steps at 5, 25, 50 and 100 percent traffic, each passing its error-rate gate. The input drift histogram goes from matching the training data at PSI 0.08, stable, to shifted at PSI 0.31, above the 0.2 alarm line',
		b
	);
}

export const extraLib = { 'rl-rocket': rlRocket, 'prod-pipeline': prodPipeline };
