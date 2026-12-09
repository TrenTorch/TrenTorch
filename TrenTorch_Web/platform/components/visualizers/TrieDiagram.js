import { getWidgetTheme } from '../../widgets/widget-base.js';

/**
 * @param {CanvasRenderingContext2D} context
 * @param {{ width: number; height: number; levels: Array<Array<{ label: string; x: number }>>; hitDepth: number }} options
 */
export function drawTrieDiagram(context, { width, height, levels, hitDepth }) {
	const T = getWidgetTheme(context.canvas);
	/** @param {number} level */
	const levelY = (level) => 38 + level * ((height - 72) / Math.max(1, levels.length - 1));
	/** @param {number} x */
	const nodeX = (x) => Math.max(36, Math.min(width - 36, x));
	const nodes = levels.flatMap((items, level) => items.map((item) => ({ ...item, level })));

	for (let level = 0; level < levels.length - 1; level++) {
		const parents = levels[level];
		const children = levels[level + 1];
		parents.forEach((parent, parentIndex) => {
			const firstChild = Math.floor((parentIndex * children.length) / parents.length);
			const lastChild = Math.max(
				firstChild,
				Math.floor(((parentIndex + 1) * children.length) / parents.length) - 1
			);
			for (let index = firstChild; index <= lastChild; index++) {
				context.beginPath();
				context.moveTo(nodeX(parent.x), levelY(level) + 14);
				context.lineTo(nodeX(children[index].x), levelY(level + 1) - 14);
				context.strokeStyle = level < hitDepth ? T.green : T.red;
				context.stroke();
			}
		});
	}

	nodes.forEach((node) => {
		const hit = node.level <= hitDepth;
		const color = hit ? (T.isDark ? '#14532d' : '#dcfce7') : T.isDark ? '#7f1d1d' : '#fee2e2';
		context.fillStyle = color;
		context.fillRect(nodeX(node.x) - 35, levelY(node.level) - 12, 70, 24);
		context.fillStyle = hit ? (T.isDark ? '#a7f3d0' : '#14532d') : T.isDark ? '#fecaca' : '#991b1b';
		context.fillText(node.label, nodeX(node.x) - 29, levelY(node.level));
	});
}
