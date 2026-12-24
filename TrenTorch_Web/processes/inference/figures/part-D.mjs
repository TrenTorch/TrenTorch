// Plates for inference chapters 19 and 20 (figure agent D). Every plotted number is computed here
// from the constants the chapter uses, and the chapter's printed step times are asserted so the
// script fails loudly if a plate and its chapter ever disagree.
export default function register(fig, h) {
	const { C, f, line, box, text, note } = h;

	// ---------------------------------------------------------------- chapter 19
	// Llama 3 8B, batch 32, 8,192 tokens each, bandwidth-only decode on an H100 (3.35 TB/s).
	const BATCH = 32;
	const CONTEXT = 8192;
	const TOKENS = BATCH * CONTEXT;
	const HBM = 3350; // GB/s
	const W_BF16 = 16.06; // GB
	const W_INT4 = 5.7; // GB, INT4 g128 linear layers, embedding and output kept in BF16
	const KV_BYTES = { BF16: 131072, FP8: 65536, K8V4: 50176 }; // bytes per cached token

	const rows = [
		{ name: ['BF16 weights', 'BF16 cache'], w: W_BF16, kv: KV_BYTES.BF16, ms: 15.05 },
		{ name: ['BF16 weights', 'FP8 cache'], w: W_BF16, kv: KV_BYTES.FP8, ms: 9.92 },
		{ name: ['INT4 weights', 'FP8 cache'], w: W_INT4, kv: KV_BYTES.FP8, ms: 6.83 },
		{ name: ['INT4 weights', 'K8V4 cache'], w: W_INT4, kv: KV_BYTES.K8V4, ms: 5.63 }
	].map((r) => {
		const kvGB = (TOKENS * r.kv) / 1e9;
		const ms = ((r.w + kvGB) / HBM) * 1000;
		if (Math.abs(ms - r.ms) > 0.006)
			throw new Error(
				`part-D ch19 ${r.name.join(' + ')}: computed ${ms.toFixed(3)} ms, chapter says ${r.ms}`
			);
		return { ...r, kvGB, ms };
	});

	fig(
		'19',
		'bytes-per-step-by-format',
		318,
		'Four horizontal stacked bars of the bytes read in one decode step for Llama 3 8B at batch 32 and 8,192 tokens each. BF16 weights with a BF16 cache read 16.1 GB of weights and 34.4 GB of cache, 15.05 milliseconds. A BF16 cache halved to FP8 gives 9.92 milliseconds. INT4 weights with an FP8 cache give 6.83 milliseconds. INT4 weights with a K8V4 cache give 5.63 milliseconds.',
		() => {
			const x0 = 168;
			const x1 = 560;
			const max = 55; // GB axis
			const X = (v) => x0 + (v / max) * (x1 - x0);
			const y0 = 66;
			const pitch = 54;
			const bh = 30;
			let s = text(x0, 26, 'GB read per decode step', { a: 'start', c: C.ink2 });
			s += box(374, 14, 12, 12, { fill: C.ink });
			s += text(392, 25, 'weights', { a: 'start' });
			s += box(466, 14, 12, 12, { fill: C.red });
			s += text(484, 25, 'KV cache', { a: 'start' });
			// axis
			const yAxis = y0 + 4 * pitch - 14;
			for (let v = 0; v <= 50; v += 10) {
				s += line(X(v), y0 - 12, X(v), yAxis, { c: C.grid, w: 0.8 });
				s += line(X(v), yAxis, X(v), yAxis + 5, { w: 0.9 });
				s += text(X(v), yAxis + 20, String(v));
			}
			s += line(x0, yAxis, x1, yAxis, { w: 1.1 });
			rows.forEach((r, i) => {
				const y = y0 + i * pitch;
				s += text(x0 - 12, y + 12, r.name[0], { a: 'end' });
				s += text(x0 - 12, y + 26, r.name[1], { a: 'end', c: C.ink2 });
				s += box(x0, y, X(r.w) - x0, bh, { fill: C.ink });
				s += box(X(r.w), y, X(r.w + r.kvGB) - X(r.w), bh, { fill: C.red });
				const tot = r.w + r.kvGB;
				s += text(X(tot) + 8, y + 12, `${f(tot)} GB`, { a: 'start' });
				s += text(X(tot) + 8, y + 26, `${r.ms.toFixed(2)} ms`, { a: 'start', c: C.ink2 });
			});
			s += note(
				x0,
				yAxis + 44,
				`step time = bytes / ${(HBM / 1000).toFixed(2)} TB/s, bandwidth only`,
				{
					a: 'start'
				}
			);
			return s;
		}
	);
}
