# MLA, PagedAttention & Speculative Decoding

## Multi-Head Latent Attention

GQA shrinks the cache by storing fewer KV heads. **Multi-Head Latent Attention** (DeepSeek-V2 and V3) keeps the heads and stores something smaller than them. Each token is projected to one low-rank latent,

$$c = x\, W_{DKV} \in \mathbb{R}^{d_c}, \qquad K = c\, W_{UK}, \quad V = c\, W_{UV}$$

and only $c$ is cached.

::figure mla | The per-head keys and values are functions of the latent.

In DeepSeek-V2, $d_c = 512$ plus a 64-wide positional key, 576 numbers per token per layer. Full MHA with 128 heads of width 128 would store $2 \times 128 \times 128 = 32{,}768$, about 57× more.

Rebuilding full $K$ and $V$ on every step would give back the compute, so the up-projections are folded into their neighbours. Since $K = c\,W_{UK}$, the score $q^\top k = (q\, W_{UK}^\top)^\top c$ can be computed by absorbing $W_{UK}$ into the query side, and $W_{UV}$ can be absorbed into $W_O$. Attention then runs directly on latents.

RoPE complicates this: a rotation between $q$ and $k$ sits in the middle of the product and stops the absorption. MLA therefore carries a small separate key for position. The exercise omits that part and builds the low-rank path only.

_Practice:_ [Multi-Head Latent Attention](problem:inf-attn-multi-head-latent)

## PagedAttention

A request's final length is unknown when it arrives. Reserving `max_seq_len` slots in one contiguous buffer wastes everything the reply does not use, and freed buffers of mixed sizes leave gaps. The vLLM paper measured that in such systems only 20% to 38% of reserved KV memory held real token states.

**PagedAttention** applies operating-system paging:

- KV memory is cut into fixed-size blocks, for example 16 tokens.
- Each sequence has a **block table** mapping logical block number to physical block.
- A block is taken from the free list only when the previous one is full.
- When the sequence ends, its blocks return to the free list.

::figure paged | Two sequences, interleaved in physical memory.

Any free block fits any request, so external fragmentation disappears. Internal waste is at most `block_size - 1` slots per sequence. Block size trades that waste against the size of the block table and less contiguous reads.

Sharing follows naturally: two sequences with a common prefix point at the same physical blocks, each block keeps a reference count, and a sequence that needs to write into a shared partial block copies it first (**copy-on-write**). This is the mechanism under parallel sampling and prefix caching.

Running out of blocks mid-generation is now possible, since nothing was reserved. An engine then preempts a sequence, either swapping its blocks to host memory or dropping them and recomputing later.

_Practice:_ [PagedAttention Block Allocation](problem:inf-kv-paged-attention)

## Speculative Decoding

A batch-1 decode step leaves almost all compute idle. Scoring 5 positions costs about the same as scoring 1, because the time goes into reading weights. But position $n+2$ depends on token $n+1$, which is not known yet. So guess it.

1. A small **draft model** proposes $\gamma$ tokens, with distributions $q_i$.
2. The **target model** scores all of them in one pass, giving $p_i$ at $\gamma + 1$ positions.
3. Walk the draft in order. Accept token $x_i$ with probability $\min\big(1, p_i(x_i)/q_i(x_i)\big)$.
4. At the first rejection, sample a replacement from $\max(0, p_i - q_i)$, renormalised, and discard the rest.
5. If all are accepted, sample one more token from $p_{\gamma+1}$.

::figure speculative | One target pass, three tokens.

## Why speculative decoding changes nothing but speed

Follow the probability that a given token $v$ is emitted at one position. Through acceptance:

$$q(v)\cdot \min\!\Big(1, \frac{p(v)}{q(v)}\Big) = \min\big(p(v), q(v)\big)$$

The total rejection probability is $1 - \sum_w \min(p(w), q(w)) = \sum_w \max(0, p(w) - q(w))$. That is exactly the normaliser of the residual distribution, so the path through rejection contributes $\max(0, p(v) - q(v))$. Adding the two:

$$\min(p, q) + \max(0, p - q) = p$$

The output distribution is the target's, whatever the draft is. A bad draft costs time, never quality.

Example with $p = [0.5, 0.3, 0.2]$ and $q = [0.7, 0.2, 0.1]$: acceptance contributes $[0.5, 0.2, 0.1]$ and resampling $[0, 0.1, 0.1]$. The total is $p$.

::viz speculative | Change the draft and check the total column

## When speculation pays

With a per-token acceptance rate $\alpha$, treated as constant, the expected number of tokens per target pass is

$$E = \sum_{k=0}^{\gamma} \alpha^k = \frac{1 - \alpha^{\gamma+1}}{1 - \alpha}$$

At $\gamma = 4$: $\alpha = 0.8$ gives 3.36 tokens, $\alpha = 0.5$ gives 1.94. The real speed-up is $E$ divided by the cost of a round relative to a normal step, which includes the draft. It shrinks under large batches, where the spare compute that made verification free is already in use.

## Choosing the draft length

A longer draft accepts more tokens per round but spends more time drafting. Let one draft step cost a fraction $c$ of a target step, and assume verification costs one target step. The speed-up is

$$S(\gamma) = \frac{1 - \alpha^{\gamma+1}}{(1-\alpha)(1 + \gamma c)}$$

With $\alpha = 0.8$ and $c = 0.1$:

| $\gamma$ | 1    | 2    | 4    | 6    | 8    |
| -------- | ---- | ---- | ---- | ---- | ---- |
| $S$      | 1.64 | 2.03 | 2.40 | 2.47 | 2.40 |

The curve has a maximum, because each extra draft token is accepted only if all earlier ones were, with probability $\alpha^{\gamma}$, while its cost is paid every time.

The acceptance rate itself is a distance between distributions. Averaged over draft samples,

$$\alpha = \sum_v \min\big(p(v), q(v)\big) = 1 - \tfrac12 \sum_v |p(v) - q(v)|$$

that is, one minus the total variation distance. No acceptance rule that keeps the output exactly distributed as $p$ can accept more often than this.

## Folding the MLA projections

Split $W_{UK}$ into per-head blocks $W_{UK}^{h} \in \mathbb{R}^{d_c \times d_h}$. The content score of head $h$ is

$$q_h^\top k_h = \big(x W_Q^{h}\big)\big(c\, W_{UK}^{h}\big)^\top = x\,\underbrace{W_Q^{h} W_{UK}^{h\top}}_{d \times d_c}\, c^\top$$

The bracketed product is a constant matrix, computed once. On the value side, $\big(\sum_t a_t\, c_t W_{UV}^h\big) = \big(\sum_t a_t c_t\big) W_{UV}^h$ by linearity, so the weighted sum is taken over latents and projected once per head. The catch is compute: each head now scores in $d_c = 512$ dimensions instead of 128, trading FLOPs for bytes. That is a good trade exactly when decode is memory-bound.

## Common mistakes

- **Counting query heads in the MLA cache.** MLA caches one latent per token per layer, whatever the number of heads.
- **A block size of 1.** It wastes nothing but makes the block table as long as the cache and the gather very slow.
- **Forgetting copy-on-write.** Two sequences sharing a block must not write into it until one of them takes a private copy.
- **Judging speculation at batch 1 only.** With a large batch the spare compute is gone and the gain shrinks or disappears.
- **Thinking a weak draft changes the answers.** It only wastes time. The output distribution stays the target's.

## In real systems

MLA is used by DeepSeek-V2 and V3, and the saving in cache size is what lets those models serve long contexts at low cost. PagedAttention is the memory manager in vLLM, and similar block tables exist in TensorRT-LLM and SGLang. Speculative decoding ships in these engines too, with several ways of proposing tokens: a small draft model, a lookup in the prompt itself, or extra prediction heads on the target (Medusa, EAGLE). All of them verify with the same accept-or-resample rule shown above.

## Check yourself

1. What does MLA write to the cache per token per layer in DeepSeek-V2?
2. Block size 16, a sequence of 33 tokens. How many blocks, and how many slots are wasted?
3. A draft equals the target exactly. What is the acceptance rate, and how many tokens does a round with $\gamma = 4$ produce?
4. Why stop at the first rejection?
5. With $\alpha = 0.5$ and $c = 0.1$, is $\gamma = 4$ better than $\gamma = 2$?

<details class="answers">
<summary>Show answers</summary>

1. The 512-wide latent and the 64-wide positional key.
2. Three blocks, 15 slots unused.
3. 1, and 5 tokens.
4. Later draft tokens were proposed on the assumption that the rejected one was correct.
5. No. $S(2) = 1.75/1.2 = 1.46$ and $S(4) = 1.94/1.4 = 1.38$.

</details>
