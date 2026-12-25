import { aisysProblemTheoryRefs, listAllAisysChapters } from '$processes/aisys-theory/read-theory';
import { listCudaChapters } from '$processes/cuda/read-course';
import { problemTheoryRefs } from '$processes/cuda/theory-links';
import { listTheorySteps } from '$processes/dsa-theory/read-theory';
import type { GeneratedQuestion } from '$processes/ide-content/curriculum-index';
import { listInferenceChapters } from '$processes/inference/read-theory';
import { inferenceProblemTheoryRefs } from '$processes/inference/theory-links';

/** The theory chapter that teaches a problem: its title and site path. */
export interface TheoryRef {
	name: string;
	path: string;
}

let titles: {
	dsa: Map<string, string>;
	inference: Map<string, string>;
	aisys: Map<string, string>;
	cuda: Map<string, string>;
};

function chapterTitles() {
	titles ??= {
		dsa: new Map(listTheorySteps().map((s) => [s.step, s.title])),
		inference: new Map(listInferenceChapters().map((c) => [c.id, c.title])),
		aisys: new Map(listAllAisysChapters().map((c) => [`${c.subject}/${c.id}`, c.title])),
		cuda: new Map(listCudaChapters().map((c) => [c.id, c.title]))
	};
	return titles;
}

/** The chapter of the DSA sheet, Inference or ML theory that covers this question, if one does. */
export function questionTheoryRef(question: GeneratedQuestion): TheoryRef | undefined {
	const t = chapterTitles();
	if (question.theory) {
		const { step } = question.theory;
		return {
			name: t.dsa.get(step) ?? step,
			path: `/modules/software/theory/${step}`
		};
	}
	const inference = inferenceProblemTheoryRefs().get(question.id)?.[0];
	if (inference) {
		return {
			name: t.inference.get(inference.chapterId) ?? inference.chapter,
			path: `/modules/inference/theory/${inference.chapter}`
		};
	}
	const aisys = aisysProblemTheoryRefs().get(question.id)?.[0];
	if (aisys) {
		return {
			name: t.aisys.get(`${aisys.subject}/${aisys.chapterId}`) ?? aisys.chapter,
			path: `/modules/aisys/${aisys.subject}/theory/${aisys.chapter}`
		};
	}
	return undefined;
}

/** The chapter of the CUDA course that practises problem `CU-xxx`. */
export function cudaTheoryRef(problemId: string): TheoryRef | undefined {
	const ref = problemTheoryRefs().get(problemId)?.[0];
	if (!ref) return undefined;
	return {
		name: chapterTitles().cuda.get(ref.chapterId) ?? ref.chapter,
		path: `/modules/gpu/theory/${ref.chapter}`
	};
}
