# KV Cache and Decoding

## How big is the KV cache

Every layer stores one key and one value vector per KV head per token:

$$\text{bytes per token} = 2 \cdot L \cdot H_{kv} \cdot d_{\text{head}} \cdot b$$

$$\text{total bytes} = B \cdot S \cdot \text{bytes per token}$$

with $b$ bytes per element, $B$ sequences and $S$ tokens each. The leading 2 is one key plus one value.

| Model       | $L$ | $H_{kv}$ | $d_{\text{head}}$ | FP16 per token | At 128k tokens |
| ----------- | --- | -------- | ----------------- | -------------- | -------------- |
| Llama 3 8B  | 32  | 8        | 128               | 128 KiB        | 16 GiB         |
| Llama 3 70B | 80  | 8        | 128               | 320 KiB        | 40 GiB         |

One long 70B conversation costs 40 GiB, half an H100, before counting any weights. `n_heads` in a model card is the **query** head count. The cache uses `num_key_value_heads`, and confusing the two overestimates by 4× or 8×.

::figure kv-by-model | KV cache for one 128k-token sequence in FP16. Llama 3 8B needs 16 GiB and Llama 3 70B needs 40 GiB (red bars). Counting every query head instead of the KV heads would give 64 GiB and 320 GiB, an overestimate of 4× and 8×. Mistral 7B has the same shape as Llama 3 8B, and a single shared KV head would shrink the 8B and 70B caches to 2 GiB and 5 GiB.

The cache grows with context and with batch, and it is the part of serving memory that you control per request. Weights are a fixed bill. The cache is a variable one, so most capacity planning is about it.

_Practice:_ [KV Cache Memory Footprint](problem:inf-kv-memory-footprint)

## How many tokens fit on a GPU

Work it backwards from the memory you have. Take Llama 3 8B in BF16 on one H100 with 80 GB, and let the engine use 90 percent of memory (72 GB). The weights take 8.03 billion parameters times 2 bytes, which is 16.06 GB. What is left is $72 - 16.06 = 55.94$ GB. At 128 KiB (131,072 bytes) per token that holds about 426,800 tokens, or about 52 sequences of 8,192 tokens. Storing the cache in FP8 halves the bytes per token and doubles the count to about 853,600.

Now Llama 3 70B on eight H100s, with the weights split across the GPUs. The weights are 70.55 billion parameters, which is 141.1 GB in BF16. Ninety percent of 640 GB is 576 GB, which leaves 434.9 GB. At 320 KiB per token that is about 1.33 million tokens, or 162 sequences of 8,192. With tensor parallelism over 8 GPUs and 8 KV heads, each GPU holds exactly one KV head. If you split across more GPUs than there are KV heads, some KV heads must be copied on several GPUs, and the cache per GPU stops shrinking.

These counts are upper bounds. The engine also needs room for activations and kernel workspace, which is why the memory fraction is below 1. The point of the recipe is to see which number to check first: if a model "runs out of memory at batch 20", compare your cache arithmetic with the tokens the engine says it can hold.

## RoPE at a single decode step

Attention on its own ignores order. **Rotary Position Embeddings** encode position $m$ by rotating each pair of dimensions $(2i, 2i+1)$ of $q$ and $k$ by the angle $m\theta_i$, with $\theta_i = 10000^{-2i/d}$:

$$\begin{pmatrix} x'_{2i} \\ x'_{2i+1} \end{pmatrix} = \begin{pmatrix} \cos m\theta_i & -\sin m\theta_i \\ \sin m\theta_i & \cos m\theta_i \end{pmatrix} \begin{pmatrix} x_{2i} \\ x_{2i+1} \end{pmatrix}$$

Why rotation: write $R_m$ for the whole block-diagonal matrix. Rotations satisfy $R_m^\top R_n = R_{n-m}$, so

$$(R_m q)^\top (R_n k) = q^\top R_m^\top R_n\, k = q^\top R_{n-m}\, k$$

The score depends only on the **distance** $n-m$, although each side was rotated using only its own absolute position. That is what makes it fit a cache: a key is rotated once, when written, and never touched again.

You can see it with one pair and one angle:

```python
import numpy as np

def rot(x, pos, theta):
    c, s = np.cos(pos * theta), np.sin(pos * theta)
    return np.array([c * x[0] - s * x[1], s * x[0] + c * x[1]])

q, k, theta = np.array([1.0, 2.0]), np.array([0.5, -1.0]), 0.3
print(round(rot(q, 5, theta) @ rot(k, 9, theta), 6))
print(round(rot(q, 105, theta) @ rot(k, 109, theta), 6))
```

Both lines print `1.320542`. The positions are 5 and 9 in one case and 105 and 109 in the other, but the distance is 4 in both, so the score is the same.

The early pairs rotate quickly and separate neighbouring tokens. The late pairs rotate very slowly and carry coarse position. For a head width of 128 there are 64 pairs. The first pair turns 1 radian per token. The last turns $10000^{-126/128} = 0.000115$ radians per token, so one full turn takes about 54,000 tokens. Llama 3 raised the base from 10,000 to 500,000 to support long contexts, which stretches that slowest turn to about 2.56 million tokens. A rotation also preserves length, so RoPE changes directions and never magnitudes.

The decode-time bug to watch for is the offset. The new token at step $t$ after a prompt of $P$ tokens has position $P + t$, not 0 and not $t$. Nothing crashes if you get it wrong. The text just degrades.

Libraries disagree on which dimensions form a pair. This chapter and its exercise pair neighbours $(0,1), (2,3)$. Hugging Face Llama pairs dimension $i$ with $i + d/2$. Each is self-consistent, but weights converted between them must be permuted.

_Practice:_ [RoPE at a Single Decode Step](problem:inf-kv-rope-decoding)

## Prefill then incremental decode

Under a causal mask the keys and values of position $i$ depend only on tokens $0 \dots i$. Appending a token cannot change them, so caching is exact: the same numbers you would have recomputed.

::figure kv-growth | Each decode step adds one column and reads all of them.

```python
# prefill: all prompt positions at once
K_cache, V_cache = X_prompt @ W_K, X_prompt @ W_V

# decode: one position
q = x_new @ W_Q
K_cache = np.vstack([K_cache, x_new @ W_K])
V_cache = np.vstack([V_cache, x_new @ W_V])
weights = softmax(K_cache @ q / np.sqrt(d_k))
out = weights @ V_cache
```

No mask appears in the decode step, because the cache holds only the present and the past. Step $t$ now costs $O(t)$ attention work instead of $O(t^2)$, and the projections cost $O(1)$.

`np.vstack` copies the whole cache every step, which is fine for an exercise and wrong for an engine. Engines preallocate blocks and write into the next slot.

### How much work the cache saves

Take a 1,000-token prompt and 1,000 generated tokens. With a cache the model processes 1,000 positions in prefill and then 999 single-token steps: 1,999 token passes. Without one, each step must reprocess the whole sequence so far, so the passes are $1000 + \sum_{t=1}^{999}(1000 + t) = 1{,}499{,}500$. That is 750 times more projection and feed-forward work. Attention still has to look at every earlier key either way, so the saving there is smaller, but the matrix multiplications with the weights dominate.

### Exactness

"Exact" can be checked. This script computes the last position's output both ways, from scratch and from a cache of the first 11 rows:

```python
import numpy as np

rng = np.random.default_rng(0)
d, T = 8, 12
X = rng.standard_normal((T, d))
W_Q, W_K, W_V = (rng.standard_normal((d, d)) for _ in range(3))

def softmax(s):
    e = np.exp(s - s.max())
    return e / e.sum()

Q, K, V = X @ W_Q, X @ W_K, X @ W_V
full = softmax(K @ Q[-1] / np.sqrt(d)) @ V           # recompute everything

K_all = np.vstack([K[:-1], X[-1] @ W_K])             # cache plus one new row
V_all = np.vstack([V[:-1], X[-1] @ W_V])
cached = softmax(K_all @ (X[-1] @ W_Q) / np.sqrt(d)) @ V_all
print(np.abs(full - cached).max())
```

It prints about `4e-16`, which is floating point rounding. A real model has many layers, and the same holds in each, because layer $\ell$'s input at old positions never depends on later tokens.

### Only the last position needs logits

Prefill runs every prompt position through every layer, but the output layer only needs the last one, because only the last position predicts the next token. For Llama 3 8B the output matrix is $128256 \times 4096$, which costs 1.05 GFLOP per position. For a 2,000-token prompt, computing logits everywhere would add 2.1 TFLOP for nothing. Engines project only the last hidden state, unless you ask for log-probabilities of the prompt.

_Practice:_ [Autoregressive Decoding with a KV Cache](problem:inf-kv-autoregressive-cache)

## Memory layout: blocks instead of one slab

The simple way to store a sequence's cache is one contiguous array sized for the longest allowed output. For Llama 3 8B with a 4,096-token limit that is 512 MiB per sequence. A sequence that is 300 tokens long uses 7 percent of it, and the other 474 MiB sit reserved and idle. Because lengths are unknown in advance and the array must be contiguous, you cannot return the unused part.

Paged storage fixes this the way an operating system does. The cache is cut into fixed blocks of, say, 16 tokens (2 MiB for the 8B shape). Each sequence keeps a **block table**: a list that maps its logical blocks (tokens 0 to 15, 16 to 31, and so on) to physical blocks anywhere in memory. A new block is taken from a free list only when the previous one is full. At most 15 tokens per sequence are wasted, 1.3 percent for the 300-token example. The attention kernel reads through the block table instead of assuming one array. The PagedAttention paper (the vLLM paper) measured that in earlier systems only about 20 to 38 percent of cache memory held real token states, the rest being reservation and fragmentation. Fitting more sequences in the same memory raised throughput.

::figure block-table | Two sequences with block tables over one pool of physical blocks. Logical blocks map to scattered physical blocks, and both tables point at physical block 5, so that block is stored once and shared.

Blocks also make sharing possible, because two sequences can point at the same physical block. That is what the next section uses.

## Prefix caching

A thousand requests that begin with the same 2,000-token system prompt produce identical keys and values for those tokens. Prefix caching computes them once.

The cache is split into fixed-size blocks and each block is identified by a **chained** hash, one that covers everything before it:

$$h_k = H(h_{k-1}, \text{tokens in block } k)$$

::figure prefix-cache | The first three blocks are shared. Everything after the first mismatch must be computed.

The chain is required for correctness. A token's key depends on all earlier tokens after layer 0, so the same 16 tokens after a different beginning have different KV tensors. Lookup therefore walks from the start and stops at the first miss.

Only full blocks are cached, so up to `block_size - 1` tokens are recomputed. To benefit, put stable content first: instructions and documents before the user's question, and no timestamp at the top of the system prompt. Where several users share a server, the cache can be salted per user, because a fast first token would otherwise reveal that someone else already sent the same prefix. vLLM's API has an optional `cache_salt` field for this, described as protection against an attacker guessing prompts in multi-user environments.

Here is the hashing idea in a few lines, using blocks of 16:

```python
import hashlib

def block_hashes(tokens, block=16):
    hashes, parent = [], b""
    for i in range(0, len(tokens) - len(tokens) % block, block):   # full blocks only
        parent = hashlib.sha256(parent + str(tokens[i:i + block]).encode()).digest()
        hashes.append(parent)
    return hashes

def shared_blocks(a, b):
    n = 0
    for x, y in zip(block_hashes(a), block_hashes(b)):
        if x != y:
            break
        n += 1
    return n

a = list(range(1000))
b = a[:40] + [7] * 960            # differs at token 40, which sits in block 2
c = [99] + a[1:]                   # differs at token 0
print(shared_blocks(a, b), shared_blocks(a, c), len(block_hashes(a)) * 16)
print(block_hashes(a)[1] == block_hashes([5] * 16 + a[16:])[1])
```

This prints `2 0 992` and then `False`. Requests `a` and `b` share two blocks (32 tokens), since token 40 changes block 2 and everything after. Request `c` differs at token 0 and shares nothing, although 999 of its tokens match. The last line shows the chain at work: block 1 has the same 16 tokens in both lists but a different history, so it does not match. The 992 is the most a 1,000-token prompt can reuse, since 62 full blocks cover 992 tokens.

When memory runs out, the engine evicts cached blocks that no running request is using, usually least recently used first. Blocks in use by a request cannot be evicted.

_Practice:_ [Prefix Cache Lookup and Reuse](problem:inf-kv-prefix-cache)

## A worked example: why prefix caching pays

A service gets 1,000 requests, each with the same 2,000-token system prompt and about 100 tokens of its own. Without prefix caching the engine runs prefill on 2,100 tokens per request, which is 2.1 million tokens in total. With it, the shared 2,000 tokens are prefilled once and each request prefills only its own 100 tokens. With a block size of 16, the prompt is exactly 125 full blocks, so the first request does 2,100 tokens and each of the other 999 does 100. The total is $2100 + 999 \times 100 = 102{,}000$ tokens, which is **20.6 times** less than 2.1 million.

Block size matters because only full blocks are reused. With 64-token blocks the shared part covers 31 blocks (1,984 tokens), so each later request recomputes the other 16 shared tokens too: $2100 + 999 \times 116 = 117{,}984$ tokens, or **17.8 times** less. The time to first token drops by a similar factor.

The memory side is small. The shared 2,000 tokens in Llama 3 8B take 250 MiB once. Without sharing, 100 live requests would each hold their own copy, 24.4 GiB in total.

## How fast can decode go

Each decode step reads all the weights once and every sequence's cache once, so a ceiling follows from memory bandwidth. For Llama 3 8B on an H100 (16.06 GB of weights, 3.35 TB/s), the weights alone take 4.79 ms, which caps a single sequence at about 208 tokens per second. With an 8,192-token context its 1 GiB of cache adds 0.32 ms, and the ceiling drops to 196. These are floors on time and ceilings on speed, since real kernels reach only part of peak bandwidth.

Batching shares the weight read. At 8,192 tokens each:

| Batch | Step time | Tokens per second, total | Tokens per second, per user |
| ----- | --------- | ------------------------ | --------------------------- |
| 1     | 5.11 ms   | 196                      | 196                         |
| 16    | 9.92 ms   | 1,612                    | 101                         |
| 32    | 15.05 ms  | 2,126                    | 66                          |

Going from batch 16 to 32 raises total output by 32 percent and cuts each user's speed by a third, because the cache reads, which do not amortise, now exceed the weight reads. This is the basic trade between throughput and latency in serving, and the cache is why it bends.

::figure batch-throughput | Llama 3 8B at 8,192 tokens of context on an H100. Total tokens per second climbs from 196 to 2,126 and flattens toward a ceiling of 3,120, while each user falls from 196 to 66.

## Limits and failure modes

- **Cache full.** When the free list runs out, the engine must stop admitting requests or pause some. Common choices are to wait in a queue, to throw away a paused sequence's cache and recompute it later (cheap for short sequences, since prefill is fast), or to copy it to host memory. Either way tail latency jumps at the moment memory fills.
- **Long context.** Cache grows linearly with length, but so does the bytes read per token, so both capacity and speed degrade. A 128k-token sequence on the 8B shape holds 16 GiB, slightly more than the whole set of weights.
- **Quantised cache.** Storing keys and values in 8 bits halves the memory and the bytes read. The cost is a small, model-dependent quality loss, which you should measure on your own tasks.
- **Window limits.** Some models only attend to the last $W$ tokens (Mistral 7B uses 4,096), so the cache can be capped at $W$ per layer instead of growing.
- **Shared-prefix pressure.** A prefix cache can hold many sequences' worth of old blocks. Those are evicted first when memory is tight, so a hit rate that looks good at low load can fall at high load.

## In real systems

vLLM calls this automatic prefix caching, and SGLang stores prefixes in a radix tree (RadixAttention), which also shares branches of a conversation. Hosted APIs expose the same idea as prompt caching. Anthropic's documentation, for example, bills cached input at a fraction of the normal price and says to place cached content at the start of the prompt. All of these designs need the stable part of the prompt to come first.

In vLLM the main settings are `--gpu-memory-utilization` (the fraction used in the arithmetic above), `--max-model-len` (the longest sequence admitted), `--block-size` (tokens per block), `--kv-cache-dtype` (for example `fp8`) and `--enable-prefix-caching` with its opposite `--disable-prefix-caching`, so check which default your version has. The engine measures free memory after loading the weights and reports how many cache tokens it can hold, so compare that figure with your own arithmetic. In Hugging Face Transformers, `generate` keeps a cache object. `DynamicCache` is the default and grows as needed, and `StaticCache` (`cache_implementation="static"`) is allocated at a fixed size. Older releases and many tutorials call the argument that carries the cache `past_key_values`, while the current development documentation passes it as `cache`, so check your version. llama.cpp sizes the cache from the context you set with `-c` (`--ctx-size`) at start-up, and `--cache-type-k` and `--cache-type-v` choose the type of the stored keys and values (f16 by default).

To check your own deployment, log the cache fill level over time, the prefix cache hit rate, and time to first token for requests that share a prefix against ones that do not. Healthy: a stable hit rate near your traffic's real share of repeated prefix, with first-token time for hits far below misses. Unhealthy: fill pinned near 100 percent with rising queue time, or a hit rate near zero when you expect sharing (look for a changing first line).

## Common mistakes

- **Using the query head count to size the cache.** The cache uses `num_key_value_heads`. Fix: use 8 for Llama 3, not 32 or 64.
- **Resetting the position to 0** for each decode step, or forgetting the prompt length. The text degrades without any error. Fix: position is prompt length plus tokens generated so far.
- **Caching queries.** Only keys and values are reused, because later tokens never need an earlier token's query. Fix: store $K$ and $V$ only.
- **Reusing a prefix cache across different models, LoRA adapters or tokenizers.** The keys and values differ. Fix: include the model and adapter identity in the cache key.
- **A changing first line.** A timestamp, request ID or user name at the top of the prompt breaks every block after it. Fix: move variable text after the stable part.
- **Hashing each block alone.** Two prompts with the same 16 tokens after different beginnings would then share a block that is wrong. Fix: chain the hash through the parent block.
- **Mixing up GB and GiB** in capacity planning. A million tokens at 128 KiB each is 131 GB but only 122 GiB. Fix: pick one unit and convert once.
- **Forgetting that cache memory is per sequence.** Doubling the batch doubles it, while weights stay fixed. Fix: size by (sum of lengths) times bytes per token, not by batch size alone.

## Check yourself

1. A 32-layer model with 8 KV heads of width 128 at FP16: bytes per token?
2. Why can keys be stored after RoPE has been applied?
3. A system prompt starts with the current time to the second. What happens to the prefix cache hit rate?
4. With a 1,000-token prompt and block size 16, how many prompt tokens can be reused at most, if at least one token must still be computed to get logits?
5. A model has 60 layers, 8 KV heads and head width 128. How many GiB of FP16 cache do 20 sequences of 4,096 tokens need?
6. A server has 24 GiB left for cache after loading weights, and the cache costs 192 KiB per token. How many 4,096-token sequences fit? How many with an 8-bit cache?
7. With a slab of 2,048 tokens per sequence, a 150-token sequence uses what fraction of its reservation? With 16-token blocks, how many tokens are reserved for it?
8. A 500-token prompt is followed by 300 generated tokens. With a cache, how many token passes are there? Without a cache, how many?
9. In the RoPE script, `q = [1, 2]`, `k = [0.5, -1]` and $\theta = 0.3$. Without running anything, what does `rot(q, 10, theta) @ rot(k, 13, theta)` print, given that the first script printed 1.320542 for positions 5 and 9?
10. In the throughput table, why does per-user speed fall from 101 to 66 tokens per second when the batch doubles from 16 to 32?

<details class="answers">
<summary>Show answers</summary>

1. $2 \times 32 \times 8 \times 128 \times 2 = 131{,}072$ bytes, or 128 KiB.
2. A key's rotation depends only on its own position, which never changes, and the score depends only on relative distance.
3. It falls to almost zero, because the first block differs on every request.
4. $\lfloor 999/16 \rfloor \times 16 = 992$.
5. Per token: $2 \times 60 \times 8 \times 128 \times 2 = 245{,}760$ bytes (240 KiB). Tokens: $20 \times 4096 = 81{,}920$. Total $245{,}760 \times 81{,}920 = 2.013 \times 10^{10}$ bytes, which is 18.75 GiB.
6. 24 GiB is $24 \times 1024^2 = 25{,}165{,}824$ KiB. Divided by 192 KiB that is 131,072 tokens, so 32 sequences of 4,096. With an 8-bit cache each token costs 96 KiB, so 262,144 tokens and 64 sequences.
7. $150/2048 = 7.3$ percent. With blocks, $\lceil 150/16 \rceil = 10$ blocks, so 160 tokens.
8. With a cache: $500 + 299 = 799$. Without: $500 + \sum_{t=1}^{299}(500 + t) = 500 + 149{,}500 + 44{,}850 = 194{,}850$.
9. The distance is 3, so the score is $q^\top R_{3\theta}\, k$ with angle $0.9$ radians, whatever the two positions are. Here $\cos 0.9 = 0.6216$ and $\sin 0.9 = 0.7833$. Rotating $k$ gives $[0.5 \cdot 0.6216 + 0.7833,\ 0.5 \cdot 0.7833 - 0.6216] = [1.0941, -0.2299]$. The dot product with $q$ is $1.0941 - 0.4598 = 0.634$. The 1.320542 from before does not apply, because that distance was 4.
10. The step takes 15.05 ms instead of 9.92 ms, so each user gets 1 token per 15.05 ms, which is 66 per second. The batch doubled but the step grew by 52 percent, because each added sequence adds its own cache reads, which are not shared.

</details>

## Going deeper

- **Su et al., RoFormer (2021).** The derivation of rotary embeddings and the relative-position property. Extends the RoPE section.
- **Kwon et al., Efficient Memory Management for Large Language Model Serving with PagedAttention (2023).** The measurements of cache waste and the block table design. Extends the memory layout section.
- **Zheng et al., SGLang (2023).** RadixAttention, the radix tree that shares prefixes across branching conversations. Extends the prefix caching section.
- **Pope et al., Efficiently Scaling Transformer Inference (2022).** Analyses cache memory and bandwidth for large models split across chips. Extends the capacity and decode speed sections.
- **vLLM documentation, Automatic Prefix Caching.** How block hashing and eviction work in a real engine. Extends the prefix caching section.
- **Hugging Face documentation, Cache strategies.** The cache classes in Transformers and when to use each. Extends the real systems section.
- **vLLM documentation, `vllm serve` options.** The exact flags named in the real systems section.
- **llama.cpp, command-line options.** `--ctx-size` and the KV cache type options. Extends the real systems section.
- **Anthropic documentation, Prompt caching.** How a hosted API prices and orders cached prefixes. Extends the real systems section.
- **Dubey et al., The Llama 3 Herd of Models (2024).** The model shapes used in this chapter, including 8 KV heads and the RoPE base of 500,000. Extends the sizing and RoPE sections.
- **Leviathan et al., Fast Inference from Transformers via Speculative Decoding (2022).** A way to use spare compute in memory-bound decoding. Extends the decode speed section.
