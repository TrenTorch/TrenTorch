# MLA, PagedAttention & Speculative Decoding

## Multi-Head Latent Attention

GQA shrinks the cache by storing fewer KV heads. **Multi-Head Latent Attention** (DeepSeek-V2 and V3) keeps the heads and stores something smaller than them. Each token is projected to one low-rank latent,

$$c = x\, W_{DKV} \in \mathbb{R}^{d_c}, \qquad K = c\, W_{UK}, \quad V = c\, W_{UV}$$

and only $c$ is cached.

::figure mla | The per-head keys and values are functions of the latent.

In DeepSeek-V2, $d_c = 512$ plus a 64-wide positional key, 576 numbers per token per layer. Full MHA with 128 heads of width 128 would store $2 \times 128 \times 128 = 32{,}768$, about 57× more.

Rebuilding full $K$ and $V$ on every step would give back the compute, so the up-projections are folded into their neighbours. Since $K = c\,W_{UK}$, the score $q^\top k = (q\, W_{UK}^\top)^\top c$ can be computed by absorbing $W_{UK}$ into the query side, and $W_{UV}$ can be absorbed into $W_O$. Attention then runs directly on latents.

RoPE complicates this: a rotation between $q$ and $k$ sits in the middle of the product and stops the absorption. MLA therefore carries a small separate key for position. The exercise builds the low-rank path only.

### How we got here

Each step attacked the same number, the KV bytes per token:

- **MHA** (the original transformer): every query head has its own key and value head. Llama 2 7B stores $2 \cdot 32 \cdot 32 \cdot 128 \cdot 2$ bytes, or 512 KiB, per token.
- **MQA** (Shazeer, 2019): all query heads share one KV head. The cache is 32 times smaller for that model, but quality can drop.
- **GQA** (Ainslie et al., 2023): query heads share KV heads in groups. Llama 2 70B and Llama 3 use 8 KV heads, so Llama 3 8B stores 128 KiB per token, 4 times less than Llama 2 7B.
- **MLA**: no sharing between heads. The saving comes from compressing what all heads read.

The DeepSeek-V2 paper reports a 93.3 percent smaller KV cache than its dense predecessor DeepSeek 67B. It does not split that figure between MLA and its other serving changes, which include quantising the cache to about 6 bits per element. In the paper's own ablations MLA scored better than full multi-head attention.

_Practice:_ [Multi-Head Latent Attention](problem:inf-attn-multi-head-latent)

## MLA in numbers, and folding the projections

Per token and per layer, the three layouts store:

| Layout                             | Numbers per token per layer | Compared with MLA |
| ---------------------------------- | --------------------------- | ----------------- |
| MHA, 128 heads of width 128        | 32,768                      | 56.9× more        |
| GQA, 8 KV heads of width 128       | 2,048                       | 3.6× more         |
| MLA, 512 latent plus 64 positional | 576                         | 1                 |

MLA's 576 equals $2.25 \times 2 \times 128$, the cost of a GQA model with 2.25 KV heads, while keeping 128 distinct heads. Take 60 layers (the DeepSeek-V2 config) and BF16. MLA stores $576 \cdot 60 \cdot 2 = 69{,}120$ bytes (67.5 KiB) per token, and 128k tokens take 8.4 GiB. Full MHA would store 3.75 MiB per token, and 128k tokens would take 480 GiB, more than any single GPU holds.

::figure kv-per-token | KV cache per token in BF16. Llama 2 7B needs 512 KiB, Llama 3 70B 320 KiB and Llama 3 8B 128 KiB; the 60-layer MLA model needs 67.5 KiB, 7.6 times less than Llama 2 7B.

### Folding the projections

Split $W_{UK}$ into per-head blocks $W_{UK}^{h} \in \mathbb{R}^{d_c \times d_h}$. The content score of head $h$ is

$$q_h^\top k_h = \big(x W_Q^{h}\big)\big(c\, W_{UK}^{h}\big)^\top = x\,\underbrace{W_Q^{h} W_{UK}^{h\top}}_{d \times d_c}\, c^\top$$

The bracketed product is a constant matrix, computed once. On the value side, $\big(\sum_t a_t\, c_t W_{UV}^h\big) = \big(\sum_t a_t c_t\big) W_{UV}^h$ by linearity, so the weighted sum is taken over latents and projected once per head. The catch is compute: each head now scores in $d_c = 512$ dimensions instead of 128, trading FLOPs for bytes. That is a good trade exactly when decode is memory-bound.

How good? Count the work for one cached token in one layer during decode, with one new query. Under MLA all 128 heads read the same 576 numbers (1,152 bytes in BF16). Scores cost $2 \cdot 128 \cdot 576$ FLOPs and the weighted sum costs $2 \cdot 128 \cdot 512$, together 278,528 FLOPs, or 242 FLOP per byte. Plain MHA does 1 FLOP per byte, and Llama 3 8B with GQA does 4, because 4 query heads share each KV head. An H100 needs about 295 FLOP per byte to be compute-bound. So MHA and GQA attention sit far on the memory side, while absorbed MLA attention is close to balanced.

## PagedAttention

A request's final length is unknown when it arrives. Reserving `max_seq_len` slots in one contiguous buffer wastes everything the reply does not use, and freed buffers of mixed sizes leave gaps. The vLLM paper measured that in such systems only 20% to 38% of reserved KV memory held real token states.

**PagedAttention** applies operating-system paging:

- KV memory is cut into fixed-size blocks, for example 16 tokens.
- Each sequence has a **block table** mapping logical block number to physical block.
- A block is taken from the free list only when the previous one is full.
- When the sequence ends, its blocks return to the free list.

::figure paged | Two sequences, interleaved in physical memory.

Any free block fits any request, so external fragmentation disappears. Internal waste is at most `block_size - 1` slots per sequence. Block size trades that waste against table size and read efficiency.

Sharing follows naturally: two sequences with a common prefix point at the same physical blocks, each block keeps a reference count, and a sequence that needs to write into a shared partial block copies it first (**copy-on-write**). This is the mechanism under parallel sampling and prefix caching.

Running out of blocks mid-generation is now possible, since nothing was reserved. An engine then preempts a sequence, either swapping its blocks to host memory or dropping them and recomputing later.

_Practice:_ [PagedAttention Block Allocation](problem:inf-kv-paged-attention)

## Block tables in numbers

Take Llama 3 8B in BF16: 131,072 bytes (128 KiB) per token across all layers. A block of 16 tokens is then 2 MiB.

**Without paging.** To be safe for a maximum length of 8,192 tokens, each sequence reserves $8192 \times 128$ KiB = 1 GiB. In the 55.94 GB left after the weights (Chapter B3) that is 52 sequences, however short they turn out.

**With paging.** If the average sequence really holds 500 tokens, then with block size 16 the average waste is about 7.5 tokens, and each sequence uses about 507.5 tokens' worth of memory. The same 55.94 GB holds about 841 sequences, 16 times more. The real gain depends on your length distribution, but the reservation is gone.

How big should the block be? Three effects pull in different directions:

| Block size | Table entries for 8,192 tokens | Average waste per sequence |
| ---------- | ------------------------------ | -------------------------- |
| 1          | 8,192                          | 0                          |
| 16         | 512                            | 7.5 tokens (0.94 MiB)      |
| 128        | 64                             | 63.5 tokens (7.9 MiB)      |

With 4-byte entries even 8,192 table entries are only 32 KiB, so the table is not the memory problem. The cost of tiny blocks is in the attention kernel, which looks up the table and fetches one physical block per logical block. A block of 1 token means a separate small read per token, while 16 tokens form a contiguous chunk that reads efficiently. Large blocks waste memory and make prefix sharing coarser, because only full blocks can be shared.

### A toy allocator

This shows the whole mechanism: a free list, reference counts, a block table, fork and copy-on-write. It copies no data; a real engine would copy the 16 slots at that line.

```python
BLOCK = 16

class Pool:
    def __init__(self, n_blocks):
        self.free = list(range(n_blocks))
        self.ref = [0] * n_blocks

    def take(self):
        b = self.free.pop()          # IndexError means memory is full
        self.ref[b] = 1
        return b

    def release(self, b):
        self.ref[b] -= 1
        if self.ref[b] == 0:
            self.free.append(b)

class Seq:
    def __init__(self, pool):
        self.pool, self.table, self.n = pool, [], 0

    def append_token(self):
        if self.n % BLOCK == 0:                      # last block is full: new block
            self.table.append(self.pool.take())
        elif self.pool.ref[self.table[-1]] > 1:      # shared partial block: copy on write
            self.pool.release(self.table[-1])
            self.table[-1] = self.pool.take()        # (a real engine also copies the data)
        self.n += 1

    def fork(self):
        child = Seq(self.pool)
        child.table, child.n = list(self.table), self.n
        for b in self.table:
            self.pool.ref[b] += 1
        return child

    def finish(self):
        for b in self.table:
            self.pool.release(b)

pool = Pool(8)
a = Seq(pool)
for _ in range(33):
    a.append_token()
print("blocks used:", len(a.table), "wasted slots:", len(a.table) * BLOCK - a.n)

b = a.fork()
print("after fork, free blocks:", len(pool.free), "refs:", [pool.ref[x] for x in a.table])
b.append_token()                                     # writes into the shared partial block
print("after child writes, free blocks:", len(pool.free), "refs:", [pool.ref[x] for x in a.table])
a.finish(); b.finish()
print("after both finish, free blocks:", len(pool.free))
```

It prints `blocks used: 3 wasted slots: 15`, then `after fork, free blocks: 5 refs: [2, 2, 2]`, then `after child writes, free blocks: 4 refs: [2, 2, 1]`, then `after both finish, free blocks: 8`. The fork used no memory. The child's first write cost one block, for the partial block it had to own. All 8 blocks come back.

## Sharing, eviction and running out of blocks

**Prefix caching** reuses blocks across different requests. An engine can name each full block by a hash of its tokens together with the tokens before it, and keep finished blocks around instead of freeing them. A new request whose first blocks hash to known names simply points at those blocks. Only full blocks can match. SGLang keeps the same idea as a tree of token prefixes (RadixAttention) and evicts the least recently used leaves first.

A worked case: 100 requests start with the same 1,000-token system prompt, which is 62 full blocks (992 tokens) plus 8 tokens in a partial block. Without sharing the prompts take $100 \times 1000 \times 128$ KiB = 13.1 GB. With sharing the 62 blocks exist once (0.13 GB) and each request keeps its own 8 leftover tokens (0.1 GB in total), 0.235 GB altogether. That frees 12.9 GB and skips 99 of the 100 prefills for those 992 tokens.

**When blocks run out**, an engine has two ways to preempt a sequence. It can _swap_ the blocks to host memory and bring them back later, or _recompute_ by dropping them and running prefill again on the prompt plus what was generated. Take a 2,000-token sequence on Llama 3 8B: its cache is 262 MB. Assuming a link that moves 50 GB/s, one copy takes 5.2 ms. Recompute at peak H100 speed is $2 \times 8.03 \times 10^9 \times 2000 / (989 \times 10^{12}) = 32$ ms, and real prefill is slower. So swapping looks cheaper on paper, but it is many small block transfers over a shared link into limited host memory. vLLM's V1 engine no longer swaps and recomputes instead, so which one you get depends on the engine and its version. Either way preemption is lost work, so a healthy system rarely does it.

Log the number of preemptions and the fraction of blocks in use. If blocks sit near 100 percent and preemptions climb, you are running more sequences than the cache can hold. Lower the batch limit, shorten the maximum length, or quantise the cache (Chapter B6).

## Speculative Decoding

A batch-1 decode step leaves almost all compute idle. Scoring 5 positions costs about the same as scoring 1, because the time goes into reading weights. But position $n+2$ depends on token $n+1$, which is not known yet. So guess it.

1. A small **draft model** proposes $\gamma$ tokens, with distributions $q_i$.
2. The **target model** scores all of them in one pass, giving $p_i$ at $\gamma + 1$ positions.
3. Walk the draft in order. Accept token $x_i$ with probability $\min\big(1, p_i(x_i)/q_i(x_i)\big)$.
4. At the first rejection, sample a replacement from $\max(0, p_i - q_i)$, renormalised, and discard the rest.
5. If all are accepted, sample one more token from $p_{\gamma+1}$.

::figure speculative | One target pass, three tokens.

The draft and the target must use the same tokenizer, because $q$ and $p$ must be distributions over the same tokens. With greedy decoding the target's $p$ puts all its mass on one token, so the rule reduces to "accept the draft token if it is the target's top choice".

## Why speculative decoding changes nothing but speed

Follow the probability that a given token $v$ is emitted at one position. Through acceptance:

$$q(v)\cdot \min\!\Big(1, \frac{p(v)}{q(v)}\Big) = \min\big(p(v), q(v)\big)$$

The total rejection probability is $1 - \sum_w \min(p(w), q(w)) = \sum_w \max(0, p(w) - q(w))$. That is exactly the normaliser of the residual distribution, so the path through rejection contributes $\max(0, p(v) - q(v))$. Adding the two:

$$\min(p, q) + \max(0, p - q) = p$$

The output distribution is the target's, whatever the draft is. A bad draft costs time, never quality.

Example with $p = [0.5, 0.3, 0.2]$ and $q = [0.7, 0.2, 0.1]$: acceptance contributes $[0.5, 0.2, 0.1]$ and resampling $[0, 0.1, 0.1]$. The total is $p$.

::figure draft-invariance | The target probabilities p = [0.50, 0.30, 0.20] reached through two different drafts. Each bar is the mass accepted from the draft plus the mass added by resampling, and the total is p both times. Only the speed changes: the close draft gives 3.36 tokens per target pass at a draft length of 4, the far one 2.31.

You can check the algebra by simulation. This draws 200,000 tokens with exactly the rule above:

```python
import numpy as np

rng = np.random.default_rng(0)
p = np.array([0.5, 0.3, 0.2])   # target
q = np.array([0.7, 0.2, 0.1])   # draft

def one_token():
    x = rng.choice(3, p=q)                      # draft proposes
    if rng.random() < min(1.0, p[x] / q[x]):    # accept
        return x, True
    resid = np.maximum(p - q, 0)
    return rng.choice(3, p=resid / resid.sum()), False

out = [one_token() for _ in range(200_000)]
tokens = np.array([t for t, _ in out])
print("output frequencies:", np.bincount(tokens, minlength=3) / len(tokens))
print("acceptance rate:   ", round(np.mean([a for _, a in out]), 3))
print("sum of min(p, q):  ", round(np.minimum(p, q).sum(), 3))
```

It prints frequencies `[0.499675 0.300845 0.19948 ]`, which equal $p$ up to sampling noise, and an acceptance rate of 0.801 against $\sum \min(p,q) = 0.8$.

## When speculation pays

With a per-token acceptance rate $\alpha$, treated as constant, the expected number of tokens per target pass is

$$E = \sum_{k=0}^{\gamma} \alpha^k = \frac{1 - \alpha^{\gamma+1}}{1 - \alpha}$$

The first token is always produced (the $k=0$ term). The second is produced only if the first was accepted, probability $\alpha$, and so on. At $\gamma = 4$: $\alpha = 0.8$ gives 3.36 tokens, $\alpha = 0.5$ gives 1.94. The real speed-up is $E$ divided by the cost of a round relative to a normal step, which includes the draft.

### Choosing the draft length

A longer draft accepts more tokens per round but takes longer to draft. Let one draft step cost a fraction $c$ of a target step, and assume verification costs one target step. The speed-up is

$$S(\gamma) = \frac{1 - \alpha^{\gamma+1}}{(1-\alpha)(1 + \gamma c)}$$

With $\alpha = 0.8$ and $c = 0.1$:

| $\gamma$ | 1    | 2    | 4    | 6    | 8    |
| -------- | ---- | ---- | ---- | ---- | ---- |
| $S$      | 1.64 | 2.03 | 2.40 | 2.47 | 2.40 |

The curve has a maximum, because a draft token is accepted only if all earlier ones were, with probability $\alpha^{\gamma}$, while its cost is paid every time.

The best $\gamma$ moves a lot with the two inputs. Computing $S$ for different drafts:

| $\alpha$ | $c$  | best $\gamma$ | $S$ at best $\gamma$ |
| -------- | ---- | ------------- | -------------------- |
| 0.5      | 0.1  | 2             | 1.46                 |
| 0.6      | 0.1  | 3             | 1.67                 |
| 0.8      | 0.1  | 6             | 2.47                 |
| 0.8      | 0.3  | 3             | 1.55                 |
| 0.9      | 0.05 | 13            | 4.67                 |

Two lessons. A draft costing 30 percent of the target is hard to justify even at $\alpha = 0.8$: it gives 1.55, far less than the 2.47 of a draft three times cheaper. And a very accurate, very cheap draft rewards long proposals. Measure $\alpha$ on your own prompts, since it depends on the task.

The acceptance rate itself is a distance between distributions. Averaged over draft samples,

$$\alpha = \sum_v \min\big(p(v), q(v)\big) = 1 - \tfrac12 \sum_v |p(v) - q(v)|$$

that is, one minus the total variation distance. No acceptance rule that keeps the output exactly distributed as $p$ can accept more often than this. For $p = [0.6, 0.3, 0.1]$ and $q = [0.3, 0.4, 0.3]$: $\alpha = 0.3 + 0.3 + 0.1 = 0.7$.

## Speculation under load

The speed-up formula assumes the target step costs the same whether it scores 1 position or $\gamma + 1$. That is true only while the step is memory-bound. For Llama 3 8B on an H100 in BF16, a step turns compute-bound at about 295 tokens (Chapter B6). With $B$ sequences each verifying $\gamma + 1 = 5$ tokens, the step holds $5B$ tokens and passes 295 at $B = 59$.

A simple model: normal decoding gives $B$ tokens per step, and a step takes $\max(t_{\text{mem}}, 2PB/F)$. A speculative round takes $\gamma c\, t_{\text{mem}}$ to draft plus $\max(t_{\text{mem}}, 2P(\gamma+1)B/F)$ to verify, and gives $B \cdot E$ tokens. Use $\alpha = 0.8$, $\gamma = 4$, $c = 0.1$, so $E = 3.36$:

| Batch $B$ | Normal tokens/s | Speculative tokens/s | Ratio | Verify step |
| --------- | --------------- | -------------------- | ----- | ----------- |
| 1         | 208             | 501                  | 2.40  | 4.79 ms     |
| 32        | 6,675           | 16,028               | 2.40  | 4.79 ms     |
| 64        | 13,350          | 30,242               | 2.27  | 5.20 ms     |
| 128       | 26,700          | 34,953               | 1.31  | 10.39 ms    |
| 256       | 53,400          | 37,905               | 0.71  | 20.79 ms    |

::figure speculation-under-load | Speed-up from speculative decoding (accept rate 0.8, 4 draft tokens, draft cost 0.1) as the batch grows. It stays at 2.40 until batch 59, drops to 1.0 near batch 175 and bottoms out near 0.62.

The gain holds up to about $B = 59$, then falls, and in this model speculation loses at $B = 175$. The reason is wasted work: only 3.36 of the 5 scored tokens per sequence are kept, so 33 percent of the verification compute is thrown away, and at high batch compute is the limit. The model is rough: it ignores attention and cache reads, and it charges the draft a fixed fraction of a step even at large batch. But the direction is robust, and it is why speculation suits latency-sensitive, lightly loaded traffic.

## In real systems

MLA is used by DeepSeek-V2 and V3, and its small cache is what lets those models serve long contexts cheaply. PagedAttention is the memory manager in vLLM. TensorRT-LLM also keeps its KV cache as a pool of fixed-size blocks that later requests can reuse, and SGLang keeps cached prefixes in a radix tree. Speculative decoding ships in these engines too, with several ways of proposing tokens: a small draft model, a lookup in the prompt itself, or extra prediction heads on the target (Medusa, EAGLE). All of them verify with the same accept-or-resample rule shown above.

Where the ideas appear in software, to the best of our knowledge:

- vLLM sets the block size with a `block_size` option and the memory share with `gpu_memory_utilization`. The PagedAttention paper chose 16 tokens as its default block size. Defaults change between releases (recent code resolves the block size per platform, and has prefix caching on by default), so read the docs for your version. Automatic prefix caching is controlled by `enable_prefix_caching` in the Python `LLM` class and the equivalent server flag.
- SGLang's RadixAttention keeps a radix tree over cached token sequences and evicts the least recently used ones first.
- Hugging Face Transformers supports assisted generation: pass a smaller model as `assistant_model` to `generate`. A variant with no draft model looks up n-grams in the prompt, enabled with `prompt_lookup_num_tokens`.
- MLA is a property of how a model is trained. A standard Llama checkpoint does not have it, and the engine reads the layout from the model's config.

## Common mistakes

- **Counting query heads in the MLA cache.** Error: a number 128 times too large. Fix: MLA caches one latent per token per layer, whatever the number of heads.
- **Forgetting the positional key in MLA.** Error: 512 instead of 576 numbers per token. Fix: add the 64-wide RoPE key.
- **A block size of 1.** Error: no waste, but the block table is as long as the cache and the gather is very slow. Fix: use blocks such as 16 tokens.
- **Forgetting copy-on-write.** Error: two sequences sharing a block both write into it. Fix: keep a reference count, and copy before the first write to a shared block.
- **Expecting prefix hits from partial blocks.** Error: assuming a 1,000-token prompt is fully reused. Fix: only the 62 full blocks (992 tokens) match; the last 8 tokens are recomputed.
- **Judging speculation at batch 1 only.** Error: a 2.4× gain disappears (or turns to 0.7×) under load. Fix: measure at your real batch size.
- **Thinking a weak draft changes the answers.** Error: avoiding a small draft out of fear for quality. Fix: a weak draft only wastes time. The output distribution stays the target's.
- **Picking $\gamma$ without measuring $\alpha$.** Error: $\gamma = 8$ on a poor match ($\alpha = 0.5$, $c = 0.1$) gives $S = 1.11$, while $\gamma = 2$ gives 1.46. Fix: log the accepted-token rate per request and set $\gamma$ from the formula.

## Check yourself

1. What does MLA write to the cache per token per layer in DeepSeek-V2?
2. Block size 16, a sequence of 33 tokens. How many blocks, and how many slots are wasted?
3. A draft equals the target exactly. What is the acceptance rate, and how many tokens does a round with $\gamma = 4$ produce?
4. Why stop at the first rejection?
5. With $\alpha = 0.5$ and $c = 0.1$, is $\gamma = 4$ better than $\gamma = 2$?
6. Take an MLA model with 60 layers, 576 numbers per token per layer, in BF16. How many bytes per token, and how many 128k-token sequences (131,072 tokens each) fit in 40 GB of cache?
7. On Llama 3 8B (128 KiB per token) with block size 16, a sequence has 3,000 tokens. How many blocks does it use, how many slots are wasted, and how many MiB is that in total?
8. Fifty requests each start with the same 2,000-token prompt on Llama 3 8B. How much cache do the prompts take without sharing and with sharing of full 16-token blocks?
9. $p = [0.6, 0.3, 0.1]$ and $q = [0.3, 0.4, 0.3]$. What is the acceptance rate, and what is $E$ for $\gamma = 3$ if it is constant?
10. For Llama 3 8B on an H100, at what batch does verifying 5 tokens per sequence stop being free?

<details class="answers">
<summary>Show answers</summary>

1. The 512-wide latent and the 64-wide positional key.
2. Three blocks, 15 slots unused.
3. 1, and 5 tokens.
4. Later draft tokens were proposed on the assumption that the rejected one was correct.
5. No. $S(2) = 1.75/1.2 = 1.46$ and $S(4) = 1.94/1.4 = 1.38$.
6. $576 \cdot 60 \cdot 2 = 69{,}120$ bytes per token. One sequence is $69120 \cdot 131072 = 9.06$ GB, so $40 / 9.06 = 4.4$, which is 4 sequences.
7. $\lceil 3000/16 \rceil = 188$ blocks, $188 \cdot 16 = 3008$, so 8 slots wasted. Memory is $188 \cdot 2 = 376$ MiB.
8. Without sharing: $50 \cdot 2000 \cdot 131072 = 13.1$ GB. With sharing, the 125 full blocks exist once: 0.26 GB.
9. $\alpha = \min(0.6,0.3) + \min(0.3,0.4) + \min(0.1,0.3) = 0.3 + 0.3 + 0.1 = 0.7$. $E = (1 - 0.7^4)/(1 - 0.7) = 2.53$.
10. A step is compute-bound above $F/W \cdot b_w / 2 = 295$ tokens, so $5B = 295$ gives $B \approx 59$.

</details>

## Going deeper

- **DeepSeek-V2 paper (DeepSeek-AI).** Defines MLA, the decoupled positional key and the cache comparison with MHA and GQA. Extends the two MLA sections.
- **Shazeer, Fast Transformer Decoding (MQA), and Ainslie et al., GQA.** The first shares one KV head across all query heads. The second shows how MHA checkpoints convert to fewer KV heads. Extends "How we got here".
- **Kwon et al., PagedAttention (vLLM paper).** The origin of block tables, copy-on-write and the swap or recompute choice, and the 20 to 38 percent measurement. Extends "PagedAttention" and "Sharing, eviction and running out of blocks".
- **vLLM blog, vLLM: Easy, Fast, and Cheap LLM Serving with PagedAttention.** A short readable account of the same system with diagrams. Extends "Block tables in numbers".
- **Zheng et al., SGLang (RadixAttention).** Prefix sharing as a tree with recency-based eviction. Extends "Sharing, eviction and running out of blocks".
- **Leviathan et al., Fast Inference from Transformers via Speculative Decoding.** Gives the accept-or-resample rule and the speed-up analysis. Extends "Why speculative decoding changes nothing but speed" and "Choosing the draft length".
- **Chen et al., Accelerating LLM Decoding with Speculative Sampling.** An independent derivation of the same method. Extends "When speculation pays".
- **Li et al., EAGLE, and Cai et al., Medusa.** Two ways to draft without a separate model, using the target's own features. Extends "In real systems".
