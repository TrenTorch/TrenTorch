import { getWidgetTheme } from '../../widgets/widget-base.js';

/**
 * @param {CanvasRenderingContext2D} context
 * @param {{ x: number; y: number; width: number; blocks: Array<string | null>; columns?: number }} options
 */
export function drawMemoryBlockGrid(context, { x, y, width, blocks, columns = 10 }) {
	const T = getWidgetTheme(context.canvas);
	const rows = Math.ceil(blocks.length / columns);
	const cellWidth = width / columns;
	const cellHeight = Math.max(20, Math.min(30, 120 / rows));
	const palette = [T.red, T.blue, T.green, T.orange, T.purple, '#22d3ee'];

	blocks.forEach((owner, index) => {
		const column = index % columns;
		const row = Math.floor(index / columns);
		const cellX = x + column * cellWidth;
		const cellY = y + row * cellHeight;
		context.fillStyle = owner === null ? T.surface : palette[Number(owner) % palette.length];
		context.fillRect(cellX, cellY, cellWidth - 4, cellHeight - 4);
		context.strokeStyle = T.strokeSoft;
		context.strokeRect(cellX, cellY, cellWidth - 4, cellHeight - 4);
		context.fillStyle = owner === null ? T.muted : T.onFill;
		context.fillText(
			owner === null ? 'free' : `S${Number(owner) + 1}`,
			cellX + 3,
			cellY + cellHeight / 2
		);
	});
}
