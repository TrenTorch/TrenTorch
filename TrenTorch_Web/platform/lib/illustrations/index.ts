import api from './illustrations.js';
import { extraLib } from './curriculum-figures.js';

/** A plate: returns an SVG string. Most take an options object. */
export type Illustration = (opts?: Record<string, unknown>) => string;

const typed = api as unknown as {
	lib: Record<string, Illustration>;
	dotMark: (opts?: { r?: number } & Record<string, unknown>) => string;
	colors: Record<string, string>;
};

export const lib: Record<string, Illustration> = {
	...typed.lib,
	...(extraLib as Record<string, Illustration>)
};
export const dotMark = typed.dotMark;
export const colors = typed.colors;
