// Local calendar day, so a solve at 11pm counts for the day the person saw
// (same rule as the activity graph on the account page).
function dayNumber(date: Date): number {
	return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

/**
 * Days in a row with at least one solve, counting back from today. A streak is
 * still alive if today has no solve yet but yesterday does, so it only resets
 * after a full empty day.
 */
export function currentStreak(solvedAt: readonly string[], now: Date = new Date()): number {
	const days = new Set(solvedAt.map((iso) => dayNumber(new Date(iso))));
	let day = dayNumber(now);
	if (!days.has(day)) day -= 1;
	let streak = 0;
	while (days.has(day)) {
		streak += 1;
		day -= 1;
	}
	return streak;
}
