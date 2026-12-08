import { cudaListEntries } from '$processes/cuda/cuda-course-index';
import { loadPotdSummaries } from '$processes/potd/load-potd-summaries';
import type { PageServerLoad } from './$types';

// Feeds the Problem of the Day banner. Which entry is "today" is decided in the
// browser, from the visitor's own date. Also lists the CUDA problems, which live
// outside the question index, so the GPU domain shows up in the domain list.
export const load: PageServerLoad = () => ({
	potdSummaries: loadPotdSummaries(),
	cuda: cudaListEntries().map(({ id, title, difficulty, stage }) => ({
		id,
		title,
		difficulty,
		stage
	}))
});
