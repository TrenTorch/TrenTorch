<!--
	Faint pen-and-ink marginalia (books, equations, a thinker, a small network)
	drawn into the page margins behind the landing sections, so wide screens
	don't read as empty bands. Purely decorative: aria-hidden, no pointer
	events, hidden on narrow screens where there is no margin to fill.
-->
<div class="marginalia" aria-hidden="true">
	<!-- gradient step, right -->
	<svg class="m r" style="--top:7%;--w:230px" viewBox="0 0 230 120">
		<text x="8" y="40" class="hand">∇θ L = ∂L / ∂θ</text>
		<text x="22" y="82" class="hand">θ ← θ − η ∇θ L</text>
		<path d="M18 96c40 10 120 10 190-4" class="ln" />
	</svg>

	<!-- open book, left -->
	<svg class="m l" style="--top:15%;--w:210px" viewBox="0 0 210 150">
		<path class="ln" d="M105 34c-26-14-60-18-92-12v100c32-6 66-2 92 12" />
		<path class="ln" d="M105 34c26-14 60-18 92-12v100c-32-6-66-2-92 12" />
		<path class="ln" d="M105 34v100" />
		<path
			class="ln thin"
			d="M26 42c22-3 46 0 66 8M26 58c22-3 46 0 66 8M26 74c22-3 46 0 66 8M26 90c22-3 46 0 66 8"
		/>
		<path
			class="ln thin"
			d="M118 50c20-8 44-11 66-8M118 66c20-8 44-11 66-8M118 82c20-8 44-11 66-8"
		/>
		<circle cx="150" cy="104" r="9" class="acc" />
	</svg>

	<!-- tiny network, right -->
	<svg class="m r" style="--top:27%;--w:200px" viewBox="0 0 200 160">
		<g class="ln thin">
			<path
				d="M30 30L100 20M30 30L100 80M30 30L100 140M30 80L100 20M30 80L100 80M30 80L100 140M30 130L100 20M30 130L100 80M30 130L100 140"
			/>
			<path
				d="M100 20L170 50M100 80L170 50M100 140L170 50M100 20L170 110M100 80L170 110M100 140L170 110"
			/>
		</g>
		<g class="dot">
			<circle cx="30" cy="30" r="6" /><circle cx="30" cy="80" r="6" /><circle
				cx="30"
				cy="130"
				r="6"
			/>
			<circle cx="100" cy="20" r="6" /><circle cx="100" cy="140" r="6" />
			<circle cx="170" cy="50" r="6" /><circle cx="170" cy="110" r="6" />
		</g>
		<circle cx="100" cy="80" r="6" class="acc" />
	</svg>

	<!-- attention, left -->
	<svg class="m l" style="--top:39%;--w:260px" viewBox="0 0 260 110">
		<text x="10" y="44" class="hand">softmax( QKᵀ / √d ) V</text>
		<path class="ln" d="M20 62c50 14 150 14 220 0" />
		<text x="64" y="96" class="hand sm">attend to what matters</text>
	</svg>

	<!-- the thinker, right -->
	<svg class="m r" style="--top:51%;--w:170px" viewBox="0 0 170 200">
		<circle cx="86" cy="52" r="26" class="ln" />
		<circle cx="76" cy="52" r="7" class="ln thin" />
		<circle cx="97" cy="52" r="7" class="ln thin" />
		<path class="ln thin" d="M83 52h7" />
		<path class="ln" d="M86 78v14M40 190c0-54 18-92 46-92s46 38 46 92" />
		<path class="ln" d="M60 140c10-24 26-34 40-40 6 10 4 22-4 30" />
		<path class="ln thin" d="M118 20c8-12 22-14 30-6M128 34c10-4 18 0 20 8" />
		<circle cx="150" cy="10" r="5" class="acc" />
	</svg>

	<!-- loss curve, left -->
	<svg class="m l" style="--top:63%;--w:220px" viewBox="0 0 220 140">
		<path class="ln" d="M20 10v110h190" />
		<path class="ln" d="M28 20c14 60 34 84 66 92s70 2 108 0" />
		<circle cx="94" cy="111" r="6" class="acc" />
		<text x="140" y="40" class="hand sm">loss ↓</text>
	</svg>

	<!-- stacked books, right -->
	<svg class="m r" style="--top:75%;--w:190px" viewBox="0 0 190 140">
		<rect class="ln" x="20" y="96" width="150" height="26" rx="2" />
		<rect class="ln" x="34" y="70" width="128" height="26" rx="2" />
		<rect class="ln" x="26" y="44" width="136" height="26" rx="2" transform="rotate(-3 94 57)" />
		<path class="ln thin" d="M40 109h40M50 83h34M40 56h40" />
		<rect class="acc-f" x="140" y="70" width="8" height="26" />
	</svg>

	<!-- expectation, left -->
	<svg class="m l" style="--top:87%;--w:230px" viewBox="0 0 230 100">
		<text x="10" y="44" class="hand">E[x] = Σ p(x) · x</text>
		<text x="40" y="84" class="hand sm">∫ ƒ(x) dx</text>
	</svg>
</div>

<style>
	.marginalia {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
		color: var(--ink);
	}
	.m {
		position: absolute;
		top: var(--top);
		width: var(--w);
		height: auto;
		opacity: 0.17;
		animation: drift 14s ease-in-out infinite alternate;
	}
	.m.l {
		left: max(-40px, calc((100vw - 1360px) / 2 - var(--w) + 30px));
		transform: rotate(-4deg);
	}
	.m.r {
		right: max(-40px, calc((100vw - 1360px) / 2 - var(--w) + 30px));
		transform: rotate(3deg);
		animation-delay: -7s;
	}
	:global(html[data-theme='dark']) .m {
		opacity: 0.15;
	}
	.ln {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.ln.thin {
		stroke-width: 1.1;
	}
	.dot {
		fill: var(--paper, #fff);
		stroke: currentColor;
		stroke-width: 1.4;
	}
	.acc {
		fill: none;
		stroke: var(--ultra);
		stroke-width: 2;
	}
	.acc-f {
		fill: var(--ultra);
	}
	.hand {
		fill: currentColor;
		font:
			600 26px/1 'Caveat',
			var(--serif, serif);
	}
	.hand.sm {
		font-size: 20px;
	}
	@keyframes drift {
		to {
			translate: 0 -14px;
		}
	}
	@media (max-width: 1180px) {
		.marginalia {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.m {
			animation: none;
		}
	}
</style>
