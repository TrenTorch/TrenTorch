import { curriculum } from '$data/questions';
import { dsaSteps } from '$data/dsa-sheet';
import type { ProblemsetDifficulty, ProblemsetModule, ProblemsetProblem } from '$data/problemset';
import { AI_SYSTEMS_META } from './curriculum';

/** The slim CUDA list the Problemset server load hands to the page. */
export interface CudaProblemSummary {
	id: string;
	title: string;
	difficulty: ProblemsetDifficulty;
	stage: number;
}

export const GPU_MODULE_ID = 'track-gpu';
export const DSA_MODULE_ID = 'track-software';

export interface CurriculumDomains {
	modules: ProblemsetModule[];
	problems: ProblemsetProblem[];
	/** Domain id -> the figure from the illustration library used as its plate. */
	plates: Record<string, string>;
}

const toDifficulty = (d: string): ProblemsetDifficulty =>
	d === 'Easy' || d === 'Beginner'
		? 'Beginner'
		: d === 'Medium' || d === 'Intermediate'
			? 'Intermediate'
			: 'Advanced';

/**
 * Every domain that has questions in the curriculum but none in the Problemset itself: the other AI Systems
 * subjects, Inference, GPU/CUDA and the DSA Sheet. Counts are computed from the data, never typed in.
 */
export function buildCurriculumDomains(
	existingModuleIds: ReadonlySet<string>,
	cuda: CudaProblemSummary[]
): CurriculumDomains {
	const modules: ProblemsetModule[] = [];
	const problems: ProblemsetProblem[] = [];
	const plates: Record<string, string> = {};
	let order = 100000;

	for (const part of curriculum) {
		if (part.id === 'part-research-papers' || existingModuleIds.has(part.id)) continue;
		const rows = (part.sections ?? []).flatMap((sec) =>
			sec.tracks.flatMap((tr) => tr.questions.map((q) => ({ q, topic: sec.name, track: tr.name })))
		);
		if (rows.length === 0) continue;
		const meta = AI_SYSTEMS_META.find((m) => m.partId === part.id);
		modules.push({
			id: part.id,
			title: part.title,
			description: `${part.title} problems from the curriculum`,
			learningPartId: part.id
		});
		plates[part.id] = meta?.figure ?? (part.id === 'part-inference' ? 'inference' : 'mod-data');
		for (const { q, topic } of rows) {
			problems.push({
				slug: q.slug,
				title: q.title,
				difficulty: toDifficulty(q.difficulty),
				kind: 'direct',
				moduleId: part.id,
				topic,
				caseCompany: null,
				tools: [],
				order: order++
			});
		}
	}

	if (cuda.length > 0) {
		modules.push({
			id: GPU_MODULE_ID,
			title: 'GPU Programming',
			description: 'CUDA kernels and GPU performance problems',
			learningPartId: GPU_MODULE_ID
		});
		plates[GPU_MODULE_ID] = 'kernel-3d';
		for (const p of cuda) {
			problems.push({
				slug: p.id,
				title: p.title,
				difficulty: p.difficulty,
				kind: 'direct',
				moduleId: GPU_MODULE_ID,
				topic: `CUDA stage ${p.stage}`,
				caseCompany: null,
				tools: [],
				order: order++
			});
		}
	}

	const dsaRows = dsaSteps.flatMap((step) =>
		step.topics.flatMap((t) => t.questions.map((q) => ({ q, topic: step.title })))
	);
	if (dsaRows.length > 0) {
		modules.push({
			id: DSA_MODULE_ID,
			title: 'DSA Sheet',
			description: 'Data structures and algorithms, step by step',
			learningPartId: DSA_MODULE_ID
		});
		plates[DSA_MODULE_ID] = 'dsa-search';
		for (const { q, topic } of dsaRows) {
			problems.push({
				slug: q.id,
				title: q.title,
				difficulty: toDifficulty(q.difficulty),
				kind: 'direct',
				moduleId: DSA_MODULE_ID,
				topic,
				caseCompany: null,
				tools: [],
				order: order++
			});
		}
	}

	return { modules, problems, plates };
}
