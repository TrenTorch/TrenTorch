// Plain maths for the account page's rating chart and activity grid, kept apart from the Svelte files so it can be tested.

export interface RatingPoint {
	/** Local day, YYYY-MM-DD. */
	date: string;
	rating: number;
}

const DAY_MS = 86_400_000;
const dayNumber = (date: string) => Math.round(Date.parse(date + 'T00:00:00Z') / DAY_MS);

/** Round the rating range out to whole hundreds, with at least three gridlines. */
export function ratingAxis(ratings: number[]): { min: number; max: number; ticks: number[] } {
	if (ratings.length === 0) return { min: 0, max: 100, ticks: [0, 100] };
	const min = Math.floor(Math.min(...ratings) / 100) * 100;
	let max = Math.ceil(Math.max(...ratings) / 100) * 100;
	if (max - min < 200) {
		max = min + 200;
	}
	const ticks: number[] = [];
	for (let v = min; v <= max; v += 100) ticks.push(v);
	return { min, max, ticks };
}

/** Position of a day between the first and last day, 0 to 1. A single day sits in the middle. */
export function dayFraction(date: string, first: string, last: string): number {
	const span = dayNumber(last) - dayNumber(first);
	return span <= 0 ? 0.5 : (dayNumber(date) - dayNumber(first)) / span;
}

/** Month labels for the x axis: the first of each month inside the range, thinned so labels never touch. */
export function monthTicks(
	first: string,
	last: string,
	maxLabels = 6
): { label: string; fraction: number }[] {
	const start = new Date(first + 'T00:00:00Z');
	const end = new Date(last + 'T00:00:00Z');
	const out: { label: string; fraction: number }[] = [];
	const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
	if (cursor < start) cursor.setUTCMonth(cursor.getUTCMonth() + 1);
	while (cursor <= end) {
		out.push({
			label: cursor.toLocaleDateString('en', { month: 'short', timeZone: 'UTC' }),
			fraction: dayFraction(cursor.toISOString().slice(0, 10), first, last)
		});
		cursor.setUTCMonth(cursor.getUTCMonth() + 1);
	}
	if (out.length <= maxLabels) return out;
	const step = Math.ceil(out.length / maxLabels);
	return out.filter((_, i) => i % step === 0);
}

/** A step line: the rating holds until the next result, then jumps. */
export function stepPath(points: { x: number; y: number }[]): string {
	if (points.length === 0) return '';
	return points
		.map((p, i) => (i === 0 ? `M${p.x} ${p.y}` : `H${p.x}V${p.y}`))
		.join('')
		.replace(/(\.\d)\d+/g, '$1');
}

/** Heat level for a day's solve count. */
export function heatLevel(count: number): 0 | 1 | 2 | 3 | 4 {
	return count <= 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
}
