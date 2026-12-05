import { cudaListEntries } from '$processes/cuda/cuda-course-index';
import { listCudaChapters } from '$processes/cuda/read-course';
import { readPaperTopics } from '$processes/papers/read-papers';
import type { PageServerLoad } from './$types';

export const prerender = true;

// Only what the hub cards need: ids to count what is solved and track/chapter totals.
export const load: PageServerLoad = () => {
	const paperTopics = readPaperTopics();
	const papers = paperTopics.flatMap((topic) => topic.papers);
	return {
		cudaIds: cudaListEntries().map((entry) => entry.id),
		cudaChapters: listCudaChapters().length,
		paperTracks: paperTopics.length,
		paperCount: papers.length,
		paperExerciseIds: papers.flatMap((paper) => paper.implementations.map((impl) => impl.slug))
	};
};
