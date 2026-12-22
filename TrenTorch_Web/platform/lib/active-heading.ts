export interface HeadingPosition {
	id: string;
	/** Distance in px from the top of the viewport to the top of the heading's section. */
	top: number;
}

/**
 * Picks the heading a reader is "on" for a table of contents.
 *
 * A heading counts as reached once its top has scrolled up to `line`, which is where the browser puts a
 * section after you follow a link to it (the page's scroll-padding plus the section's scroll-margin). The
 * current heading is the last one reached, so a link click always highlights the section it scrolled to.
 *
 * The last sections of a page can be too short to ever reach `line`, because the page runs out of room to
 * scroll. At the bottom of the page a heading in the top half of the screen counts as reached instead.
 *
 * Returns null when no heading has been reached yet, for example above the first section.
 */
export function pickActiveHeading(
	headings: HeadingPosition[],
	line: number,
	pageEnd: { atEnd: boolean; viewportHeight: number }
): string | null {
	// A few pixels of slack: a section that a link scrolled to can sit a fraction of a pixel below the line.
	const reached = line + 8;
	const limit = pageEnd.atEnd ? Math.max(reached, pageEnd.viewportHeight / 2) : reached;
	let active: string | null = null;
	for (const heading of headings) {
		if (heading.top <= limit) active = heading.id;
	}
	return active;
}
