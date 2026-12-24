# Continuous Batching, Chunked Prefill & Constrained Decoding

## Continuous (iteration-level) batching

Static batching makes scheduling decisions once per batch. **Continuous batching** (introduced by Orca, standard in vLLM and TensorRT-LLM) makes them before every decode step:

1. Remove any sequence that emitted the end token or reached its limit, and free its blocks.
2. Admit waiting requests while slots and KV memory allow.
3. Run one step for everything active.

::figure continuous | The same workload under both policies.

Slots stay full as long as work is waiting, and short replies return as soon as they finish. The gain over static batching depends on how unequal the reply lengths are. With identical lengths there is nothing to gain. With the long-tailed lengths of chat traffic it is commonly several-fold.

The real admission limit is usually KV memory, not a slot count. An engine must decide whether a new request's growth will fit, and preempt one when the estimate was too optimistic.

The batch is now **ragged**: sequences have different lengths and positions. That needs attention kernels that accept a per-sequence length and block table instead of one padded tensor.

::viz scheduler | Switch between static and continuous

_Practice:_ [Simulate Continuous (Iteration-Level) Batching](problem:inf-batch-continuous-batching)

## Chunked prefill

Continuous batching creates a new problem. Admitting an 8,000-token prompt means the next iteration is mostly that prefill, and every running decoder waits for it. Their ITL jumps from milliseconds to hundreds of milliseconds.

**Chunked prefill** (Sarathi-Serve) gives each iteration a token budget $M$:

1. Each running decoder takes 1 token of budget.
2. The rest goes to the next slice of a waiting prompt.
3. A request starts decoding after its last slice.

::figure chunked-prefill | A long prompt is spread over several iterations.

A side benefit: a prefill slice and decode tokens share one weight read, so decode rides on a compute-bound step. The cost is that the new request's own TTFT grows, because its prompt now takes several iterations and each includes decode work. A small $M$ protects ITL and slows prefill. A large $M$ does the reverse.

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

## Masks at scale

Precomputing which tokens are legal in each automaton state turns a per-step walk over the vocabulary into a lookup. A bitmask costs $|V|$ bits, so 1,000 states over 128,000 tokens take 16 MB. Pushdown automata have unboundedly many stack configurations, so libraries cache the part of the mask that depends only on the current state and check the stack-dependent tokens at run time.

Constraints also bias the distribution. Renormalising over legal tokens at each step is not the same as sampling whole strings from the model conditioned on being valid: a prefix that looks likely can lead into a region where the model's preferred continuations are all illegal, and local masking never revisits the choice.

## A worked example: why static batching wastes slots

A server has 4 slots. Three requests will generate 20 tokens and one will generate 500. Under static batching the batch runs until the longest reply is done: 500 steps. The useful work is 20 + 20 + 20 + 500 = 560 slot-steps out of 4 × 500 = 2,000 available, so the slots are **28% used**, and the three short replies are not returned until step 500. Under continuous batching the three short requests leave at step 20, and three waiting requests take their slots immediately. The slots stay close to full, and each short reply returns after 20 steps.

## Common mistakes

- **Admitting by slot count only.** KV memory runs out first, so the admission rule must estimate cache growth.
- **A chunk budget that ignores the decoders.** Each running sequence uses one token of the budget before any prompt token does.
- **Assuming a grammar guarantees a correct answer.** It guarantees the shape, not the content.
- **Letting a length limit cut a constrained output** and then passing it to a JSON parser.
- **Never testing preemption.** Under memory pressure, sequences are paused and resumed, and bugs there appear only under load.

## In real systems

Iteration-level scheduling comes from the Orca paper and is the default in vLLM, TensorRT-LLM (called in-flight batching) and SGLang. Chunked prefill is an option or the default in these engines, following the Sarathi-Serve work. For structured output, Outlines introduced the precomputed-mask approach and XGrammar speeds up context-free grammars, and several serving engines let a request pass a JSON schema, a regular expression or a grammar.

## Check yourself

1. Under continuous batching, when can a queued request start?
2. Budget 512, 20 active decoders: how many prompt tokens can this iteration process?
3. Why must grammar masking walk a token character by character?
4. What does a grammar constraint not guarantee?
5. Budget 256, 6 decoders, 2,000-token prompt: how many iterations until it starts decoding?

<details class="answers">
<summary>Show answers</summary>

1. At the next iteration that has a free slot and enough KV memory.
2. 492.
3. Tokens are subwords, and any character inside one can make it invalid.
4. That the content is correct, or that the output is complete if the budget runs out.
5. $\lceil 2000/250 \rceil = 8$.

</details>
