<script lang="ts">
	import VisualizationShell from './VisualizationShell.svelte';
	import type {
		CurriculumVisualizationId,
		InteractionStyle
	} from '../../lib/curriculum-visualizations';

	let { id, style }: { id: CurriculumVisualizationId; style: InteractionStyle } = $props();

	const copy: Record<CurriculumVisualizationId, { title: string; description: string }> = {
		'python-references': {
			title: 'Names, references and mutation',
			description:
				'Assign b = a, then mutate through a. Follow the references to see why both names change while a shallow copy does not.'
		},
		'array-broadcast': {
			title: 'Broadcasting aligns dimensions from the right',
			description:
				'Change the row and column shapes. A dimension is compatible when the sizes match or one of them is 1.'
		},
		'deep-forward': {
			title: 'Forward pass and gradient signal',
			description:
				'Change x and follow it through an affine layer, ReLU and sigmoid. The readout computes the binary cross-entropy gradient for the output weight.'
		},
		'optimizer-step': {
			title: 'One optimizer update',
			description:
				'Compare plain SGD with momentum on the same gradient sequence. The parameter value is calculated from the update rule at each step.'
		},
		tokenizer: {
			title: 'Greedy WordPiece tokenization',
			description:
				'Edit the sentence and watch a toy longest-match WordPiece vocabulary split each word into an initial piece and continuation pieces.'
		},
		'transformer-block': {
			title: 'Inside a decoder transformer block',
			description:
				'Advance through causal self-attention, the feed-forward layer and residual paths. Earlier tokens are visible to each query; future tokens are masked.'
		},
		attention: {
			title: 'Scaled dot-product attention',
			description:
				'Change the key dimension to see how dividing scores by √d keeps softmax from collapsing onto one key.'
		},
		'rl-update': {
			title: 'Q-learning update',
			description:
				'Change α and reward. The temporal-difference target and updated action value follow the Q-learning equation.'
		},
		'rl-episode': {
			title: 'Lunar lander episode trace',
			description:
				'Advance a fixed policy trace one action at a time. Each action changes position and reward; a later episode follows the learned safer route.'
		},
		convolution: {
			title: 'A filter moves across an image',
			description:
				'Choose an edge or blur kernel and step across the input. Each output cell is the actual sum of element-wise products.'
		},
		'cnn-pipeline': {
			title: 'From pixels to feature maps',
			description:
				'Step through convolution, activation and pooling. Feature-map sizes are computed from the current input and kernel dimensions.'
		},
		'agent-loop': {
			title: 'Agent tool execution',
			description:
				'Step through a deterministic trace: the agent selects a tool, receives its result, checks the observation and decides whether to finish.'
		},
		'rag-retrieval': {
			title: 'Retrieval before generation',
			description:
				'Change the query and top-k. Inspect which indexed passages are retrieved and which source snippets enter the answer context.'
		},
		'all-reduce': {
			title: 'Ring AllReduce',
			description:
				'Advance the reduce-scatter and all-gather phases. Each rank sends one gradient bucket to its neighbor; the final result is the mean gradient.'
		},
		'pipeline-parallel': {
			title: 'Pipeline parallel schedule',
			description:
				'Step microbatches through four model stages. The timeline shows stage utilization and the fill/drain bubbles.'
		},
		reliability: {
			title: 'Retries, fallback and request outcomes',
			description:
				'Run a deterministic batch under an upstream fault. Retry budget changes recovery, tail latency and the number of failed requests.'
		},
		'drift-monitor': {
			title: 'Feature drift monitor',
			description:
				'Shift the incoming feature distribution and compare it with the training reference using a simple population stability index.'
		},
		'kv-cache': {
			title: 'KV cache growth during decode',
			description:
				'Grow the context and batch. Cache memory is calculated from layers, key/value heads, head dimension and bytes per value.'
		},
		'batch-scheduler': {
			title: 'Continuous batching scheduler',
			description:
				'Change the active batch size and prompt mix. The schedule separates parallel prefill work from one-token-at-a-time decode.'
		},
		quantization: {
			title: 'Uniform quantization step size',
			description:
				'Change bit width and range. The visual maps values to the nearest representable level and reports the resulting mean squared error.'
		},
		roofline: {
			title: 'Roofline performance estimate',
			description:
				'Change arithmetic intensity. Achievable throughput is the lower of the compute roof and bandwidth roof.'
		},
		sampling: {
			title: 'Temperature changes sampling probabilities',
			description:
				'Adjust temperature and recompute softmax probabilities from fixed logits before sampling the next token.'
		},
		'sql-join': {
			title: 'Join rows by key',
			description:
				'Choose inner or left join and inspect how matching keys form output rows, including unmatched rows preserved by the left join.'
		},
		'decision-tree': {
			title: 'Decision tree split',
			description:
				'Move the threshold and see the samples assigned to each child. Gini impurity and weighted split impurity update from the partition.'
		}
	};

	let step = $state(0);
	let episodeNumber = $state(1);
	let enabled = $state(false);
	let inputValue = $state(0.8);
	let alpha = $state(0.25);
	let reward = $state(1.5);
	let qValue = $state(0.4);
	let nextValue = $state(0.7);
	let sentence = $state('attention is all you need');
	let keyDimension = $state(64);
	let optimizer = $state<'sgd' | 'momentum'>('momentum');
	let optimizerSteps = $state(0);
	let broadcastRows = $state(4);
	let broadcastColumns = $state(3);
	let bitWidth = $state(4);
	let temperature = $state(1);
	let arithmeticIntensity = $state(12);
	let contextTokens = $state(2048);
	let batchSize = $state(4);
	let retryBudget = $state(1);
	let faultEnabled = $state(true);
	let load = $state(48);
	let driftShift = $state(0);
	let joinType = $state<'inner' | 'left'>('inner');
	let query = $state('vector search');
	let topK = $state(2);
	let kernelKind = $state<'edge' | 'blur'>('edge');
	let treeThreshold = $state(4);

	const qTarget = $derived(reward + 0.9 * nextValue);
	const qUpdated = $derived(qValue + alpha * (qTarget - qValue));
	const hidden = $derived(Math.max(0, 1.3 * inputValue - 0.2));
	const prediction = $derived(1 / (1 + Math.exp(-(1.4 * hidden - 0.1))));
	const outputGradient = $derived(prediction - 1);
	const outputWeightGradient = $derived(outputGradient * hidden);
	const softmaxProbabilities = $derived.by(() => {
		const logits = [2.2, 1.4, 0.7];
		const scaled = logits.map((x) => x / Math.sqrt(keyDimension));
		const max = Math.max(...scaled);
		const exps = scaled.map((x) => Math.exp(x - max));
		const sum = exps.reduce((a, b) => a + b, 0);
		return exps.map((x) => x / sum);
	});
	const wordPieces = $derived.by(() => tokenize(sentence));
	const sampled = $derived.by(() => {
		const logits = [2.5, 1.8, 0.4, -0.2].map((x) => x / temperature);
		const max = Math.max(...logits);
		const exps = logits.map((x) => Math.exp(x - max));
		const sum = exps.reduce((a, b) => a + b, 0);
		return exps.map((x) => x / sum);
	});
	const cacheGb = $derived((2 * 32 * batchSize * contextTokens * 8 * 128 * 2) / 1e9);
	const quant = $derived.by(() => {
		const levels = 2 ** bitWidth;
		const scale = 6 / (levels - 1);
		const values = [-2.8, -1.2, -0.1, 0.6, 1.7, 2.9];
		const rounded = values.map((x) =>
			Math.max(-3, Math.min(3, Math.round((x + 3) / scale) * scale - 3))
		);
		const mse = values.reduce((sum, x, i) => sum + (x - rounded[i]) ** 2, 0) / values.length;
		return { levels, scale, values, rounded, mse };
	});
	const roofline = $derived(Math.min(312, 1.8 * arithmeticIntensity));
	const requests = $derived.by(() => {
		const n = 100;
		const baseFails = faultEnabled ? Math.floor(n * (load / 100) * 0.18) : 0;
		const recovered = Math.min(baseFails, Math.floor(baseFails * retryBudget * 0.66));
		const failed = baseFails - recovered;
		return { n, baseFails, recovered, failed, p95: 80 + load * 1.6 + retryBudget * 34 };
	});
	const driftDistributions = $derived.by(() => {
		const reference = Array.from({ length: 10 }, (_, i) => Math.exp(-((i - 4.5) ** 2) / 5));
		const live = Array.from({ length: 10 }, (_, i) =>
			Math.exp(-((i - (4.5 + driftShift)) ** 2) / 5)
		);
		const normalize = (xs: number[]) => {
			const total = xs.reduce((sum, x) => sum + x, 0);
			return xs.map((x) => x / total);
		};
		const p = normalize(reference);
		const q = normalize(live);
		const psi = p.reduce((sum, value, i) => {
			const a = Math.max(value, 1e-6);
			const b = Math.max(q[i], 1e-6);
			return sum + (b - a) * Math.log(b / a);
		}, 0);
		return { reference: p, live: q, psi };
	});
	const driftIndex = $derived(driftDistributions.psi);
	const optimizerTrace = $derived.by(() => {
		let parameter = 1;
		let velocity = 0;
		const gradients = [0.8, -0.4, 0.6, -0.2];
		return gradients.map((gradient, index) => {
			velocity = optimizer === 'momentum' ? 0.8 * velocity + gradient : gradient;
			parameter -= 0.1 * velocity;
			return { index, gradient, velocity, parameter };
		});
	});
	const activeEpisode = $derived(episodeNumber > 1);
	const episodePath = $derived(
		activeEpisode
			? [
					[1, 2],
					[1, 1],
					[2, 1],
					[3, 1],
					[4, 1],
					[5, 2]
				]
			: [
					[1, 2],
					[2, 2],
					[3, 2],
					[4, 2],
					[4, 1],
					[5, 2]
				]
	);
	const agentPosition = $derived(episodePath[Math.min(step, episodePath.length - 1)]);
	const episodeReward = $derived(
		Math.min(step, 5) * -1 + (step >= 5 ? 10 : 0) - (!activeEpisode && step >= 3 ? 5 : 0)
	);
	const currentConv = $derived.by(() => {
		const image = [
			[0, 0, 0, 0, 0],
			[0, 1, 1, 0, 0],
			[0, 1, 1, 0, 0],
			[0, 0, 0, 0, 0],
			[0, 0, 0, 0, 0]
		];
		const filter =
			kernelKind === 'edge'
				? [
						[-1, 0, 1],
						[-1, 0, 1],
						[-1, 0, 1]
					]
				: [
						[1, 1, 1],
						[1, 1, 1],
						[1, 1, 1]
					].map((r) => r.map((x) => x / 9));
		const outputs: number[][] = [];
		for (let y = 0; y < 3; y++) {
			const row: number[] = [];
			for (let x = 0; x < 3; x++) {
				let total = 0;
				for (let ky = 0; ky < 3; ky++)
					for (let kx = 0; kx < 3; kx++) total += image[y + ky][x + kx] * filter[ky][kx];
				row.push(total);
			}
			outputs.push(row);
		}
		return { image, filter, outputs, active: [step % 3, Math.floor(step / 3) % 3] };
	});
	const joinRows = $derived(joinType === 'left' ? 3 : 2);
	const treeLeft = $derived([2, 3, 3, 5, 6].filter((x) => x <= treeThreshold).length);
	const treeRight = $derived(5 - treeLeft);
	const gini = (n: number) => (n === 0 ? 0 : 1 - (n / 5) ** 2 - ((5 - n) / 5) ** 2);
	const weightedGini = $derived(
		(treeLeft / 5) * gini(treeLeft) + (treeRight / 5) * gini(treeRight)
	);
	const pipelineStage = $derived(step % 7);
	const ringPhase = $derived(step % 7);
	const tokensInCache = $derived(Math.min(5, Math.max(1, Math.round(contextTokens / 1024))));
	const batchTokens = $derived(Array.from({ length: Math.min(6, batchSize) }, (_, i) => i));
	const ragDocs = $derived.by(() => {
		const docs = [
			{ title: 'Vector index', terms: ['vector', 'search', 'embedding'] },
			{ title: 'Reranking stage', terms: ['rank', 'search', 'relevance'] },
			{ title: 'Cache policy', terms: ['cache', 'latency', 'reuse'] },
			{ title: 'Request limits', terms: ['api', 'limit', 'rate'] }
		];
		const words = query.toLowerCase().split(/\W+/).filter(Boolean);
		return docs
			.map((doc) => ({
				...doc,
				score: doc.terms.filter((term) =>
					words.some((word) => term.includes(word) || word.includes(term))
				).length
			}))
			.sort((a, b) => b.score - a.score)
			.slice(0, topK);
	});
	const stageNames = ['Embed', 'Attention', 'MLP', 'Norm'];
	const agentSteps = [
		{ name: 'Plan', detail: 'Find current API rate limit', actor: 'Agent' },
		{ name: 'Call tool', detail: 'search_docs(query)', actor: 'Tool' },
		{ name: 'Observe', detail: 'Two relevant passages returned', actor: 'Result' },
		{ name: 'Check', detail: 'The rate limit is stated in the source', actor: 'Agent' },
		{ name: 'Respond', detail: 'Answer with the retrieved source', actor: 'Done' }
	];

	function tokenize(text: string): string[] {
		const vocab = [
			'attention',
			'need',
			'transformer',
			'model',
			'machine',
			'learning',
			'you',
			'all',
			'is',
			'a',
			'##tion',
			'##ing',
			'##er'
		];
		const pieces: string[] = [];
		for (const raw of text.toLowerCase().trim().split(/\s+/).filter(Boolean)) {
			let rest = raw;
			let first = true;
			while (rest.length) {
				const match = vocab
					.filter(
						(word) =>
							(first ? !word.startsWith('##') : word.startsWith('##')) &&
							(first ? word : word.slice(2)).length <= rest.length &&
							rest.startsWith(first ? word : word.slice(2))
					)
					.sort((a, b) => b.length - a.length)[0];
				if (!match) {
					pieces.push('[UNK]');
					break;
				}
				const piece = first ? match : match.slice(2);
				pieces.push(first ? piece : `##${piece}`);
				rest = rest.slice(piece.length);
				first = false;
			}
		}
		return pieces;
	}

	function advance() {
		step =
			(step + 1) %
			(id === 'all-reduce' ? 7 : id === 'pipeline-parallel' ? 7 : id === 'convolution' ? 9 : 6);
	}
	function reset() {
		step = 0;
		episodeNumber = 1;
	}
	function advanceEpisode() {
		episodeNumber = episodeNumber === 1 ? 2 : 1;
		step = 0;
	}
	function updateJoin(value: string) {
		joinType = value as 'inner' | 'left';
	}
	function updateOptimizer(value: string) {
		optimizer = value as 'sgd' | 'momentum';
	}
	function updateKernel(value: string) {
		kernelKind = value as 'edge' | 'blur';
	}
	function updateQuery(value: string) {
		query = value;
	}
</script>

<VisualizationShell {style} title={copy[id].title} description={copy[id].description}>
	{#if id === 'python-references'}
		<svg
			viewBox="0 0 680 184"
			role="img"
			aria-label="Python variable names point to list objects in memory"
		>
			<defs>
				<marker id="ref-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
					<path d="M0 0L8 4L0 8" fill="none" stroke="currentColor" />
				</marker>
			</defs>
			<text x="42" y="28" class="cx-label">NAMES</text><text x="350" y="28" class="cx-label">
				OBJECTS IN MEMORY
			</text>
			{#each ['a', 'b', 'c'] as name, i (name)}
				<rect x="38" y={44 + i * 42} width="76" height="28" rx="2" class="cx-box" />
				<text x="76" y={63 + i * 42} text-anchor="middle" class="cx-mono">
					{name}{name === 'c' ? ' = a[:]' : ''}
				</text>
			{/each}
			<rect
				x="350"
				y="49"
				width="178"
				height="48"
				rx="2"
				class="cx-object"
				class:active={step >= 1}
			/>
			<text x="439" y="69" text-anchor="middle" class="cx-mono">list L1</text>
			<text x="439" y="87" text-anchor="middle" class="cx-mono">[{step >= 2 ? 9 : 3}, 4]</text>
			<rect x="350" y="119" width="178" height="42" rx="2" class="cx-box" />
			<text x="439" y="145" text-anchor="middle" class="cx-mono">list L2 · [3, 4]</text>
			<path d="M114 58C210 58 232 67 350 67" class="cx-arrow" marker-end="url(#ref-arrow)" />
			<path
				d={step >= 1 ? 'M114 100C216 100 226 79 350 79' : 'M114 100C212 100 230 140 350 140'}
				class="cx-arrow"
				marker-end="url(#ref-arrow)"
			/>
			<path
				d="M114 142C205 142 234 140 350 140"
				class="cx-arrow muted"
				marker-end="url(#ref-arrow)"
			/>
		</svg>
	{:else if id === 'deep-forward'}
		<svg
			viewBox="0 0 680 180"
			role="img"
			aria-label="Scalar input flows through affine, ReLU and sigmoid operations to a prediction"
		>
			<text x="42" y="26" class="cx-label">FORWARD · ŷ = {prediction.toFixed(3)}</text>
			{#each [{ x: 52, name: 'x', value: inputValue.toFixed(2) }, { x: 204, name: 'z₁ = 1.3x − .2', value: (1.3 * inputValue - 0.2).toFixed(2) }, { x: 386, name: 'h = ReLU(z₁)', value: hidden.toFixed(2) }, { x: 550, name: 'σ(1.4h − .1)', value: prediction.toFixed(2) }] as node (node.name)}
				<rect
					x={node.x}
					y="58"
					width="112"
					height="54"
					rx="2"
					class="cx-box"
					class:active={node.name.startsWith('σ')}
				/>
				<text x={node.x + 56} y="79" text-anchor="middle" class="cx-label">{node.name}</text>
				<text x={node.x + 56} y="99" text-anchor="middle" class="cx-mono">{node.value}</text>
			{/each}
			<path d="M164 85H196M316 85H378M498 85H542" class="cx-arrow" marker-end="url(#ref-arrow)" />
			<text x="550" y="146" class="cx-small">
				{enabled ? `∂L/∂w₂ = ${outputWeightGradient.toFixed(3)}` : 'toggle gradients below'}
			</text>
		</svg>
	{:else if id === 'optimizer-step'}
		<svg
			viewBox="0 0 680 170"
			role="img"
			aria-label="Optimizer parameter updates from a sequence of gradients"
		>
			<text x="34" y="26" class="cx-label">θₜ₊₁ = θₜ − 0.1 · updateₜ</text>
			<path d="M54 124H624" class="cx-axis" />
			{#each optimizerTrace.slice(0, optimizerSteps + 1) as item, i (i)}
				<circle
					cx={76 + i * 136}
					cy={124 - item.parameter * 48}
					r="7"
					class="cx-dot"
					class:active={i === optimizerSteps}
				/>
				<text x={76 + i * 136} y="151" text-anchor="middle" class="cx-small">
					θ{i} = {item.parameter.toFixed(2)}
				</text>
				<text x={76 + i * 136} y={104 - item.parameter * 48} text-anchor="middle" class="cx-tiny">
					g={item.gradient.toFixed(1)}
				</text>
				{#if i < optimizerSteps}<path
						d="M84 {124 - item.parameter * 48}L204 {124 - optimizerTrace[i + 1].parameter * 48}"
						class="cx-arrow"
						marker-end="url(#ref-arrow)"
					/>{/if}
			{/each}
			<text x="490" y="30" class="cx-small">
				{optimizer === 'momentum' ? 'vₜ = 0.8vₜ₋₁ + gₜ' : 'updateₜ = gₜ'}
			</text>
		</svg>
	{:else if id === 'array-broadcast'}
		<svg
			viewBox="0 0 680 170"
			role="img"
			aria-label="Array dimensions are aligned from the right for broadcasting"
		>
			<text x="40" y="28" class="cx-label">BROADCAST TO MATCH THE LARGER SHAPE</text>
			{#each Array.from({ length: broadcastRows }, (_, i) => i) as row (row)}
				{#each Array.from({ length: broadcastColumns }, (_, i) => i) as col (col)}
					<rect
						x={115 + col * 31}
						y={48 + row * 21}
						width="26"
						height="17"
						class="cx-box"
						class:active={col === 0}
					/>
					<text x={128 + col * 31} y={60 + row * 21} text-anchor="middle" class="cx-small">
						{row + col + 1}
					</text>
				{/each}
			{/each}
			<text x="284" y="78" class="cx-mono">+</text>
			{#each Array.from({ length: broadcastColumns }, (_, i) => i) as col (col)}
				<rect
					x={320 + col * 31}
					y="74"
					width="26"
					height="17"
					class="cx-box"
					class:active={col === 0}
				/>
				<text x={333 + col * 31} y="86" text-anchor="middle" class="cx-small">{col + 1}</text>
			{/each}
			<path d="M482 84h38" class="cx-arrow" marker-end="url(#ref-arrow)" />
			<text x="528" y="78" class="cx-mono">{broadcastRows} × {broadcastColumns}</text><text
				x="528"
				y="96"
				class="cx-small"
			>
				row repeated {broadcastRows}×
			</text>
			<text x="115" y="162" class="cx-small">{broadcastRows} × {broadcastColumns}</text><text
				x="320"
				y="116"
				class="cx-small"
			>
				1 × {broadcastColumns}
			</text>
		</svg>
	{:else if id === 'tokenizer'}
		<svg viewBox="0 0 680 170" role="img" aria-label="Text is segmented into WordPiece tokens">
			<text x="32" y="30" class="cx-label">PIECES · {wordPieces.length} TOKENS</text>
			{#each wordPieces.slice(0, 10) as piece, i (i)}
				<rect
					x={32 + (i % 5) * 126}
					y={48 + Math.floor(i / 5) * 50}
					width="112"
					height="32"
					rx="2"
					class="cx-box"
					class:active={i === step % Math.max(1, wordPieces.length)}
				/>
				<text
					x={88 + (i % 5) * 126}
					y={68 + Math.floor(i / 5) * 50}
					text-anchor="middle"
					class="cx-mono"
				>
					{piece}
				</text>
				<text
					x={88 + (i % 5) * 126}
					y={91 + Math.floor(i / 5) * 50}
					text-anchor="middle"
					class="cx-small"
				>
					id {100 + i}
				</text>
			{/each}
		</svg>
	{:else if id === 'transformer-block'}
		<svg
			viewBox="0 0 680 190"
			role="img"
			aria-label="Causal self-attention masks future tokens before the residual and feed-forward paths"
		>
			<text x="30" y="24" class="cx-label">CAUSAL MASK · QUERY POSITION {(step % 4) + 1}</text>
			{#each [0, 1, 2, 3] as token (token)}
				<rect
					x={32 + token * 82}
					y="48"
					width="64"
					height="32"
					class="cx-box"
					class:active={token <= step % 4}
				/>
				<text x={64 + token * 82} y="69" text-anchor="middle" class="cx-mono">x{token + 1}</text>
				<rect
					x={32 + token * 82}
					y="97"
					width="64"
					height="32"
					class="cx-box"
					class:active={token <= step % 4}
				/>
				<text x={64 + token * 82} y="118" text-anchor="middle" class="cx-small">
					{token <= step % 4 ? 'visible' : 'masked'}
				</text>
				<path d="M{64 + token * 82} 80V95" class="cx-arrow" marker-end="url(#ref-arrow)" />
			{/each}
			<path d="M390 64H456" class="cx-arrow" marker-end="url(#ref-arrow)" />
			<rect x="462" y="48" width="184" height="32" class="cx-box" class:active={step >= 4} />
			<text x="554" y="69" text-anchor="middle" class="cx-label">residual + MLP</text>
			<path d="M390 113H456" class="cx-arrow" marker-end="url(#ref-arrow)" />
			<rect x="462" y="97" width="184" height="32" class="cx-box" class:active={step >= 4} />
			<text x="554" y="118" text-anchor="middle" class="cx-small">x + Attention(LN(x))</text>
			<text x="30" y="161" class="cx-small">
				future keys are masked before softmax; attention output joins the residual path
			</text>
		</svg>
	{:else if id === 'attention'}
		<svg
			viewBox="0 0 680 190"
			role="img"
			aria-label="Attention scores are scaled and normalized to probabilities"
		>
			<text x="34" y="27" class="cx-label">ATTENTION(Q,K,V) = softmax(QKᵀ / √dₖ)V</text>
			{#each softmaxProbabilities as p, i (i)}
				<text x={100 + i * 150} y="57" text-anchor="middle" class="cx-small">key {i + 1}</text>
				<rect
					x={52 + i * 150}
					y={148 - p * 82}
					width="96"
					height={p * 82}
					class="cx-bar"
					class:active={i === 0}
				/>
				<text x={100 + i * 150} y="174" text-anchor="middle" class="cx-mono">
					{(p * 100).toFixed(1)}%
				</text>
			{/each}
			<text x="520" y="100" class="cx-small">
				sum = {softmaxProbabilities.reduce((a, b) => a + b, 0).toFixed(2)}
			</text>
		</svg>
	{:else if id === 'rl-update'}
		<svg
			viewBox="0 0 680 150"
			role="img"
			aria-label="Q-learning moves the current value toward the temporal difference target"
		>
			<text x="34" y="30" class="cx-label">Q ← Q + α [r + γ max Q′ − Q]</text>
			<path d="M100 94H570" class="cx-axis" />
			<circle cx={100 + qValue * 100} cy="94" r="8" class="cx-dot" />
			<circle cx={100 + Math.min(3, qTarget) * 100} cy="94" r="7" class="cx-target" />
			<path
				d="M{100 + qValue * 100} 94H{100 + qUpdated * 100}"
				class="cx-arrow red"
				marker-end="url(#ref-arrow)"
			/>
			<text x="100" y="124" class="cx-small">Q={qValue.toFixed(2)}</text>
			<text x={100 + qUpdated * 100} y="124" text-anchor="middle" class="cx-small">
				new Q={qUpdated.toFixed(2)}
			</text>
			<text x={100 + Math.min(3, qTarget) * 100} y="64" text-anchor="middle" class="cx-small">
				target={qTarget.toFixed(2)}
			</text>
		</svg>
	{:else if id === 'rl-episode'}
		<svg
			viewBox="0 0 680 190"
			role="img"
			aria-label="Agent moves through a small landing grid toward the landing pad"
		>
			<text x="30" y="25" class="cx-label">
				EPISODE {activeEpisode ? 2 : 1} · STEP {Math.min(step, 5)}
			</text>
			{#each [0, 1, 2, 3, 4, 5] as x (x)}
				{#each [0, 1, 2] as y (y)}
					<rect
						x={84 + x * 70}
						y={42 + y * 42}
						width="58"
						height="34"
						class="cx-box"
						class:active={x === 5 && y === 2}
						class:hazard={x === 3 && y === 2}
					/>
					{#if x === 3 && y === 2}<text
							x={113 + x * 70}
							y="148"
							text-anchor="middle"
							class="cx-small cx-hazard"
						>
							×
						</text>{/if}
					{#if x === 5 && y === 2}<text
							x={113 + x * 70}
							y="64"
							text-anchor="middle"
							class="cx-small"
						>
							PAD
						</text>{/if}
				{/each}
			{/each}
			<circle
				cx={113 + agentPosition[0] * 70}
				cy={59 + agentPosition[1] * 42}
				r="11"
				class="cx-dot"
			/>
			<text x="506" y="181" class="cx-mono">episode return {episodeReward}</text>
		</svg>
	{:else if id === 'convolution'}
		<svg
			viewBox="0 0 680 190"
			role="img"
			aria-label="A 3 by 3 convolution kernel is applied to a 5 by 5 input"
		>
			<text x="35" y="25" class="cx-label">INPUT · FILTER · OUTPUT</text>
			{#each currentConv.image as row, y (y)}
				{#each row as value, x (`${x}-${y}`)}
					<rect
						x={40 + x * 26}
						y={42 + y * 26}
						width="22"
						height="22"
						class="cx-box"
						class:active={x >= currentConv.active[0] &&
							x < currentConv.active[0] + 3 &&
							y >= currentConv.active[1] &&
							y < currentConv.active[1] + 3}
					/>
					<text x={51 + x * 26} y={57 + y * 26} text-anchor="middle" class="cx-small">
						{value}
					</text>
				{/each}
			{/each}
			<text x="210" y="97" class="cx-mono">×</text>
			{#each currentConv.filter as row, y (y)}
				{#each row as value, x (`${x}-${y}`)}
					<rect x={242 + x * 34} y={62 + y * 34} width="29" height="29" class="cx-box" />
					<text x={256 + x * 34} y={81 + y * 34} text-anchor="middle" class="cx-small">
						{Number(value.toFixed(1))}
					</text>
				{/each}
			{/each}
			<path d="M360 97h52" class="cx-arrow" marker-end="url(#ref-arrow)" />
			{#each currentConv.outputs as row, y (y)}
				{#each row as value, x (`${x}-${y}`)}
					<rect
						x={430 + x * 35}
						y={62 + y * 35}
						width="30"
						height="30"
						class="cx-box"
						class:active={x === step % 3 && y === Math.floor(step / 3) % 3}
					/>
					<text x={445 + x * 35} y={81 + y * 35} text-anchor="middle" class="cx-small">
						{value.toFixed(1)}
					</text>
				{/each}
			{/each}
		</svg>
	{:else if id === 'cnn-pipeline' || id === 'pipeline-parallel'}
		<svg
			viewBox="0 0 680 190"
			role="img"
			aria-label="Microbatches move through sequential model stages"
		>
			<text x="32" y="25" class="cx-label">
				{id === 'cnn-pipeline'
					? 'FEATURE EXTRACTION · CONV → RELU → POOL'
					: 'MICROBATCH SCHEDULE · FILL → STEADY → DRAIN'}
			</text>
			{#each stageNames as name, i (name)}
				<rect
					x={32 + i * 157}
					y="50"
					width="130"
					height="35"
					class="cx-box"
					class:active={i === pipelineStage % 4}
				/>
				<text x={97 + i * 157} y="72" text-anchor="middle" class="cx-label">
					{id === 'cnn-pipeline' ? ['Conv', 'ReLU', 'Pool', 'Features'][i] : name}
				</text>
				{#if i < 3}<path d="M162 {67}h20" class="cx-arrow" marker-end="url(#ref-arrow)" />{/if}
				{#each [0, 1, 2] as micro (micro)}
					<rect
						x={32 + i * 157}
						y={104 + micro * 23}
						width="130"
						height="17"
						class="cx-micro"
						class:active={(i + micro) % 4 === pipelineStage % 4}
					/>
					<text x="38" y={116 + micro * 23} class="cx-tiny">μ{micro + 1}</text>
				{/each}
			{/each}
			<text x="32" y="184" class="cx-small">
				stage utilization shown by the red microbatch segment
			</text>
		</svg>
	{:else if id === 'agent-loop' || id === 'rag-retrieval'}
		<svg
			viewBox="0 0 680 190"
			role="img"
			aria-label="Agent selects a tool, observes retrieved evidence, then responds"
		>
			{#if id === 'agent-loop'}
				{#each agentSteps as item, i (item.name)}
					<rect
						x="24"
						y={36 + i * 28}
						width="112"
						height="22"
						class="cx-box"
						class:active={i === step % agentSteps.length}
					/>
					<text x="34" y={51 + i * 28} class="cx-label">{item.name}</text>
					<text x="154" y={51 + i * 28} class="cx-mono">
						{i <= step % agentSteps.length ? item.detail : 'waiting for previous result'}
					</text>
				{/each}
			{:else}
				<text x="28" y="28" class="cx-label">QUERY → TOP-{topK} PASSAGES</text>
				{#each ragDocs as doc, i (doc.title)}
					<rect
						x="28"
						y={44 + i * 33}
						width="550"
						height="26"
						class="cx-box"
						class:active={i === 0 && doc.score > 0}
					/>
					<text x="40" y={62 + i * 33} class="cx-mono">{doc.title}</text>
					<text x="548" y={62 + i * 33} text-anchor="end" class="cx-small">
						overlap {doc.score}
					</text>
				{/each}
			{/if}
		</svg>
	{:else if id === 'all-reduce'}
		<svg
			viewBox="0 0 680 190"
			role="img"
			aria-label="Four ranks pass gradient buckets around a ring during AllReduce"
		>
			<ellipse cx="340" cy="96" rx="206" ry="66" class="cx-ring" />
			{#each [0, 1, 2, 3] as rank (rank)}
				{@const angle = -Math.PI / 2 + (rank * Math.PI) / 2}
				{@const x = 340 + Math.cos(angle) * 206}
				{@const y = 96 + Math.sin(angle) * 66}
				<rect
					x={x - 43}
					y={y - 19}
					width="86"
					height="38"
					class="cx-box"
					class:active={rank === ringPhase % 4}
				/>
				<text {x} y={y + 4} text-anchor="middle" class="cx-label">rank {rank}</text>
				<text {x} y={y + 53} text-anchor="middle" class="cx-small">g={rank + 1}.0</text>
			{/each}
			<text x="340" y="102" text-anchor="middle" class="cx-mono">phase {ringPhase}/6</text>
			<text x="340" y="119" text-anchor="middle" class="cx-small">
				{ringPhase < 3 ? 'reduce-scatter' : 'all-gather'}
			</text>
		</svg>
	{:else if id === 'reliability'}
		<svg
			viewBox="0 0 680 170"
			role="img"
			aria-label="Requests pass through a retry and fallback path with live success and latency metrics"
		>
			{#each ['Router', 'Primary', 'Retry', 'Fallback'] as name, i (name)}
				<rect
					x={22 + i * 162}
					y="46"
					width="122"
					height="42"
					class="cx-box"
					class:active={i === (faultEnabled ? 2 : 1)}
				/>
				<text x={83 + i * 162} y="72" text-anchor="middle" class="cx-label">{name}</text>
				{#if i < 3}<path d="M144 {67}h17" class="cx-arrow" marker-end="url(#ref-arrow)" />{/if}
			{/each}
			<text x="26" y="124" class="cx-mono">
				requests {requests.n} · recovered {requests.recovered} · failed {requests.failed}
			</text>
			<text x="26" y="148" class="cx-mono">simulated p95 {requests.p95.toFixed(0)} ms</text>
		</svg>
	{:else if id === 'drift-monitor'}
		<svg
			viewBox="0 0 680 170"
			role="img"
			aria-label="Training and live feature distributions shift as the drift slider changes"
		>
			<text x="35" y="25" class="cx-label">FEATURE DISTRIBUTION · REFERENCE VS LIVE</text>
			<path d="M48 136H630M48 136V42" class="cx-axis" />
			{#each driftDistributions.reference as reference, i (i)}
				{@const current = driftDistributions.live[i]}
				<rect
					x={66 + i * 34}
					y={136 - reference * 520}
					width="12"
					height={reference * 520}
					class="cx-bar muted"
				/>
				<rect
					x={80 + i * 34}
					y={136 - current * 520}
					width="12"
					height={current * 520}
					class="cx-bar"
					class:active={driftIndex > 0.2}
				/>
			{/each}
			<text x="440" y="48" class="cx-mono">PSI {driftIndex.toFixed(2)}</text>
			<text x="440" y="68" class="cx-small">
				{driftIndex > 0.2 ? 'investigate drift' : 'within threshold'}
			</text>
		</svg>
	{:else if id === 'kv-cache'}
		<svg
			viewBox="0 0 680 170"
			role="img"
			aria-label="KV cache blocks grow with each decoded token and are shared across the batch dimension"
		>
			<text x="34" y="27" class="cx-label">LAYER 1 · KEY / VALUE CACHE</text>
			{#each [0, 1, 2, 3, 4, 5] as i (i)}
				<rect
					x={34 + i * 80}
					y="60"
					width="66"
					height="50"
					class="cx-box"
					class:active={i < tokensInCache}
				/>
				<text x={67 + i * 80} y="81" text-anchor="middle" class="cx-label">t{i + 1}</text>
				<text x={67 + i * 80} y="99" text-anchor="middle" class="cx-tiny">Kᵢ · Vᵢ</text>
			{/each}
			<path d="M35 126H505" class="cx-axis" />
			<text x="35" y="152" class="cx-small">
				new token reads past keys and values, then appends its own
			</text>
			<text x="520" y="68" class="cx-mono">{cacheGb.toFixed(2)} GB</text>
			<text x="520" y="88" class="cx-small">{contextTokens.toLocaleString()} tokens</text>
		</svg>
	{:else if id === 'batch-scheduler'}
		<svg
			viewBox="0 0 680 170"
			role="img"
			aria-label="Continuous batch slots show prefill and decode work on a shared timeline"
		>
			<text x="34" y="27" class="cx-label">ACTIVE SEQUENCES · PREFILL + DECODE</text>
			{#each batchTokens as item, i (item)}
				<text x="35" y={58 + i * 19} class="cx-small">seq {i + 1}</text>
				<rect
					x="92"
					y={44 + i * 19}
					width={i === 0 ? 156 : 82}
					height="13"
					class="cx-micro"
					class:active={i === 0}
				/>
				{#each [0, 1, 2, 3] as token (token)}
					<rect
						x={252 + token * 55}
						y={44 + i * 19}
						width="44"
						height="13"
						class="cx-micro"
						class:active={token === step % 4}
					/>
				{/each}
			{/each}
			<text x="92" y="164" class="cx-small">prefill · parallel prompt tokens</text><text
				x="370"
				y="164"
				class="cx-small"
			>
				decode · one new token per step
			</text>
		</svg>
	{:else if id === 'quantization'}
		<svg
			viewBox="0 0 680 170"
			role="img"
			aria-label="Floating point values are rounded to the nearest uniform quantization level"
		>
			<text x="32" y="28" class="cx-label">
				{quant.levels} LEVELS · STEP SIZE {quant.scale.toFixed(3)}
			</text>
			<path d="M44 106H632" class="cx-axis" />
			{#each quant.values as value, i (i)}
				{@const x = 64 + i * 104}
				<circle cx={x} cy="65" r="5" class="cx-dot" />
				<path d="M{x} 71V100" class="cx-arrow" />
				<rect
					x={x - 18}
					y="100"
					width="36"
					height="14"
					class="cx-box"
					class:active={i === step % quant.values.length}
				/>
				<text {x} y="139" text-anchor="middle" class="cx-small">
					{value.toFixed(1)} → {quant.rounded[i].toFixed(1)}
				</text>
			{/each}
			<text x="492" y="32" class="cx-mono">MSE {quant.mse.toFixed(4)}</text>
		</svg>
	{:else if id === 'roofline'}
		<svg
			viewBox="0 0 680 180"
			role="img"
			aria-label="Roofline plot shows the lower of compute and memory bandwidth limits"
		>
			<path d="M78 145V36M78 145H620" class="cx-axis" />
			<path d="M80 137L220 96L580 96" class="cx-roof" />
			<path
				d="M80 137L{Math.min(580, 80 + arithmeticIntensity * 36)} {137 - roofline * 0.28}"
				class="cx-arrow red"
			/>
			<circle
				cx={Math.min(580, 80 + arithmeticIntensity * 36)}
				cy={137 - roofline * 0.28}
				r="6"
				class="cx-dot"
			/>
			<text x="84" y="28" class="cx-label">PERFORMANCE (TFLOP/s)</text>
			<text x="455" y="78" class="cx-small">compute roof 312</text>
			<text x="84" y="168" class="cx-small">
				arithmetic intensity · {arithmeticIntensity} FLOP/byte
			</text>
			<text x="500" y="130" class="cx-mono">{roofline.toFixed(1)} TFLOP/s</text>
		</svg>
	{:else if id === 'sampling'}
		<svg
			viewBox="0 0 680 180"
			role="img"
			aria-label="Temperature-scaled logits produce a probability distribution over four tokens"
		>
			{#each sampled as p, i (i)}
				<text x={90 + i * 145} y="34" text-anchor="middle" class="cx-label">token {i + 1}</text>
				<rect
					x={46 + i * 145}
					y={145 - p * 90}
					width="88"
					height={p * 90}
					class="cx-bar"
					class:active={p === Math.max(...sampled)}
				/>
				<text x={90 + i * 145} y="167" text-anchor="middle" class="cx-mono">
					{(p * 100).toFixed(1)}%
				</text>
			{/each}
			<text x="500" y="68" class="cx-small">temperature {temperature.toFixed(2)}</text>
		</svg>
	{:else if id === 'sql-join'}
		<svg
			viewBox="0 0 680 180"
			role="img"
			aria-label="Join result pairs user rows with matching event rows"
		>
			<text x="30" y="25" class="cx-label">USERS</text><text x="260" y="25" class="cx-label">
				EVENTS
			</text><text x="494" y="25" class="cx-label">{joinType.toUpperCase()} JOIN</text>
			{#each [{ id: 1, name: 'Ada' }, { id: 2, name: 'Lin' }, { id: 3, name: 'Mira' }] as user, i (user.id)}
				<rect x="30" y={42 + i * 38} width="140" height="29" class="cx-box" />
				<text x="42" y={61 + i * 38} class="cx-mono">{user.id} · {user.name}</text>
				{#if i < 2}<path
						d="M170 {56 + i * 38}H246"
						class="cx-arrow"
						marker-end="url(#ref-arrow)"
					/>{/if}
				{#if i < 2}<rect x="260" y={42 + i * 38} width="140" height="29" class="cx-box" /><text
						x="272"
						y={61 + i * 38}
						class="cx-mono"
					>
						{i + 1} · click
					</text>{/if}
			{/each}
			<path d="M410 76H474" class="cx-arrow" marker-end="url(#ref-arrow)" />
			<text x="494" y="62" class="cx-mono">1 · Ada · click</text>
			<text x="494" y="82" class="cx-mono">2 · Lin · click</text>
			{#if joinType === 'left'}<text x="494" y="102" class="cx-mono">3 · Mira · NULL</text>{/if}
			<text x="494" y="143" class="cx-small">{joinRows} result rows</text>
		</svg>
	{:else if id === 'decision-tree'}
		<svg
			viewBox="0 0 680 180"
			role="img"
			aria-label="A threshold partitions five samples into left and right children"
		>
			<text x="32" y="28" class="cx-label">FEATURE VALUES · SPLIT AT {treeThreshold}</text>
			{#each [2, 3, 3, 5, 6] as value, i (i)}
				<circle
					cx={80 + i * 88}
					cy="68"
					r="13"
					class="cx-dot"
					class:active={value <= treeThreshold}
				/>
				<text x={80 + i * 88} y="72" text-anchor="middle" class="cx-tiny">{value}</text>
			{/each}
			<path d="M296 90V115M296 115L178 143M296 115L414 143" class="cx-arrow" />
			<text x="145" y="164" class="cx-mono">left n={treeLeft}</text><text
				x="380"
				y="164"
				class="cx-mono"
			>
				right n={treeRight}
			</text>
			<text x="478" y="124" class="cx-small">weighted Gini</text><text
				x="478"
				y="145"
				class="cx-mono"
			>
				{weightedGini.toFixed(3)}
			</text>
		</svg>
	{/if}
	{#snippet controls()}
		{#if id === 'python-references'}
			<button type="button" onclick={() => (step = Math.min(2, step + 1))} disabled={step >= 2}>
				Next operation
			</button>
			<button type="button" onclick={reset}>Reset trace</button>
		{:else if id === 'deep-forward'}
			<label>
				x <input
					aria-label="Input x"
					type="range"
					min="-1"
					max="2"
					step="0.05"
					bind:value={inputValue}
				/>
			</label>
			<button type="button" aria-pressed={enabled} onclick={() => (enabled = !enabled)}>
				Show gradient
			</button>
		{:else if id === 'array-broadcast'}
			<label>
				Rows <input
					aria-label="Broadcast rows"
					type="range"
					min="2"
					max="5"
					step="1"
					bind:value={broadcastRows}
				/>
			</label>
			<label>
				Columns <input
					aria-label="Broadcast columns"
					type="range"
					min="2"
					max="5"
					step="1"
					bind:value={broadcastColumns}
				/>
			</label>
		{:else if id === 'optimizer-step'}
			<label>
				Update rule <select
					aria-label="Optimizer rule"
					value={optimizer}
					onchange={(event) => updateOptimizer(event.currentTarget.value)}
				>
					<option value="sgd">SGD</option><option value="momentum">Momentum (β = 0.8)</option>
				</select>
			</label>
			<button
				type="button"
				onclick={() => (optimizerSteps = Math.min(3, optimizerSteps + 1))}
				disabled={optimizerSteps >= 3}
			>
				Next gradient
			</button>
			<button type="button" onclick={() => (optimizerSteps = 0)}>Reset</button>
		{:else if id === 'tokenizer'}
			<label>Text <input aria-label="Text to tokenize" type="text" bind:value={sentence} /></label>
		{:else if id === 'attention'}
			<label>
				Key dimension dₖ <input
					aria-label="Key dimension"
					type="range"
					min="4"
					max="256"
					step="4"
					bind:value={keyDimension}
				/>
			</label>
		{:else if id === 'rl-update'}
			<label>
				Learning rate α <input
					aria-label="Learning rate alpha"
					type="range"
					min="0.05"
					max="1"
					step="0.05"
					bind:value={alpha}
				/>
			</label>
			<label>
				Reward r <input
					aria-label="Reward"
					type="range"
					min="-1"
					max="3"
					step="0.1"
					bind:value={reward}
				/>
			</label>
		{:else if id === 'rl-episode'}
			<button type="button" onclick={() => (step = Math.min(5, step + 1))} disabled={step >= 5}>
				Next action
			</button>
			<button type="button" onclick={advanceEpisode}>
				Episode {episodeNumber === 1 ? '2' : '1'}
			</button>
			<button type="button" onclick={reset}>Reset</button>
		{:else if id === 'convolution' || id === 'cnn-pipeline' || id === 'pipeline-parallel' || id === 'transformer-block' || id === 'all-reduce' || id === 'agent-loop'}
			<button type="button" onclick={advance}>Advance step</button><button
				type="button"
				onclick={reset}
			>
				Reset
			</button>
			{#if id === 'convolution'}<label>
					Kernel <select
						aria-label="Convolution kernel"
						value={kernelKind}
						onchange={(event) => updateKernel(event.currentTarget.value)}
					>
						<option value="edge">Vertical edge</option><option value="blur">Mean blur</option>
					</select>
				</label>{/if}
		{:else if id === 'rag-retrieval'}
			<label>
				Query <input
					aria-label="Search query"
					type="text"
					value={query}
					oninput={(event) => updateQuery(event.currentTarget.value)}
				/>
			</label>
			<label>
				Top-k <input
					aria-label="Top k passages"
					type="range"
					min="1"
					max="4"
					step="1"
					bind:value={topK}
				/>
			</label>
		{:else if id === 'reliability'}
			<label>
				Request load <input
					aria-label="Request load"
					type="range"
					min="0"
					max="100"
					step="1"
					bind:value={load}
				/>
			</label>
			<label>
				Retry budget <input
					aria-label="Retry budget"
					type="range"
					min="0"
					max="3"
					step="1"
					bind:value={retryBudget}
				/>
			</label>
			<label><input type="checkbox" bind:checked={faultEnabled} /> Inject upstream faults</label>
		{:else if id === 'drift-monitor'}
			<label>
				Distribution shift <input
					aria-label="Distribution shift"
					type="range"
					min="0"
					max="3"
					step="0.1"
					bind:value={driftShift}
				/>
			</label>
		{:else if id === 'kv-cache'}
			<label>
				Context tokens <input
					aria-label="Context tokens"
					type="range"
					min="512"
					max="8192"
					step="512"
					bind:value={contextTokens}
				/>
			</label>
			<label>
				Batch size <input
					aria-label="Batch size"
					type="range"
					min="1"
					max="16"
					step="1"
					bind:value={batchSize}
				/>
			</label>
		{:else if id === 'batch-scheduler'}
			<label>
				Active sequences <input
					aria-label="Active sequences"
					type="range"
					min="1"
					max="6"
					step="1"
					bind:value={batchSize}
				/>
			</label>
			<button type="button" onclick={advance}>Advance decode</button>
		{:else if id === 'quantization'}
			<label>
				Bits <input
					aria-label="Quantization bit width"
					type="range"
					min="2"
					max="8"
					step="1"
					bind:value={bitWidth}
				/>
			</label>
			<button type="button" onclick={advance}>Step values</button>
		{:else if id === 'roofline'}
			<label>
				Intensity <input
					aria-label="Arithmetic intensity"
					type="range"
					min="1"
					max="16"
					step="0.5"
					bind:value={arithmeticIntensity}
				/>
			</label>
		{:else if id === 'sampling'}
			<label>
				Temperature <input
					aria-label="Sampling temperature"
					type="range"
					min="0.2"
					max="2"
					step="0.1"
					bind:value={temperature}
				/>
			</label>
		{:else if id === 'sql-join'}
			<label>
				Join <select
					aria-label="Join type"
					value={joinType}
					onchange={(event) => updateJoin(event.currentTarget.value)}
				>
					<option value="inner">INNER JOIN</option><option value="left">LEFT JOIN</option>
				</select>
			</label>
		{:else if id === 'decision-tree'}
			<label>
				Threshold <input
					aria-label="Tree split threshold"
					type="range"
					min="2"
					max="6"
					step="1"
					bind:value={treeThreshold}
				/>
			</label>
		{/if}
	{/snippet}

	{#snippet readout()}
		{#if id === 'python-references'}<b>
				{step === 0
					? 'a and b refer to separate lists.'
					: step === 1
						? 'b now aliases a; both names point to L1.'
						: 'Mutating L1 through a is visible through b. c remains an independent copy.'}
			</b>
		{:else if id === 'array-broadcast'}<b>
				{broadcastRows} × {broadcastColumns} + 1 × {broadcastColumns} → {broadcastRows} × {broadcastColumns}
			</b> · dimensions align from the right; the singleton row is repeated.
		{:else if id === 'optimizer-step'}<b>
				θ={optimizerTrace[optimizerSteps].parameter.toFixed(3)} after {optimizerSteps} updates
			</b>
			· {optimizer === 'momentum'
				? 'momentum carries part of the previous update.'
				: 'SGD uses only the current gradient.'}
		{:else if id === 'deep-forward'}<b>
				ŷ={prediction.toFixed(4)} · ∂L/∂w₂={outputWeightGradient.toFixed(4)}
			</b>
			· dL/dz₂={outputGradient.toFixed(4)}
		{:else if id === 'tokenizer'}<b>{wordPieces.length} pieces</b> · longest known piece is selected at
			each position; unknown tails become [UNK].
		{:else if id === 'attention'}<b>
				max probability {(Math.max(...softmaxProbabilities) * 100).toFixed(1)}%
			</b>
			· scores are divided by √{keyDimension} before softmax.
		{:else if id === 'rl-update'}<b>
				target={qTarget.toFixed(2)} · TD error={(qTarget - qValue).toFixed(2)} · new Q={qUpdated.toFixed(
					2
				)}
			</b>
		{:else if id === 'rl-episode'}<b>episode {episodeNumber} · reward {episodeReward}</b> · action {Math.min(
				step + 1,
				6
			)} of 6 · {activeEpisode
				? 'policy now avoids the hazard row'
				: 'early episode crosses the hazard row'}
		{:else if id === 'convolution'}<b>
				output[{currentConv.active[1]},{currentConv.active[0]}]={currentConv.outputs[
					currentConv.active[1]
				][currentConv.active[0]].toFixed(2)}
			</b> · filter × input patch, summed to one output.
		{:else if id === 'pipeline-parallel'}<b>
				{ringPhase < 4 ? 'microbatches are moving between stages' : 'pipeline is draining'}
			</b>
			· active stage {pipelineStage + 1} / 4.
		{:else if id === 'transformer-block'}<b>
				query position {(step % 4) + 1} sees {(step % 4) + 1} token positions
			</b> · future keys are masked before softmax.
		{:else if id === 'agent-loop'}<b>{agentSteps[step % agentSteps.length].actor}</b> ·
			deterministic trace step {(step % agentSteps.length) + 1} / {agentSteps.length}.
		{:else if id === 'rag-retrieval'}<b>
				{ragDocs.filter((doc) => doc.score > 0).length} matching passages
			</b>
			· only the top-{topK} retrieved text is passed to generation.
		{:else if id === 'all-reduce'}<b>{ringPhase < 3 ? 'reduce-scatter' : 'all-gather'}</b> · {ringPhase}
			of 6 communication rounds · final mean gradient = 2.5.
		{:else if id === 'reliability'}<b>{(100 - requests.failed).toFixed(0)}% successful</b> · {requests.recovered}
			recovered after retry · simulated p95 {requests.p95} ms.
		{:else if id === 'drift-monitor'}<b>PSI {driftIndex.toFixed(2)}</b> · {driftIndex > 0.2
				? 'above the 0.20 investigation threshold'
				: 'below the investigation threshold'}.
		{:else if id === 'kv-cache'}<b>{cacheGb.toFixed(2)} GB KV cache</b> · 32 layers × 2 × batch × tokens
			× 8 KV heads × 128 dim × 2 bytes.
		{:else if id === 'batch-scheduler'}<b>{batchSize} active sequences</b> · prompt tokens are prefetched
			in parallel; decode advances one token per sequence.
		{:else if id === 'quantization'}<b>{quant.levels} representable levels</b> · MSE {quant.mse.toFixed(
				4
			)} for the shown values.
		{:else if id === 'roofline'}<b>{roofline.toFixed(1)} TFLOP/s</b> · min(312 TFLOP/s, 1.8 TB/s × {arithmeticIntensity}
			FLOP/byte).
		{:else if id === 'sampling'}<b>
				probabilities sum to {(sampled.reduce((a, b) => a + b, 0) * 100).toFixed(0)}%
			</b> · lower temperature sharpens the distribution.
		{:else if id === 'sql-join'}<b>{joinRows} output rows</b> · {joinType === 'left'
				? 'the left join retains Mira with NULL where there is no matching event.'
				: 'the inner join drops Mira because no event key matches.'}
		{:else if id === 'decision-tree'}<b>weighted Gini {weightedGini.toFixed(3)}</b> · {treeLeft} samples
			left, {treeRight} right.
		{/if}
	{/snippet}
</VisualizationShell>

<style>
	:global(.concept-viz .cx-box),
	:global(.concept-viz .cx-object),
	:global(.concept-viz .cx-micro) {
		fill: var(--paper);
		stroke: var(--rule-2);
		stroke-width: 1;
	}
	:global(.concept-viz .cx-box.active),
	:global(.concept-viz .cx-object.active),
	:global(.concept-viz .cx-micro.active) {
		fill: var(--peri);
		stroke: var(--ultra);
	}
	:global(.concept-viz .cx-label) {
		fill: var(--ink-2);
		font: 10px var(--mono);
	}
	:global(.concept-viz .cx-mono) {
		fill: var(--ink);
		font: 11px var(--mono);
	}
	:global(.concept-viz .cx-small) {
		fill: var(--ink-3);
		font: 9px var(--mono);
	}
	:global(.concept-viz .cx-tiny) {
		fill: var(--ink-2);
		font: 8px var(--mono);
	}
	:global(.concept-viz .cx-arrow) {
		fill: none;
		stroke: var(--ink-2);
		stroke-width: 1.2;
	}
	:global(.concept-viz .cx-arrow.muted) {
		stroke: var(--ink-3);
		stroke-dasharray: 3 3;
	}
	:global(.concept-viz .cx-arrow.red),
	:global(.concept-viz .cx-roof) {
		fill: none;
		stroke: var(--ultra);
		stroke-width: 1.8;
	}
	:global(.concept-viz .cx-axis) {
		fill: none;
		stroke: var(--rule-2);
		stroke-width: 1;
	}
	:global(.concept-viz .cx-dot) {
		fill: var(--ultra);
		stroke: var(--ultra);
	}
	:global(.concept-viz .cx-target) {
		fill: var(--paper);
		stroke: var(--ink-2);
		stroke-width: 2;
	}
	:global(.concept-viz .cx-box.hazard) {
		stroke: var(--ultra);
		stroke-dasharray: 3 2;
	}
	:global(.concept-viz .cx-hazard) {
		fill: var(--ultra-ink);
		font-weight: 700;
	}
	:global(.concept-viz .cx-bar) {
		fill: var(--ultra);
		opacity: 0.82;
	}
	:global(.concept-viz .cx-bar.muted) {
		fill: var(--ink-3);
		opacity: 0.34;
	}
	:global(.concept-viz .cx-ring) {
		fill: none;
		stroke: var(--rule-2);
		stroke-width: 1.2;
		stroke-dasharray: 4 4;
	}
</style>
