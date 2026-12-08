<script lang="ts">
	import { onMount } from 'svelte';

	let canvasEl: HTMLCanvasElement | null = null;

	onMount(() => {
		const canvas = canvasEl;
		if (!canvas) return;
		let ctx: CanvasRenderingContext2D | null = null;
		try {
			ctx = canvas.getContext('2d');
		} catch {
			return;
		}
		if (!ctx) return;

		const reduced =
			Boolean(navigator.webdriver) ||
			(typeof window.matchMedia === 'function' &&
				!window.matchMedia('(prefers-reduced-motion: no-preference)').matches);

		let width = 0;
		let height = 0;
		let dpr = 1;
		let visible = true;
		let raf = 0;
		let phase = 0;
		let lastTs = 0;
		const mountTs = performance.now();

		// Smoothed cursor state in canvas-local pixels for gentle dot spread/ripple.
		let ptrTargetX = -9999;
		let ptrTargetY = -9999;
		let ptrX = -9999;
		let ptrY = -9999;
		let ptrTargetStrength = 0;
		let ptrStrength = 0;

		interface ThemeColors {
			ink: string;
			inkSoft: string;
			red: string;
		}

		const readTheme = (): ThemeColors => {
			const cs = getComputedStyle(document.documentElement);
			const isDark =
				document.documentElement.dataset.theme === 'dark' ||
				document.documentElement.classList.contains('dark');
			return {
				ink: cs.getPropertyValue('--ink').trim() || (isDark ? '#EDEAE2' : '#171820'),
				inkSoft: cs.getPropertyValue('--ink-3').trim() || (isDark ? '#88857D' : '#8A8780'),
				red: cs.getPropertyValue('--ultra').trim() || (isDark ? '#FF3B3B' : '#C81E1E')
			};
		};

		let colors = readTheme();

		const resize = () => {
			const rect = canvas.getBoundingClientRect();
			width = Math.max(1, Math.round(rect.width));
			height = Math.max(1, Math.round(rect.height));
			dpr = Math.min(2, window.devicePixelRatio || 1);
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(height * dpr);
		};

		const hash = (i: number, j: number) => {
			const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
			return n - Math.floor(n);
		};

		// Four layered topographic ridges so the silhouette matches the wide loss-landscape reference:
		// high shoulder on far-left, rolling foothills through the mid-valley, dual peaks on right.
		const ridgePeak = (u: number, layer: number, p: number) => {
			const drift = p * (0.34 + layer * 0.1);
			if (layer === 0) {
				return (
					0.34 +
					0.16 * Math.exp(-Math.pow((u - 0.1) / 0.14, 2)) +
					0.19 * Math.exp(-Math.pow((u - 0.56) / 0.13, 2)) +
					0.28 * Math.exp(-Math.pow((u - 0.94) / 0.14, 2)) +
					0.06 * Math.sin(u * 13 + drift * 0.75)
				);
			}
			if (layer === 1) {
				const leftMass = 0.56 * Math.exp(-Math.pow((u - 0.04) / 0.16, 2));
				const midShoulder = 0.25 * Math.exp(-Math.pow((u - 0.3) / 0.15, 2));
				const rightPeak = 0.44 * Math.exp(-Math.pow((u - 0.83) / 0.14, 2));
				return (
					0.18 +
					leftMass +
					midShoulder +
					rightPeak +
					0.045 * Math.sin(u * 17 - drift) +
					0.025 * Math.cos(u * 29 + drift * 0.65)
				);
			}
			if (layer === 2) {
				const leftFoot = 0.24 * Math.exp(-Math.pow((u - 0.12) / 0.14, 2));
				const valleyHump = 0.2 * Math.exp(-Math.pow((u - 0.35) / 0.11, 2));
				const midRight = 0.26 * Math.exp(-Math.pow((u - 0.63) / 0.11, 2));
				const rightDome = 0.34 * Math.exp(-Math.pow((u - 0.87) / 0.12, 2));
				return (
					0.08 +
					leftFoot +
					valleyHump +
					midRight +
					rightDome +
					0.032 * Math.sin(u * 22 + drift * 0.9)
				);
			}
			return (
				0.06 +
				0.18 * Math.exp(-Math.pow((u - 0.73) / 0.12, 2)) +
				0.14 * Math.exp(-Math.pow((u - 0.96) / 0.1, 2)) +
				0.022 * Math.cos(u * 26 - drift)
			);
		};

		const applyCursorSpread = (x: number, y: number, spreadStrength: number) => {
			if (spreadStrength <= 0.01) return { x, y, field: 0 };
			const dx = x - ptrX;
			const dy = y - ptrY;
			const distSq = dx * dx + dy * dy;
			const sigmaSq = 72 * 72;
			if (distSq > sigmaSq * 4.5) return { x, y, field: 0 };

			const dist = Math.sqrt(distSq) || 1;
			const field = Math.exp(-distSq / (2 * sigmaSq)) * spreadStrength;
			const push = 24 * field * (0.45 + 0.55 * Math.sin(dist * 0.09 - phase * 2.2));
			return {
				x: x + (dx / dist) * push,
				y: y + (dy / dist) * push * 0.55 - 10 * field,
				field
			};
		};

		const draw = (now: number) => {
			if (!ctx || width <= 0 || height <= 0) return;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, width, height);

			// Smooth intro sweep on landing/refresh (1.0 immediately under reduced motion).
			const rawIntro = reduced ? 1 : Math.min(1, Math.max(0, (now - mountTs) / 950));
			const introEase = 1 - Math.pow(1 - rawIntro, 3);

			// 1. Subtle architectural grid lines & arcs behind hills
			ctx.save();
			ctx.strokeStyle = colors.inkSoft;
			ctx.lineWidth = 0.6;
			ctx.globalAlpha = 0.12 * introEase;
			for (const fracX of [0.042, 0.295, 0.695, 0.818, 0.94]) {
				const gx = Math.round(width * fracX) + 0.5;
				ctx.beginPath();
				ctx.moveTo(gx, Math.round(height * 0.08));
				ctx.lineTo(gx, height);
				ctx.stroke();
			}
			for (const fracY of [0.32, 0.64, 0.84]) {
				const gy = Math.round(height * fracY) + 0.5;
				ctx.beginPath();
				ctx.moveTo(0, gy);
				ctx.lineTo(width, gy);
				ctx.stroke();
			}

			ctx.strokeStyle = colors.red;
			ctx.globalAlpha = 0.16 * introEase;
			ctx.setLineDash([2, 4]);
			ctx.beginPath();
			ctx.arc(width * 0.09, height * 0.42, Math.min(height * 0.56, 155), -Math.PI * 0.92, 0.12);
			ctx.stroke();
			ctx.setLineDash([]);
			ctx.restore();

			// 2. Sculpted 3D pointillist ridges (back-to-front) with smooth cursor spread field
			const cols = Math.min(320, Math.max(140, Math.round(width / 4.4)));
			const layerMeta = [
				{ depthRows: 15, spread: 0.22, baseAlpha: 0.16, redZone: () => false },
				{
					depthRows: 21,
					spread: 0.34,
					baseAlpha: 0.46,
					redZone: (u: number, r: number) =>
						r < 4 && ((u > 0.27 && u < 0.41) || (u > 0.75 && u < 0.89))
				},
				{
					depthRows: 19,
					spread: 0.32,
					baseAlpha: 0.52,
					redZone: (u: number, r: number) => r < 3 && u > 0.58 && u < 0.68
				},
				{ depthRows: 11, spread: 0.18, baseAlpha: 0.42, redZone: () => false }
			];

			for (let l = 0; l < layerMeta.length; l++) {
				const meta = layerMeta[l];
				for (let c = 0; c < cols; c++) {
					const u = c / (cols - 1);
					// Stagger horizontal reveal subtly across the intro pass
					const colReveal = reduced ? 1 : Math.min(1, Math.max(0, (rawIntro - u * 0.25) / 0.75));
					if (colReveal <= 0.01) continue;

					const peakFrac = ridgePeak(u, l, phase) * (0.25 + 0.75 * colReveal);
					const crestY = height * (0.98 - Math.min(0.86, peakFrac));
					const baseSlopeH = height * meta.spread * (0.45 + peakFrac * 0.8);

					for (let r = 0; r < meta.depthRows; r++) {
						const v = r / (meta.depthRows - 1);
						const rawY = crestY + Math.pow(v, 1.18) * baseSlopeH + (hash(c + l * 7, r) - 0.5) * 2.1;
						if (rawY < 4 || rawY > height - 1) continue;

						const rawX = u * width + (hash(r, c + l * 13) - 0.5) * (1.8 + v * 2.2);
						const pos = applyCursorSpread(rawX, rawY, ptrStrength);
						if (pos.y < 2 || pos.y > height - 1) continue;

						const isRed = meta.redZone(u, r) || pos.field > 0.26;
						const bottomFade = Math.min(1, (height - pos.y) / 10);
						const falloff = (1 - v * 0.72) * meta.baseAlpha * bottomFade * colReveal;

						if (isRed) {
							ctx.fillStyle = colors.red;
							ctx.globalAlpha = Math.max(0.22, falloff * (1.45 + pos.field * 0.9));
						} else {
							ctx.fillStyle = colors.ink;
							ctx.globalAlpha = Math.max(0.04, falloff);
						}

						const dotSize = (r === 0 ? 1.5 : v < 0.4 ? 1.25 : 0.95) + pos.field * 0.95;
						ctx.fillRect(pos.x, pos.y, dotSize, dotSize);
					}

					if (l === 1 && c % 4 === 0 && u > 0.73 && u < 0.89) {
						ctx.save();
						ctx.strokeStyle = colors.ink;
						ctx.globalAlpha = 0.18 * colReveal;
						ctx.lineWidth = 0.65;
						ctx.beginPath();
						ctx.moveTo(u * width, crestY + 3);
						ctx.lineTo(u * width, Math.min(height, crestY + 26 + hash(c, 9) * 22));
						ctx.stroke();
						ctx.restore();
					}
				}
			}

			// 3. Crimson gradient-descent trajectory with subtle traveling energy pulse
			ctx.save();
			const trajPts = Math.min(130, Math.max(64, Math.round(width / 11)));
			const pulseU = (phase * 0.14) % 1;
			for (let i = 0; i < trajPts; i++) {
				const u = i / (trajPts - 1);
				if (!reduced && u > rawIntro * 1.15) continue;
				const rawX = u * width;
				const pathHeight =
					0.36 * Math.exp(-Math.pow((u - 0.03) / 0.16, 2)) +
					0.1 * Math.sin(u * 8.2 + phase * 0.42) +
					0.2 * Math.exp(-Math.pow((u - 0.88) / 0.15, 2)) +
					0.12;
				const rawY = height * (0.94 - Math.min(0.62, pathHeight * introEase));
				const pos = applyCursorSpread(rawX, rawY, ptrStrength);
				if (pos.y < 8 || pos.y > height - 4) continue;

				const pulseDist = Math.abs(u - pulseU);
				const pulseGlow = pulseDist < 0.08 ? 1 - pulseDist / 0.08 : 0;

				ctx.fillStyle = u > 0.92 ? colors.ink : colors.red;
				ctx.globalAlpha = (u > 0.92 ? 0.65 : 0.82) + pulseGlow * 0.18;
				ctx.beginPath();
				ctx.arc(
					pos.x,
					pos.y,
					(u < 0.45 ? 1.65 : 1.25) + pulseGlow * 0.9 + pos.field * 0.7,
					0,
					Math.PI * 2
				);
				ctx.fill();
			}
			ctx.restore();

			// 4. Crisp vertical crimson anchor lines + square pins & delicate annotations
			if (width >= 960) {
				ctx.save();
				const lx = Math.round(width * 0.042);
				const lyTop = Math.round(height * 0.04);
				const lyPin = Math.round(height * 0.24);
				const lyBase = Math.round(height * 0.62);
				const lGrad = ctx.createLinearGradient(0, lyTop, 0, lyBase);
				lGrad.addColorStop(0, 'transparent');
				lGrad.addColorStop(0.25, colors.red);
				lGrad.addColorStop(1, 'transparent');
				ctx.strokeStyle = lGrad;
				ctx.globalAlpha = 0.55 * introEase;
				ctx.lineWidth = 1.1;
				ctx.beginPath();
				ctx.moveTo(lx + 0.5, lyTop);
				ctx.lineTo(lx + 0.5, lyBase);
				ctx.stroke();

				ctx.fillStyle = colors.red;
				ctx.globalAlpha = 0.9 * introEase;
				ctx.fillRect(lx - 2, lyPin - 2, 4, 4);

				const rx = Math.round(width * 0.818);
				const ryPin = Math.round(height * 0.36);
				const ryBase = Math.round(height * 0.78);
				ctx.strokeStyle = lGrad;
				ctx.globalAlpha = 0.52 * introEase;
				ctx.beginPath();
				ctx.moveTo(rx + 0.5, Math.round(height * 0.08));
				ctx.lineTo(rx + 0.5, ryBase);
				ctx.stroke();

				ctx.fillStyle = colors.red;
				ctx.globalAlpha = 0.72 * introEase;
				ctx.fillRect(rx - 2, ryPin - 2, 4, 4);

				ctx.fillStyle = colors.inkSoft;
				ctx.font = 'italic 500 11.5px ui-serif, Georgia, serif';
				ctx.globalAlpha = 0.72 * introEase;
				ctx.fillText(
					'L(θ) = Eₓ~D[ℓ(fθ(x), y)]',
					Math.round(width * 0.145),
					Math.round(height * 0.91)
				);
				ctx.fillStyle = colors.red;
				ctx.globalAlpha = 0.85 * introEase;
				ctx.fillRect(Math.round(width * 0.145) - 9, Math.round(height * 0.91) - 5, 3.5, 3.5);

				ctx.fillStyle = colors.inkSoft;
				ctx.globalAlpha = 0.68 * introEase;
				ctx.fillText('dL / dθ', Math.round(width * 0.695), Math.round(height * 0.4));

				const ax = Math.round(width * 0.878);
				const ay = Math.round(height * 0.22);
				ctx.strokeStyle = colors.inkSoft;
				ctx.globalAlpha = 0.25 * introEase;
				ctx.lineWidth = 0.75;
				ctx.beginPath();
				ctx.moveTo(rx + 4, ryPin);
				ctx.lineTo(ax - 12, ay);
				ctx.lineTo(ax - 3, ay);
				ctx.stroke();

				ctx.fillStyle = colors.red;
				ctx.globalAlpha = 0.85 * introEase;
				ctx.fillRect(ax - 2, ay - 2, 3.5, 3.5);
				ctx.fillStyle = colors.inkSoft;
				ctx.globalAlpha = 0.72 * introEase;
				ctx.font = '500 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
				ctx.fillText('Attention(Q, K, V) → 0', ax + 6, ay + 3.5);
				ctx.restore();
			}
		};

		const tick = (ts: number) => {
			if (!lastTs) lastTs = ts;
			const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
			lastTs = ts;

			// Smooth spring interpolation toward cursor target so particle spread glides naturally.
			const follow = 1 - Math.exp(-dt * 12);
			if (ptrTargetX > -1000 && ptrX < -1000) {
				ptrX = ptrTargetX;
				ptrY = ptrTargetY;
			} else if (ptrTargetX > -1000) {
				ptrX += (ptrTargetX - ptrX) * follow;
				ptrY += (ptrTargetY - ptrY) * follow;
			}
			ptrStrength += (ptrTargetStrength - ptrStrength) * (1 - Math.exp(-dt * 8));

			if (visible && !document.hidden) {
				phase += dt * 0.58;
				draw(ts);
			}
			if (!reduced) {
				raf = requestAnimationFrame(tick);
			}
		};

		const heroEl = canvas.closest('.hero') as HTMLElement | null;
		const onPointerMove = (event: PointerEvent) => {
			const rect = canvas.getBoundingClientRect();
			ptrTargetX = event.clientX - rect.left;
			// Allow cursor over the lower half of the hero to attract/spread the ridges seamlessly.
			ptrTargetY = Math.max(-24, Math.min(rect.height + 24, event.clientY - rect.top));
			ptrTargetStrength = event.clientY >= rect.top - 120 ? 1 : 0.35;
		};
		const onPointerLeave = () => {
			ptrTargetStrength = 0;
		};

		heroEl?.addEventListener('pointermove', onPointerMove, { passive: true });
		heroEl?.addEventListener('pointerleave', onPointerLeave, { passive: true });

		resize();
		draw(performance.now());
		if (!reduced) {
			raf = requestAnimationFrame(tick);
		}

		const ro =
			'ResizeObserver' in window
				? new ResizeObserver(() => {
						resize();
						draw(performance.now());
					})
				: null;
		ro?.observe(canvas);

		const io =
			'IntersectionObserver' in window
				? new IntersectionObserver((entries) => {
						visible = entries[0]?.isIntersecting ?? true;
					})
				: null;
		io?.observe(canvas);

		const mo =
			'MutationObserver' in window
				? new MutationObserver(() => {
						colors = readTheme();
						draw(performance.now());
					})
				: null;
		mo?.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['data-theme', 'class']
		});

		return () => {
			if (raf) cancelAnimationFrame(raf);
			heroEl?.removeEventListener('pointermove', onPointerMove);
			heroEl?.removeEventListener('pointerleave', onPointerLeave);
			ro?.disconnect();
			io?.disconnect();
			mo?.disconnect();
		};
	});
</script>

<div class="hero-terrain" aria-hidden="true">
	<canvas bind:this={canvasEl}></canvas>
</div>

<style>
	.hero-terrain {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: clamp(190px, 21vw, 290px);
		pointer-events: none;
		z-index: 1;
		overflow: hidden;
		-webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 16%, #000 100%);
		mask-image: linear-gradient(to bottom, transparent 0%, #000 16%, #000 100%);
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
	@media (max-width: 860px) {
		.hero-terrain {
			height: 130px;
			opacity: 0.78;
		}
	}
</style>
