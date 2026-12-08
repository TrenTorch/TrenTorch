export type CurriculumVisualizationId =
	| 'python-references'
	| 'array-broadcast'
	| 'deep-forward'
	| 'optimizer-step'
	| 'tokenizer'
	| 'transformer-block'
	| 'attention'
	| 'rl-update'
	| 'rl-episode'
	| 'convolution'
	| 'cnn-pipeline'
	| 'agent-loop'
	| 'rag-retrieval'
	| 'all-reduce'
	| 'pipeline-parallel'
	| 'reliability'
	| 'drift-monitor'
	| 'kv-cache'
	| 'batch-scheduler'
	| 'quantization'
	| 'roofline'
	| 'sampling'
	| 'sql-join'
	| 'decision-tree';

export type InteractionStyle = 'A' | 'B';

interface VisualizationAssignment {
	id: CurriculumVisualizationId;
	style: InteractionStyle;
}

const assignments: Record<string, Record<string, VisualizationAssignment>> = {
	python: {
		'Names & Objects': { id: 'python-references', style: 'B' },
		Broadcasting: { id: 'array-broadcast', style: 'A' }
	},
	'data-science': {
		'Joins & Aggregation': { id: 'sql-join', style: 'B' }
	},
	'classical-ml': {
		'Decision Trees': { id: 'decision-tree', style: 'B' }
	},
	'deep-learning': {
		Autograd: { id: 'deep-forward', style: 'A' },
		Optimizers: { id: 'optimizer-step', style: 'A' },
		'Attention Mechanisms': { id: 'attention', style: 'A' }
	},
	'modern-nlp': {
		Tokenization: { id: 'tokenizer', style: 'B' },
		Attention: { id: 'attention', style: 'A' },
		'Transformer Block': { id: 'transformer-block', style: 'B' }
	},
	'reinforcement-learning': {
		'Reinforcement Learning': { id: 'rl-update', style: 'A' },
		'Monte Carlo Methods': { id: 'rl-episode', style: 'B' }
	},
	'computer-vision': {
		Convolutions: { id: 'convolution', style: 'A' },
		'CNN Architecture': { id: 'cnn-pipeline', style: 'B' }
	},
	'agentic-genai': {
		'The Agent Loop': { id: 'agent-loop', style: 'B' },
		'Tool Calling': { id: 'agent-loop', style: 'B' },
		'Agent Memory': { id: 'rag-retrieval', style: 'B' }
	},
	'distributed-systems': {
		Quantization: { id: 'quantization', style: 'A' },
		'Parallelism (concept only)': { id: 'pipeline-parallel', style: 'B' }
	},
	'production-reliability': {
		'Monitoring & Drift': { id: 'drift-monitor', style: 'A' },
		'Deployment & Serving': { id: 'reliability', style: 'B' },
		'Guardrails, Retry and Evaluation': { id: 'reliability', style: 'B' },
		'Inference Optimization for Applications': { id: 'batch-scheduler', style: 'B' }
	},
	inference: {
		'Attention Mechanisms': { id: 'attention', style: 'A' },
		'KV Cache and Decoding': { id: 'kv-cache', style: 'B' },
		'Quantization and Numerical Efficiency': { id: 'quantization', style: 'A' },
		'Batching and Serving Metrics': { id: 'batch-scheduler', style: 'B' },
		'Decoding Control': { id: 'sampling', style: 'A' },
		'Inference Optimization': { id: 'roofline', style: 'A' }
	}
};

export function curriculumVisualizationFor(
	scope: string | undefined,
	chapterTitle: string
): VisualizationAssignment | undefined {
	return scope ? assignments[scope]?.[chapterTitle] : undefined;
}
