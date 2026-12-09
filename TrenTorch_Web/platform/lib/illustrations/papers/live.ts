// Drives the SMIL motion in a research-papers figure: pauses on hover and focus, pauses while
// scrolled out of view, and freezes on a still frame for prefers-reduced-motion.
export function pfLive(node: HTMLElement) {
	const svg = node.querySelector<SVGSVGElement>('svg.pf');
	if (!svg || typeof svg.pauseAnimations !== 'function') return;
	const still = Number(svg.dataset.still ?? 1);
	const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
	let hover = false;
	let visible = true;
	const sync = () => {
		if (reduce.matches) {
			svg.setCurrentTime(still);
			svg.pauseAnimations();
		} else if (hover || !visible) svg.pauseAnimations();
		else svg.unpauseAnimations();
	};
	const on = () => {
		hover = true;
		sync();
	};
	const off = () => {
		hover = false;
		sync();
	};
	node.addEventListener('pointerenter', on);
	node.addEventListener('pointerleave', off);
	node.addEventListener('focusin', on);
	node.addEventListener('focusout', off);
	reduce.addEventListener('change', sync);
	const io = new IntersectionObserver((entries) => {
		visible = entries.some((e) => e.isIntersecting);
		sync();
	});
	io.observe(node);
	sync();
	return () => {
		node.removeEventListener('pointerenter', on);
		node.removeEventListener('pointerleave', off);
		node.removeEventListener('focusin', on);
		node.removeEventListener('focusout', off);
		reduce.removeEventListener('change', sync);
		io.disconnect();
	};
}
