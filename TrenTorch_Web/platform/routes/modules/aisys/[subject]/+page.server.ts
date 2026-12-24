import { listAisysChapters } from '$processes/aisys-theory/read-theory';
import { theoryTopics } from '$processes/dsa-theory/theory-topics';
import type { PageServerLoad } from './$types';

export const prerender = true;

// The theory chapters of this subject, so the page can put a Read card on the section each one belongs to.
export const load: PageServerLoad = ({ params }) => ({
	theory: listAisysChapters(params.subject).map(({ step, title, section, estMinutes, file }) => ({
		step,
		title,
		section,
		estMinutes,
		topics: theoryTopics(file)
	}))
});
