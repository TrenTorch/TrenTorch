# Continuous Batching, Chunked Prefill & Constrained Decoding

## Continuous (iteration-level) batching

Static batching makes scheduling decisions once per batch. **Continuous batching** (introduced by Orca, standard in vLLM and TensorRT-LLM) makes them before every decode step:

1. Remove any sequence that emitted the end token or reached its limit, and free its blocks.
2. Admit waiting requests while slots and KV memory allow.
3. Run one step for everything active.

::figure continuous | The same workload under both policies.

Slots stay full as long as work is waiting, and short replies return as soon as they finish. The gain over static batching depends on how unequal the reply lengths are. With identical lengths there is nothing to gain. With the long-tailed lengths of chat traffic it is commonly several-fold. The Orca paper reports 36.9 times the throughput of NVIDIA FasterTransformer at the same latency on a GPT-3 175B model. That is one system and one workload, not a rule.

The real admission limit is usually KV memory, not a slot count. An engine must decide whether a new request's growth will fit, and preempt one when the estimate was too optimistic.

The batch is now **ragged**: sequences have different lengths and positions. That needs attention kernels that accept a per-sequence length and block table instead of one padded tensor.

::figure scheduler-policies | The same eight replies in four slots. Static batching needs 18 iterations at 54% slot use, and replies finish at a mean step of 10.9. Continuous batching refills a slot the moment a reply ends, so it finishes in 12 iterations at 81% slot use, with a mean finish step of 7.0.

The figure's numbers come from eight replies of 12, 3, 5, 4, 2, 6, 3 and 4 tokens in four slots. This script reproduces them. Static batching takes requests four at a time and waits for the longest. Continuous batching gives each request, in arrival order, to the slot that frees first:

```python
lengths = [12, 3, 5, 4, 2, 6, 3, 4]

def static(lengths, slots):
    t, finish = 0, []
    for i in range(0, len(lengths), slots):
        batch = lengths[i:i + slots]
        finish += [t + n for n in batch]       # each reply is done at its own step
        t += max(batch)                         # but the next batch waits for the longest
    return t, finish

def continuous(lengths, slots):
    free, finish = [0] * slots, []
    for n in lengths:
        k = free.index(min(free))
        free[k] += n
        finish.append(free[k])
    return max(free), finish

for name, fn in (("static", static), ("continuous", continuous)):
    total, finish = fn(lengths, 4)
    print(name, total, round(sum(lengths) / (4 * total), 2), round(sum(finish) / len(finish), 1))
```

It prints `static 18 0.54 10.9` and `continuous 12 0.81 7.0`: iterations, slot use and mean finish step. The two policies do the same 39 slot-steps of work. Continuous batching wastes fewer idle slots, so it ends sooner.

_Practice:_ [Simulate Continuous (Iteration-Level) Batching](problem:inf-batch-continuous-batching)

## Inside the engine: one scheduler iteration

A real iteration is more than "run one step". A typical engine does this, in order:

1. **Collect results** of the previous step, append the new token to each sequence, and mark finished ones.
2. **Free** the KV blocks of finished sequences. With a prefix cache they stay as evictable cached blocks.
3. **Schedule decoders first.** Each running sequence needs one more token slot. If its last block is full it needs one more free block. If no block is free, the engine must preempt something (see below).
4. **Spend the rest of the token budget on prefill**, first continuing a partly prefilled prompt, then admitting new requests from the queue, as long as KV blocks for their next slice are available.
5. **Build the batch.** All tokens of all sequences are laid end to end in one flat list, with arrays that say where each sequence starts, how long its context is and which physical blocks hold its cache. The model runs once on this flat batch.

The vLLM documentation describes this priority: the scheduler batches pending decode requests before any prefill, then fits prefill into the remaining token budget, and splits a prompt that does not fit. Decoders go first because each is a user waiting for the next word, and a skipped step shows as a pause.

Steps 1 to 4 run on the CPU and the model run on the GPU. If the CPU part is slow, the GPU idles between steps, which matters when a step is only 5 ms.

## Chunked prefill

Continuous batching creates a new problem. Admitting an 8,000-token prompt means the next iteration is mostly that prefill, and every running decoder waits for it. Their ITL jumps from milliseconds to hundreds of milliseconds.

**Chunked prefill** (Sarathi-Serve) gives each iteration a token budget $M$:

1. Each running decoder takes 1 token of budget.
2. The rest goes to the next slice of a waiting prompt.
3. A request starts decoding after its last slice.

::figure chunked-prefill | A long prompt is spread over several iterations.

A side benefit: a prefill slice and decode tokens share one weight read, so decode rides on a compute-bound step. The cost is that the new request's own TTFT grows, because its prompt now takes several iterations and each includes decode work. A small $M$ protects ITL and slows prefill. A large $M$ does the reverse.

### Why the budget has a sweet spot

Take Llama 3 8B on an H100 and model an iteration as the larger of two times. Reading the weights costs $16.06\text{ GB} / 3.35\text{ TB/s} = 4.79$ ms whatever the batch. Computing $M$ tokens costs $M \cdot 2N / 989\text{ TFLOP/s} = 16.2\ \mu\text{s}$ per token, with $N = 8.03 \times 10^9$. The two meet at $M = 4.79\text{ ms} / 16.2\ \mu\text{s} \approx 295$ tokens. Below that an iteration costs 4.79 ms no matter how few tokens it holds, so a small budget just adds iterations. Above it the time grows in a straight line. For an 8,000-token prompt and 20 decoders (the last slice is smaller, so the last iteration can be shorter than a full one):

| Budget $M$                 | Full iteration time | Iterations for the prompt | Prompt finished after |
| -------------------------- | ------------------- | ------------------------- | --------------------- |
| 128                        | 4.79 ms             | 75                        | 359.6 ms              |
| 256                        | 4.79 ms             | 34                        | 163.0 ms              |
| 512                        | 8.31 ms             | 17                        | 137.8 ms              |
| 1,024                      | 16.63 ms            | 8                         | 132.5 ms              |
| no chunking (8,020 tokens) | 130.2 ms            | 1                         | 130.2 ms              |

Every running decoder sees one iteration time between its tokens, so that column is also its ITL while the prompt is being processed. At $M = 512$ it is 8.3 ms and the new prompt is done after 138 ms, only 6 percent later than the 130 ms of one big pass. Without chunking every decoder stalls for 130 ms. The largest budget that meets an ITL target $T$ is $M \approx T / 16.2\ \mu\text{s}$, so a 25 ms target gives about 1,540 tokens. This ignores attention, which grows with context length, so real iterations are slower.

::figure chunked-timeline | Four decoding sequences while an 8,000-token prompt arrives (Llama 3 8B, H100, 20 decoders). One 8,020-token iteration stalls every sequence for 130 ms; 512-token budgets make 17 iterations of 8.3 ms and every sequence still gets a token in each.

_Practice:_ [Simulate Chunked Prefill Scheduling](problem:inf-batch-chunked-prefill)

## Grammar-constrained decoding

An agent that needs JSON cannot rely on the model choosing to produce it. Constrained decoding enforces the format during sampling: keep a state in an automaton, and before each step mask every token that has no valid path from that state.

::figure grammar-fsm | Valid strings are exactly the paths from start to done.

The vocabulary is made of subwords, so one token may cross several automaton states. Testing a token means walking all of its characters:

```python
def advance(transitions, state, token):
    for ch in token:
        state = transitions.get((state, ch))
        if state is None:
            return None
    return state
```

Masked logits become $-\infty$ before softmax, so valid tokens keep their relative probabilities and invalid ones get exactly 0.

Regular expressions compile to finite automata. Nested structures such as arbitrary JSON need a stack, so they use a pushdown automaton. Checking 128,000 tokens at every step is too slow in Python, so libraries such as Outlines and XGrammar precompute the allowed set per state.

The guarantee is syntactic only. The output will parse, and may still be wrong. It also holds only if generation is not cut off by the token budget. A constraint that forbids the model's preferred phrasing can lower answer quality, so leave room to reason before the constrained part.

### A small automaton you can run

Here is an automaton for the text `{"n":` followed by one or more digits and `}`, with a vocabulary where tokens cross several states:

```python
import numpy as np

T = {(0, "{"): 1, (1, '"'): 2, (2, "n"): 3, (3, '"'): 4, (4, ":"): 5, (7, "}"): 7}
for d in "0123456789":
    T[(5, d)] = 6
    T[(6, d)] = 6
T[(6, "}")] = 7

def advance(state, token):
    for ch in token:
        state = T.get((state, ch))
        if state is None:
            return None
    return state

vocab = ['{', '{"', '"n":', 'n"', '7', '42', '4a', '}', '7}', 'x']
for state in (0, 1, 6):
    print(state, [t for t in vocab if advance(state, t) is not None])

logits = np.array([0.5, 1.0, 2.0, 0.0, 1.5, 0.3, 2.5, 0.2, 0.1, 3.0])
mask = np.array([advance(6, t) is not None for t in vocab])   # state 6: inside the digits
z = np.where(mask, logits, -np.inf)
p = np.exp(z - z.max()); p /= p.sum()
print({t: round(float(x), 3) for t, x in zip(vocab, p) if x > 0})
```

It prints `0 ['{', '{"']`, then `1 ['"n":']`, then `6 ['7', '42', '}', '7}']`, and finally `{'7': 0.549, '42': 0.165, '}': 0.15, '7}': 0.135}`. In state 1 only the token `"n":` is legal, and it crosses four automaton states at once. In state 6 the token `4a` is rejected because `a` is not a digit, even though it has the second-highest logit. The token `x` has the highest logit and gets probability 0.

### Why the walk is slow

I timed a pure Python loop like this for one state over a random vocabulary of 128,256 tokens with an average length of 5.5 characters, using a toy automaton. On one machine it took about 20 ms when the automaton rejected most tokens at the first character, and about 50 ms when it accepted nearly all of them. A decode step for Llama 3 8B is about 5 ms. A mask that costs four to ten decode steps per token is useless, hence the precomputed masks below. Treat these as rough timings from one run.

_Practice:_ [Grammar-Constrained Decoding](problem:lm-grammar-constrained-decoding)

## Sizing the chunk and preempting

With token budget $M$ and $d$ active decoders, a prompt of $P$ tokens needs

$$n = \left\lceil \frac{P}{M - d} \right\rceil$$

iterations. For $P = 8000$, $M = 512$, $d = 20$ that is 17. Every one of those iterations re-reads the weights, so chunking adds weight traffic that a single large prefill would not have paid. It also adds attention work in the same total amount but in smaller, less efficient pieces. Choose $M$ from the ITL target: the largest budget whose iteration time still meets it.

When memory runs out, an engine preempts a sequence and has two ways to bring it back:

| Method    | Cost to resume                           | Favoured when                           |
| --------- | ---------------------------------------- | --------------------------------------- |
| Swap      | Copy KV blocks to host memory and back   | Sequences are long and the link is fast |
| Recompute | Run prefill again over prompt and output | Sequences are short                     |

Scheduling is also a fairness problem. First come, first served lets one long prompt delay everyone behind it. Shortest-first lowers mean latency and can starve long requests.

### Swap or recompute: the arithmetic

For Llama 3 8B a 3,000-token sequence holds $3000 \times 128\text{ KiB} = 375$ MiB of cache. Swapping moves it out and back in. Over a link that moves 20 GB/s in each direction, one way takes 19.7 ms and the round trip 39.3 ms. Recomputing takes $3000 \times 16.2\ \mu\text{s} = 48.7$ ms of GPU compute. Both costs grow in a straight line with length, so the winner depends on the link: the round trip beats recompute when the link is faster than $2 \times 131{,}072\text{ bytes} / 16.2\ \mu\text{s} = 16$ GB/s. The comparison tilts further for long sequences, because the attention part of recompute grows faster than linearly. A swap uses the link and leaves the GPU free for other sequences, while a recompute uses GPU time that other requests wanted. The vLLM optimization docs say recompute is the default preemption mode in its V1 engine.

## Masks at scale

Precomputing which tokens are legal in each automaton state turns a per-step walk over the vocabulary into a lookup. A bitmask costs $|V|$ bits, so 1,000 states over 128,000 tokens take 16 MB. For Llama 3's vocabulary of 128,256 tokens one state is 16,032 bytes. Pushdown automata have unboundedly many stack configurations, so libraries cache the part of the mask that depends only on the current state and check the stack-dependent tokens at run time. The XGrammar paper describes this split into context-independent tokens, checked ahead of time, and context-dependent tokens, checked while decoding, and reports up to 100 times faster grammar-constrained decoding than earlier solutions.

Constraints also bias the distribution. Renormalising over legal tokens at each step is not the same as sampling whole strings from the model conditioned on being valid: a prefix that looks likely can lead into a region where the model's preferred continuations are all illegal, and local masking never revisits the choice.

A number makes this concrete. Let the model pick token A with probability 0.6 or token B with 0.4. After A, the only legal continuation X has model probability 0.01 (the other 99 percent of its mass is on illegal tokens). After B, the only legal continuation Y has probability 0.9. Local masking samples A 60 percent of the time, since both first tokens are legal, and then X is forced. Whole-string sampling given validity weighs the strings by their total probability: AX is $0.6 \times 0.01 = 0.006$ and BY is $0.4 \times 0.9 = 0.36$, so A would be chosen only $0.006/0.366 = 1.6$ percent of the time. The two methods differ by a factor of 37 in how often they choose A. Real engines use the cheap local version, and a paper on subword-aligned constrained generation (DOMINO) says that misaligned constraints can hurt accuracy.

## Capacity planning with Little's law

How many requests can run at once, and does memory or speed run out first? **Little's law** says the average number of requests in a system equals the arrival rate times the time each one stays: $L = \lambda W$. Take Llama 3 8B in BF16 on one H100, 8 requests per second, 400 output tokens each, and users who should see 30 tokens per second.

1. Time in system: $W = 400/30 = 13.3$ s. Running sequences: $L = 8 \times 13.3 = 107$.
2. Cache per sequence at an average context of 1,500 tokens: $1500 \times 128\text{ KiB} = 187.5$ MiB. For 107 sequences that is 19.5 GiB.
3. Step time: 4.79 ms for the weights plus $107 \times 187.5\text{ MiB} / 3.35\text{ TB/s} = 6.3$ ms for the cache, so 11.1 ms. Each user gets 90 tokens per second, three times the target.
4. Speed limit: the step may take 33.3 ms (30 tokens per second). That allows $(33.3 - 4.79)\text{ ms} \times 3.35\text{ TB/s} / (1500 \times 128\text{ KiB}) \approx 486$ sequences.
5. Memory limit: at 90 percent of 80 GB, $72 - 16.06 = 55.9$ GB is free, which holds 284 sequences of 1,500 tokens.

Memory binds first, at 284 sequences, not 486. Those 284 sequences at 13.3 s each serve at most $284/13.3 = 21$ requests per second. The recipe: find $L$ from the arrival rate and time target, multiply by cache per sequence, and compare with free memory before looking at speed.

## A worked example: why static batching wastes slots

A server has 4 slots. Three requests will generate 20 tokens and one will generate 500. Under static batching the batch runs until the longest reply is done: 500 steps. The useful work is 20 + 20 + 20 + 500 = 560 slot-steps out of 4 × 500 = 2,000 available, so the slots are **28% used**, and the three short replies are not returned until step 500. Under continuous batching the three short requests leave at step 20, and three waiting requests take their slots immediately. The slots stay close to full, and each short reply returns after 20 steps.

## In real systems

Iteration-level scheduling comes from the Orca paper and is the default in vLLM, TensorRT-LLM (called in-flight batching) and SGLang. Chunked prefill is an option or the default in these engines, following the Sarathi-Serve work. For structured output, Outlines introduced the precomputed-mask approach and XGrammar speeds up context-free grammars, and several serving engines let a request pass a JSON schema, a regular expression or a grammar.

The names to know:

- **vLLM scheduling.** `max_num_batched_tokens` (CLI `--max-num-batched-tokens`) is the token budget $M$. The docs say smaller values such as 2,048 give better ITL and larger ones better TTFT, and suggest more than 8,192 for throughput on small models on large GPUs. `max_num_seqs` caps concurrent sequences. In the V1 engine the docs say chunked prefill is enabled by default whenever possible. When the cache is too small the engine logs a preemption warning, and the docs suggest raising `gpu_memory_utilization`, or lowering `max_num_seqs` or `max_num_batched_tokens`.
- **vLLM structured outputs.** A request carries a `structured_outputs` field with one of `json`, `regex`, `choice` or `grammar`. The docs name xgrammar and guidance as backends, and the default setting (`auto`) picks one from the request. The older `guided_json`-style names were removed in v0.12.0 according to the docs, so check the version you run.
- **SGLang.** `--chunked-prefill-size` sets the chunk size, `--max-running-requests` the concurrency, `--schedule-policy` the queue order (default `fcfs`), and `--grammar-backend` picks xgrammar, outlines or llguidance.
- **TensorRT-LLM.** Its docs use the terms in-flight batching and chunked context (also called chunked prefill).
- **llama.cpp.** Grammars are written in GBNF and passed with `--grammar` or `--grammar-file`. A JSON schema goes in with `--json-schema` (short form `-j`) or `--json-schema-file`.

## Limits and failure modes, and how to measure

- **Head-of-line blocking.** A long prompt in front of short ones makes them wait. Chunking fixes the decoders' pauses but not the queue order.
- **Preemption thrash.** If the engine admits more than memory can hold, it preempts, recomputes, admits again and preempts again. Throughput falls even though every GPU step looks busy.
- **Budget too small.** Below the knee (295 tokens in the example) iterations take the same time whatever they hold, so prompts take longer for no benefit.
- **Prefill and decode interfering.** Chunked prefill reduces the stalls but the two still share a GPU. DistServe puts prefill and decode on different GPUs, and its authors report serving 7.4 times more requests or meeting a 12.6 times tighter latency target in their tests.
- **Dead ends in grammars.** If the mask is empty, no token is legal. A grammar written in a way the model cannot finish within its token budget produces cut-off output.
- **Quality.** The paper "Let Me Speak Freely?" reports lower reasoning accuracy under strict format constraints in its tests. Run your own comparison with and without the constraint.
- **CPU cost of masks.** A mask slower than the GPU step slows every token. XGrammar overlaps mask work with GPU execution.

**How to measure it yourself.** Log these per time window and look at the shape, not only the mean:

1. **TTFT split into queue time and prefill time.** Healthy: queue time near zero at normal load. Unhealthy: queue time that grows steadily, which means arrivals exceed capacity.
2. **ITL at p50 and p99.** Healthy (a rule of thumb): p99 within about 2 times p50. Unhealthy: p99 many times p50 when long prompts arrive, which means the budget is too large or chunking is off.
3. **Running and waiting counts and KV cache usage.** Healthy: usage below 100 percent with waiting near zero. Unhealthy: usage pinned near 100 percent with a growing waiting count.
4. **Preemptions per minute.** Healthy: close to zero. Unhealthy: a steady stream.

In vLLM the metrics page lists Prometheus names including `vllm:num_requests_running`, `vllm:num_requests_waiting`, `vllm:kv_cache_usage_perc`, `vllm:time_to_first_token_seconds`, `vllm:inter_token_latency_seconds` and `vllm:request_queue_time_seconds`.

## Common mistakes

- **Admitting by slot count only.** KV memory runs out first, as the capacity example shows (284 sequences against 486). Fix: the admission rule must estimate cache growth.
- **A chunk budget that ignores the decoders.** Each running sequence uses one token of the budget before any prompt token does. Fix: prompt tokens per iteration are $M - d$.
- **Setting the budget below the knee.** At $M = 128$ the 8,000-token prompt took 75 iterations and 360 ms. Fix: choose $M$ between the knee and the ITL limit.
- **Assuming a grammar guarantees a correct answer.** It guarantees the shape, not the content. Fix: validate values and keep checks on the meaning.
- **Letting a length limit cut a constrained output** and then passing it to a JSON parser. Fix: check the finish reason and retry or fail loudly.
- **Never testing preemption.** Under memory pressure, sequences are paused and resumed, and bugs there appear only under load. Fix: load-test with a deliberately small cache.
- **Walking the vocabulary at every step.** It took 20 to 50 ms in the toy test. Fix: precompute or cache the mask per state.
- **Comparing masked and unmasked sampling as if they were the same distribution.** Local masking gave 60 percent for a path that whole-string sampling gives 1.6 percent. Fix: evaluate quality on your task with the constraint on.

## Check yourself

1. Under continuous batching, when can a queued request start?
2. Budget 512, 20 active decoders: how many prompt tokens can this iteration process?
3. Why must grammar masking walk a token character by character?
4. What does a grammar constraint not guarantee?
5. Budget 256, 6 decoders, 2,000-token prompt: how many iterations until it starts decoding?
6. For Llama 3 8B on an H100 (16.2 microseconds per token of compute, 4.79 ms weight read), what is the iteration time with a budget of 1,024 tokens, and what is the largest budget that keeps ITL at or below 25 ms?
7. A service gets 5 requests per second, each with 600 output tokens, and users should see 40 tokens per second. How many sequences run at once, and how many GiB of cache do they need if the average context is 2,000 tokens at 128 KiB per token?
8. A vocabulary has 32,000 tokens and a grammar has 500 states. How many bytes do the bitmasks take?
9. A 3,000-token Llama 3 8B sequence is preempted. The link moves 20 GB/s each way and recompute costs 16.2 microseconds per token. Which is cheaper, swap (round trip) or recompute?
10. The model picks A with 0.7 and B with 0.3. The only legal continuation after A has model probability 0.02, and after B it has 0.8. What share of A would whole-string sampling given validity give, and what does local masking give?

<details class="answers">
<summary>Show answers</summary>

1. At the next iteration that has a free slot and enough KV memory.
2. 492.
3. Tokens are subwords, and any character inside one can make it invalid.
4. That the content is correct, or that the output is complete if the budget runs out.
5. $\lceil 2000/250 \rceil = 8$.
6. $1024 \times 16.2\ \mu\text{s} = 16.6$ ms. For 25 ms: $25\text{ ms}/16.2\ \mu\text{s} \approx 1{,}540$ tokens.
7. $W = 600/40 = 15$ s, so $L = 5 \times 15 = 75$ sequences. Cache per sequence is $2000 \times 128\text{ KiB} = 250$ MiB, so $75 \times 250 = 18{,}750$ MiB, which is 18.3 GiB.
8. $32000/8 = 4000$ bytes per state, so $4000 \times 500 = 2{,}000{,}000$ bytes, 2 MB.
9. The cache is $3000 \times 131{,}072 = 375$ MiB. One way is $393{,}216{,}000 / 20 \times 10^9 = 19.7$ ms, so the round trip is 39.3 ms. Recompute is $3000 \times 16.2 = 48.7$ ms. Swap is cheaper by about 9 ms.
10. Whole-string: A gives $0.7 \times 0.02 = 0.014$, B gives $0.3 \times 0.8 = 0.24$, so A has $0.014/0.254 = 5.5$ percent. Local masking gives A 70 percent, since both first tokens are legal.

</details>

## Going deeper

- **Yu et al., Orca (OSDI 2022).** Iteration-level scheduling and selective batching, the origin of continuous batching. Extends the continuous batching and engine iteration sections.
- **Agrawal et al., Sarathi-Serve (2024).** Chunked prefills and stall-free scheduling, with the capacity gains they measured. Extends the chunked prefill section.
- **Zhong et al., DistServe (2024).** Running prefill and decode on separate GPUs to remove interference. Extends the limits section.
- **Willard and Louf, Efficient Guided Generation (2023).** Turning a regular expression into an automaton and indexing the vocabulary. Extends the grammar-constrained decoding and masks sections.
- **Dong et al., XGrammar (2024).** Context-independent and context-dependent token masks for full grammars. Extends the masks section.
- **Tam et al., Let Me Speak Freely? (2024).** Measures how format constraints change reasoning accuracy. Extends the limits section.
- **vLLM documentation, Optimization and Tuning.** The real knobs for the token budget, chunking and preemption. Extends the sizing and capacity sections.
- **vLLM documentation, Structured Outputs.** The request fields and backends of a real engine. Extends the real systems section.
