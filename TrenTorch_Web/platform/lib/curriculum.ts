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
	aisys: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><circle cx="12" cy="30" r="2.6" fill="none" stroke="currentColor"/><circle cx="20" cy="40" r="2.6" fill="none" stroke="currentColor"/><circle cx="10" cy="50" r="2.6" fill="#D11F1F" stroke="#D11F1F"/><circle cx="22" cy="58" r="2.6" fill="none" stroke="currentColor"/><circle cx="14" cy="68" r="2.6" fill="none" stroke="currentColor"/><circle cx="26" cy="48" r="2.6" fill="#D11F1F" stroke="#D11F1F"/><circle cx="28" cy="30" r="2.6" fill="none" stroke="currentColor"/><path d="M34 50h10M40 46l4 4-4 4"/><path d="M58 30L80 22" stroke-width=".6" opacity=".55"/><path d="M58 30L80 42" stroke-width=".6" opacity=".55"/><path d="M58 30L80 58" stroke-width=".6" opacity=".55"/><path d="M58 30L80 78" stroke-width=".6" opacity=".55"/><path d="M58 50L80 22" stroke-width=".6" opacity=".55"/><path d="M58 50L80 42" stroke-width=".6" opacity=".55"/><path d="M58 50L80 58" stroke-width=".6" opacity=".55"/><path d="M58 50L80 78" stroke-width=".6" opacity=".55"/><path d="M58 70L80 22" stroke-width=".6" opacity=".55"/><path d="M58 70L80 42" stroke-width=".6" opacity=".55"/><path d="M58 70L80 58" stroke-width=".6" opacity=".55"/><path d="M58 70L80 78" stroke-width=".6" opacity=".55"/><path d="M80 22L102 38" stroke-width=".6" opacity=".55"/><path d="M80 22L102 62" stroke-width=".6" opacity=".55"/><path d="M80 42L102 38" stroke-width=".6" opacity=".55"/><path d="M80 42L102 62" stroke-width=".6" opacity=".55"/><path d="M80 58L102 38" stroke-width=".6" opacity=".55"/><path d="M80 58L102 62" stroke-width=".6" opacity=".55"/><path d="M80 78L102 38" stroke-width=".6" opacity=".55"/><path d="M80 78L102 62" stroke-width=".6" opacity=".55"/><path d="M58 50L80 42L102 62" stroke="#D11F1F" stroke-width="1.6"/><circle cx="58" cy="30" r="4.2" fill="var(--tint, #fff)"/><circle cx="58" cy="50" r="4.2" fill="var(--tint, #fff)"/><circle cx="58" cy="70" r="4.2" fill="var(--tint, #fff)"/><circle cx="80" cy="22" r="4.2" fill="var(--tint, #fff)"/><circle cx="80" cy="42" r="4.2" fill="var(--tint, #fff)"/><circle cx="80" cy="58" r="4.2" fill="var(--tint, #fff)"/><circle cx="80" cy="78" r="4.2" fill="var(--tint, #fff)"/><circle cx="102" cy="38" r="4.2" fill="var(--tint, #fff)"/><circle cx="102" cy="62" r="4.2" fill="var(--tint, #fff)"/><circle cx="58" cy="50" r="4.2" fill="#D11F1F" stroke="#D11F1F"/><circle cx="80" cy="42" r="4.2" fill="#D11F1F" stroke="#D11F1F"/><circle cx="102" cy="62" r="4.2" fill="#D11F1F" stroke="#D11F1F"/><path d="M118 26v50h26"/><path d="M122 32C128 56 134 66 142 70" stroke="#D11F1F" stroke-width="1.6"/><circle cx="142" cy="70" r="2.8" fill="#D11F1F" stroke="#D11F1F"/></svg><span class="f-name">ML</span></span>`,
	inference: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><rect x="10" y="10" width="18" height="12" rx="2"/><rect x="32" y="10" width="18" height="12" rx="2"/><rect x="54" y="10" width="18" height="12" rx="2"/><rect x="76" y="10" width="18" height="12" rx="2"/><rect x="98" y="10" width="18" height="12" rx="2" fill="#D11F1F" stroke="#D11F1F"/><path d="M120 16h18M133 11l5 5-5 5" stroke="#D11F1F"/><path d="M19 22v10" stroke-width=".9" stroke-dasharray="2 2"/><path d="M41 22v10" stroke-width=".9" stroke-dasharray="2 2"/><path d="M63 22v10" stroke-width=".9" stroke-dasharray="2 2"/><path d="M85 22v10" stroke-width=".9" stroke-dasharray="2 2"/><path d="M107 22v10" stroke-width=".9" stroke-dasharray="2 2"/><rect x="10" y="34" width="18" height="10" rx="1.5"/><rect x="32" y="34" width="18" height="10" rx="1.5"/><rect x="54" y="34" width="18" height="10" rx="1.5"/><rect x="76" y="34" width="18" height="10" rx="1.5"/><rect x="98" y="34" width="18" height="10" rx="1.5" fill="#D11F1F" stroke="#D11F1F"/><rect x="10" y="47" width="18" height="10" rx="1.5"/><rect x="32" y="47" width="18" height="10" rx="1.5"/><rect x="54" y="47" width="18" height="10" rx="1.5"/><rect x="76" y="47" width="18" height="10" rx="1.5"/><rect x="98" y="47" width="18" height="10" rx="1.5" fill="#D11F1F" stroke="#D11F1F"/><rect x="10" y="60" width="18" height="10" rx="1.5"/><rect x="32" y="60" width="18" height="10" rx="1.5"/><rect x="54" y="60" width="18" height="10" rx="1.5"/><rect x="76" y="60" width="18" height="10" rx="1.5"/><rect x="98" y="60" width="18" height="10" rx="1.5" fill="#D11F1F" stroke="#D11F1F"/><path d="M107 78C107 92 19 92 19 80" stroke="#D11F1F" stroke-dasharray="3 3"/><path d="M15 85l4-5 4 5" stroke="#D11F1F"/></svg><span class="f-name">Inference</span></span>`,
	gpu: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><polygon points="75.0,27.0 108.0,46.0 75.0,65.0 42.0,46.0" fill="#FBF9F5"/><polygon points="42.0,46.0 75.0,65.0 75.0,101.0 42.0,82.0" fill="#FBF9F5"/><polygon points="108.0,46.0 75.0,65.0 75.0,101.0 108.0,82.0" fill="#FBF9F5"/><polygon points="75.0,39.7 86.0,46.0 75.0,52.3 64.0,46.0" fill="#D11F1F" stroke="#D11F1F"/><polygon points="97.0,64.3 86.0,70.7 86.0,82.7 97.0,76.3" fill="#F8DADA"/><polygon points="53.0,64.3 64.0,70.7 64.0,82.7 53.0,76.3" fill="#F8DADA"/><path d="M86.0 33.3L53.0 52.3M64.0 33.3L97.0 52.3M53.0 52.3L53.0 88.3M42.0 58.0L75.0 77.0M97.0 52.3L97.0 88.3M108.0 58.0L75.0 77.0M97.0 39.7L64.0 58.7M53.0 39.7L86.0 58.7M64.0 58.7L64.0 94.7M42.0 70.0L75.0 89.0M86.0 58.7L86.0 94.7M108.0 70.0L75.0 89.0" stroke-width=".8"/><polygon points="75.0,27.0 108.0,46.0 108.0,82.0 75.0,101.0 42.0,82.0 42.0,46.0" stroke-width="1.4"/><path d="M42.0 46.0L75.0 65.0L108.0 46.0M75.0 65.0L75.0 101.0" stroke-width="1.4"/></svg><span class="f-name">GPU Programming</span></span>`,
	software: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="64" y="6" width="22" height="16"/><rect x="24" y="44" width="22" height="16"/><rect x="104" y="44" width="22" height="16" fill="#D11F1F" stroke="#D11F1F"/><rect x="4" y="80" width="22" height="16"/><rect x="44" y="80" width="22" height="16"/><path d="M75 22L35 44M75 22l40 22M35 60L15 80M35 60l20 20"/></svg><span class="f-name">DSA Sheet</span></span>`,
	papers: `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="30" y="4" width="78" height="92" fill="#FBF9F5"/><path d="M42 20h54M42 30h54M42 40h40" stroke-width="1"/><path d="M42 30h54" stroke="#D11F1F" stroke-width="6" opacity=".3"/><ellipse cx="68" cy="68" rx="24" ry="12" stroke="#D11F1F"/><path d="M58 70h20" /><path d="M96 66l30-8" stroke="#D11F1F"/></svg><span class="f-name">Research Papers</span></span>`,
	'system-design': `<span class="f-cover"><svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><rect x="6" y="38" width="22" height="24" rx="2"/><path d="M11 46h12M11 52h12M11 58h6"/><path d="M28 50h12" stroke="#D11F1F"/><circle cx="48" cy="50" r="8"/><path d="M44 46l8 8M44 54l8-8" stroke-width=".9"/><path d="M56 50L70 16"/><rect x="70" y="8" width="30" height="16" rx="2"/><path d="M76 16h18" stroke-width=".9"/><path d="M56 50L70 50"/><rect x="70" y="42" width="30" height="16" rx="2" fill="#D11F1F" stroke="#D11F1F"/><path d="M76 50h18" stroke-width=".9" stroke="#fff"/><path d="M56 50L70 84"/><rect x="70" y="76" width="30" height="16" rx="2"/><path d="M76 84h18" stroke-width=".9"/><path d="M100 16L116 50M100 50h16M100 84L116 50"/><ellipse cx="132" cy="40" rx="13" ry="5"/><path d="M119 40v22c0 3 6 5 13 5s13-2 13-5V40M119 51c0 3 6 5 13 5s13-2 13-5"/></svg><span class="f-name">System Design &amp; Architecture</span></span>`,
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
