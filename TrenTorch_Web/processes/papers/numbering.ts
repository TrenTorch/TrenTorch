import type { GuideSection } from './types';

/** Display numbers: depth-1 sections count 1, 2, 3; depth-2 ones are "2.1" under the last depth-1. */
export function sectionNumbers(sections: Pick<GuideSection, 'depth'>[]): string[] {
	let major = 0;
	let minor = 0;
	return sections.map((s) => {
		if (s.depth === 1 || major === 0) {
			major += 1;
			minor = 0;
			return String(major);
		}
		minor += 1;
		return `${major}.${minor}`;
	});
}
