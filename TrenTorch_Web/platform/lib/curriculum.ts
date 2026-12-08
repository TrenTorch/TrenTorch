import type { DomainId } from '$data/domains';

export type CurriculumTier = 'Foundations' | 'Core' | 'Frontier' | 'Systems';

export interface SubjectMeta {
	partId: string;
	slug: string;
	tier: CurriculumTier;
	short: string;
	figure: string;
	live?: boolean;
}

export const AI_SYSTEMS_META: SubjectMeta[] = [
	{
		partId: 'part-python',
		slug: 'python',
		tier: 'Foundations',
		short: 'Python',
		figure: 'stable-softmax'
	},
	{
		partId: 'part-mathematics',
		slug: 'mathematics',
		tier: 'Foundations',
		short: 'Maths',
		figure: 'mod-math'
	},
	{
		partId: 'part-data-science',
		slug: 'data-science',
		tier: 'Foundations',
		short: 'Data Science',
		figure: 'mod-data'
	},
	{
		partId: 'part-classical-ml',
		slug: 'classical-ml',
		tier: 'Core',
		short: 'Classical ML',
		figure: 'loss-landscape'
	},
	{
		partId: 'part-deep-learning',
		slug: 'deep-learning',
		tier: 'Core',
		short: 'Deep Learning',
		figure: 'neural-planes'
	},
	{
		partId: 'part-language-modelling-attention-llms',
		slug: 'modern-nlp',
		tier: 'Core',
		short: 'NLP',
		figure: 'attention-matrix'
	},
	{
		partId: 'part-reinforcement-learning',
		slug: 'reinforcement-learning',
		tier: 'Frontier',
		short: 'RL',
		figure: 'rl-rocket',
		live: true
	},
	{
		partId: 'part-computer-vision',
		slug: 'computer-vision',
		tier: 'Frontier',
		short: 'Vision',
		figure: 'cv-conv',
		live: true
	},
	{
		partId: 'part-agentic-systems',
		slug: 'agentic-genai',
		tier: 'Frontier',
		short: 'Agents',
		figure: 'computational-graph'
	},
	{
		partId: 'part-distributed-systems',
		slug: 'distributed-systems',
		tier: 'Systems',
		short: 'Distributed',
		figure: 'ring-allreduce'
	},
	{
		partId: 'part-production-reliability',
		slug: 'production-reliability',
		tier: 'Systems',
		short: 'Production',
		figure: 'prod-pipeline',
		live: true
	}
];

export const SUBJECT_BY_SLUG = new Map(AI_SYSTEMS_META.map((m) => [m.slug, m]));
export const SUBJECT_BY_PART_ID = new Map(AI_SYSTEMS_META.map((m) => [m.partId, m]));

export const FOLDER_TINTS: Record<DomainId, string> = {
	aisys: 't-peri',
	inference: 't-sky',
	gpu: 't-ink',
	software: 't-stone',
	papers: 't-clay',
	'system-design': 't-sage',
	robotics: 't-dust'
};

// The sub-sections named on each hub card, taken from the chapter and track names in the curriculum data.
export const FOLDER_TOPICS: Partial<Record<DomainId, string[]>> = {
	aisys: ['Data science and maths', 'Deep learning', 'Modern NLP', 'Reinforcement learning'],
	inference: ['Attention variants and the KV cache', 'Inference optimization', 'Interpretability'],
	gpu: [
		'SIMT and the memory hierarchy',
		'Coalescing and shared memory',
		'Reductions, scans and matmul',
		'Multi-GPU and NCCL'
	],
	software: ['Greedy', 'Dynamic programming', 'Graphs', 'Binary trees'],
	papers: ['Transformers and LLMs', 'Computer vision', 'Reinforcement learning', 'Agentic systems']
};

export const FOLDER_COVERS: Record<DomainId, string> = {
	aisys: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><rect x="8" y="30" width="8" height="8" rx="1" fill="#D11F1F" stroke="#D11F1F"/><rect x="17" y="30" width="8" height="8" rx="1"/><rect x="26" y="30" width="8" height="8" rx="1"/><rect x="35" y="30" width="8" height="8" rx="1"/><rect x="8" y="39" width="8" height="8" rx="1" fill="#F8DADA"/><rect x="17" y="39" width="8" height="8" rx="1" fill="#D11F1F" stroke="#D11F1F"/><rect x="26" y="39" width="8" height="8" rx="1"/><rect x="35" y="39" width="8" height="8" rx="1"/><rect x="8" y="48" width="8" height="8" rx="1"/><rect x="17" y="48" width="8" height="8" rx="1" fill="#F8DADA"/><rect x="26" y="48" width="8" height="8" rx="1" fill="#D11F1F" stroke="#D11F1F"/><rect x="35" y="48" width="8" height="8" rx="1"/><rect x="8" y="57" width="8" height="8" rx="1" fill="#F8DADA"/><rect x="17" y="57" width="8" height="8" rx="1"/><rect x="26" y="57" width="8" height="8" rx="1"/><rect x="35" y="57" width="8" height="8" rx="1" fill="#D11F1F" stroke="#D11F1F"/><path d="M48 48h14M58 44l4 4-4 4"/><rect x="70" y="10" width="64" height="24" rx="3" fill="#FBF9F5"/><path d="M78 18h12M78 22h20M78 26h14M110 16l12 6-12 6" stroke-width="1"/><circle cx="124" cy="22" r="3" fill="#D11F1F" stroke="#D11F1F"/><path d="M70 40h64" stroke-width="2.2"/><rect x="70" y="46" width="64" height="24" rx="3" fill="#FBF9F5"/><path d="M78 54v8M86 52v12M94 56v6M102 52v12M110 54v8M118 56v6" stroke-width="1.6"/><path d="M70 76h64" stroke-width="2.2"/><path d="M102 94V80M102 80l-4 5M102 80l4 5"/><path d="M138 80V22" stroke="#D11F1F" stroke-dasharray="2 3"/><path d="M134 22h4M134 80h4" stroke="#D11F1F"/></svg><span class="f-name">ML</span></span>`,
	inference: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="20" y="22" width="15" height="11" rx="2"/><rect x="39" y="22" width="15" height="11" rx="2"/><rect x="58" y="22" width="15" height="11" rx="2"/><rect x="77" y="22" width="15" height="11" rx="2"/><rect x="96" y="22" width="15" height="11" rx="2"/><rect x="115" y="22" width="15" height="11" rx="2" fill="#D11F1F" stroke="#D11F1F"/><path d="M134 27.5h8M139 24.5l3 3-3 3" stroke="#D11F1F"/><rect x="20" y="50" width="15" height="8" rx="1.5"/><rect x="39" y="50" width="15" height="8" rx="1.5"/><rect x="58" y="50" width="15" height="8" rx="1.5"/><rect x="77" y="50" width="15" height="8" rx="1.5" fill="#F8DADA"/><rect x="96" y="50" width="15" height="8" rx="1.5" fill="#F8DADA"/><rect x="115" y="50" width="15" height="8" rx="1.5" fill="#D11F1F" stroke="#D11F1F"/><rect x="20" y="61" width="15" height="8" rx="1.5"/><rect x="39" y="61" width="15" height="8" rx="1.5"/><rect x="58" y="61" width="15" height="8" rx="1.5"/><rect x="77" y="61" width="15" height="8" rx="1.5" fill="#F8DADA"/><rect x="96" y="61" width="15" height="8" rx="1.5" fill="#F8DADA"/><rect x="115" y="61" width="15" height="8" rx="1.5" fill="#D11F1F" stroke="#D11F1F"/><rect x="20" y="72" width="15" height="8" rx="1.5"/><rect x="39" y="72" width="15" height="8" rx="1.5"/><rect x="58" y="72" width="15" height="8" rx="1.5"/><rect x="77" y="72" width="15" height="8" rx="1.5" fill="#F8DADA"/><rect x="96" y="72" width="15" height="8" rx="1.5" fill="#F8DADA"/><rect x="115" y="72" width="15" height="8" rx="1.5" fill="#D11F1F" stroke="#D11F1F"/><path d="M20 44h110" stroke-dasharray="2 3" stroke-width="1"/></svg><span class="f-name">Inference</span></span>`,
	gpu: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><polygon points="75.0,27.0 108.0,46.0 75.0,65.0 42.0,46.0" fill="#FBF9F5"/><polygon points="42.0,46.0 75.0,65.0 75.0,101.0 42.0,82.0" fill="#FBF9F5"/><polygon points="108.0,46.0 75.0,65.0 75.0,101.0 108.0,82.0" fill="#FBF9F5"/><polygon points="75.0,39.7 86.0,46.0 75.0,52.3 64.0,46.0" fill="#D11F1F" stroke="#D11F1F"/><polygon points="97.0,64.3 86.0,70.7 86.0,82.7 97.0,76.3" fill="#F8DADA"/><polygon points="53.0,64.3 64.0,70.7 64.0,82.7 53.0,76.3" fill="#F8DADA"/><path d="M86.0 33.3L53.0 52.3M64.0 33.3L97.0 52.3M53.0 52.3L53.0 88.3M42.0 58.0L75.0 77.0M97.0 52.3L97.0 88.3M108.0 58.0L75.0 77.0M97.0 39.7L64.0 58.7M53.0 39.7L86.0 58.7M64.0 58.7L64.0 94.7M42.0 70.0L75.0 89.0M86.0 58.7L86.0 94.7M108.0 70.0L75.0 89.0" stroke-width=".8"/><polygon points="75.0,27.0 108.0,46.0 108.0,82.0 75.0,101.0 42.0,82.0 42.0,46.0" stroke-width="1.4"/><path d="M42.0 46.0L75.0 65.0L108.0 46.0M75.0 65.0L75.0 101.0" stroke-width="1.4"/></svg><span class="f-name">GPU Programming</span></span>`,
	software: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="64" y="6" width="22" height="16"/><rect x="24" y="44" width="22" height="16"/><rect x="104" y="44" width="22" height="16" fill="#D11F1F" stroke="#D11F1F"/><rect x="4" y="80" width="22" height="16"/><rect x="44" y="80" width="22" height="16"/><path d="M75 22L35 44M75 22l40 22M35 60L15 80M35 60l20 20"/></svg><span class="f-name">DSA Sheet</span></span>`,
	papers: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="30" y="4" width="78" height="92" fill="#FBF9F5"/><path d="M42 20h54M42 30h54M42 40h40" stroke-width="1"/><path d="M42 30h54" stroke="#D11F1F" stroke-width="6" opacity=".3"/><ellipse cx="68" cy="68" rx="24" ry="12" stroke="#D11F1F"/><path d="M58 70h20" /><path d="M96 66l30-8" stroke="#D11F1F"/></svg><span class="f-name">Research Papers</span></span>`,
	'system-design': `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="6" y="40" width="26" height="20"/><path d="M32 50h18M50 50l18-26M50 50l18 26M50 50h18"/><rect x="68" y="14" width="30" height="18"/><rect x="68" y="42" width="30" height="18" fill="#D11F1F" stroke="#D11F1F"/><rect x="68" y="70" width="30" height="18"/><path d="M98 23l22 27M98 51h22M98 79l22-29"/><ellipse cx="134" cy="40" rx="14" ry="5"/><path d="M120 40v20c0 3 6 5 14 5s14-2 14-5V40"/></svg><span class="f-name">System Design &amp; Architecture</span></span>`,
	robotics: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M20 92h60"/><rect x="38" y="80" width="24" height="12"/><path d="M50 80L78 40L120 30" stroke-width="2.2"/><circle cx="50" cy="80" r="5" fill="#FBF9F5"/><circle cx="78" cy="40" r="5" fill="#D11F1F" stroke="#D11F1F"/><circle cx="120" cy="30" r="4" fill="#FBF9F5"/><path d="M120 30l12-8M120 30l14 4"/><path d="M84 58a12 12 0 0 0 6-16" stroke="#D11F1F" stroke-dasharray="2 3"/></svg><span class="f-name">Robotics</span></span>`
};

export type DifficultyCode = 'b' | 'i' | 'a' | 'm';

export const DIFFICULTY_LABEL: Record<DifficultyCode, string> = {
	b: 'Beginner',
	i: 'Intermediate',
	a: 'Advanced',
	m: 'Mastery'
};

export function toDifficultyCode(
	value?: 'Easy' | 'Medium' | 'Hard' | 'Beginner' | 'Intermediate' | 'Advanced' | 'Mastery'
): DifficultyCode | '' {
	switch (value) {
		case 'Easy':
		case 'Beginner':
			return 'b';
		case 'Medium':
		case 'Intermediate':
			return 'i';
		case 'Hard':
		case 'Advanced':
			return 'a';
		case 'Mastery':
			return 'm';
		default:
			return '';
	}
}
