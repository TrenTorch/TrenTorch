# Attention Mechanisms

## Scaled Dot-Product Attention

Each position produces three vectors. The **query** says what it is looking for, the **key** says what it offers, the **value** is what it passes on if chosen. All three come from the token's hidden state $x$ through learned matrices: $q = xW_Q$, $k = xW_K$, $v = xW_V$.

$$\text{Attention}(Q, K, V) = \text{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}} + M\right)V$$

Read it as a soft dictionary lookup. Row $i$ of $QK^\top$ scores query $i$ against every key. Softmax turns the scores into weights that sum to 1. The output is that weighted average of values.

For $T$ tokens and one head, $Q$ and $K$ are $T \times d_k$, $V$ is $T \times d_v$, and the score matrix $QK^\top$ is $T \times T$. Many attention bugs are shapes that fit but mean the wrong thing.

::figure causal-attention | Masking happens on scores, before softmax, so every row still sums to 1.

The mask $M$ is 0 where reading is allowed and $-\infty$ where it is not. Masking after softmax is a different and wrong operation: the remaining weights no longer sum to 1, and future positions have already influenced the denominator.

The cost for a sequence of length $T$ is $O(T^2 d_k)$ time and, if the score matrix is materialised, $O(T^2)$ memory. The memory is what hurts first, and the FlashAttention section below removes it.

_Practice:_ [Scaled Dot-Product Attention](problem:inf-attn-scaled-dot-product)

## Why divide by the square root of d_k

Suppose the entries of $q$ and $k$ are independent with mean 0 and variance 1. The dot product $q \cdot k = \sum_{i=1}^{d_k} q_i k_i$ is a sum of $d_k$ terms, each with mean 0 and variance 1. Variances of independent terms add, so the variance is $d_k$ and the standard deviation $\sqrt{d_k}$.

At $d_k = 64$ scores routinely differ by 8 or more. With scores $[8, 0, 0, 0]$, softmax puts 0.999 on the first key. Divided by 8 they become $[1, 0, 0, 0]$ and the weight is 0.475. The saturated version passes almost no gradient during training, and at inference it turns attention into a hard pick.

You can check the claim in a few lines:

```python
import numpy as np

rng = np.random.default_rng(0)
d_k = 64
q = rng.standard_normal((200_000, d_k))
k = rng.standard_normal((200_000, d_k))
scores = (q * k).sum(axis=1)
print(round(scores.std(), 2), round((scores / np.sqrt(d_k)).std(), 2))
```

This prints `7.99 1.0`. The raw scores have a standard deviation near $\sqrt{64} = 8$, and after dividing by 8 it is 1. At $d_k = 256$ it would be about 16, so the problem grows with head size and the fix tracks it.

::figure scaled-scores | The same masked scores before and after dividing by the square root of the key size, which is 8 here. Without it the row for "sat" puts 0.993 of its weight on "cat". With it the weight is spread out: 0.585 on "cat", 0.313 on "sat" and 0.102 on "The".

## Softmax in practice

The textbook softmax $e^{s_i} / \sum_j e^{s_j}$ breaks on large scores. In float32, $e^{1000}$ overflows to infinity, and infinity divided by infinity is `NaN`. Softmax does not change when you subtract the same number from every score, so real code subtracts the row maximum $m$:

$$\text{softmax}(s)_i = \frac{e^{s_i - m}}{\sum_j e^{s_j - m}}, \qquad m = \max_j s_j$$

Nothing overflows now, and the sum is at least 1. For scores $[1000, 1001]$ the naive formula returns `[nan, nan]` and the shifted one returns `[0.2689, 0.7311]`. Float32 overflows once a score passes about 89.

Masking has two traps. A fully masked row (a padding position, say) has $m = -\infty$, and $-\infty - (-\infty)$ is `NaN`, so kernels skip such rows. And a mask written as $-10^9$ fails in float16, whose largest finite value is 65504: `np.float16(-1e9)` is `-inf`. Build masks in float32 or use the dtype minimum, and test one fully masked row.

::figure softmax-shift | The scores 1000 and 1001 are far past the float32 limit of about 88.7 for an exponential, so the result is NaN. Subtracting the maximum leaves minus 1 and 0, and the weights come out as 0.269 and 0.731.

## Multi-Head Attention

One softmax produces one weighting per position. **Multi-head attention** runs $H$ smaller attentions in parallel, each with $d_k = d_{\text{model}}/H$, then concatenates the results and mixes them with $W_O$. One head can track the previous token while another finds the matching bracket. The total FLOPs match a single head of full width.

The implementation is one matmul per projection followed by a reshape:

```python
# (T, d_model) -> (H, T, d_head)
Q = (X @ W_Q).reshape(T, H, d_head).transpose(1, 0, 2)
```

The reshape must split the last axis first and transpose second. `reshape(H, T, d_head)` directly has the right shape and silently scrambles the data.

Heads cost nothing extra in parameters. For Llama 3 8B, $d_{\text{model}} = 4096$ and $H = 32$, so $d_{\text{head}} = 128$. The query projection is $4096 \times 4096$ either way. Splitting only changes how softmax is applied.

_Practice:_ [Multi-Head Attention](problem:inf-attn-multi-head)

## What MHA costs at decode time

Training computes keys and values once per batch. Decoding stores them and re-reads the whole store for every new token. The store has $2 \times L \times H_{kv} \times d_{\text{head}}$ numbers per cached token, so it is proportional to the number of KV heads.

With 64 heads of width 128 across 80 layers at FP16, plain MHA needs 2.5 MiB per token. A single 8,192-token conversation would hold 20 GiB. Queries are never cached, which suggests the fix: keep many query heads and store fewer keys and values. For the Llama 3 8B shape (32 layers, width 128) at FP16, the number of KV heads sets the cost:

| KV heads | Variant | Bytes per token | One 8,192-token sequence |
| -------- | ------- | --------------- | ------------------------ |
| 32       | MHA     | 512 KiB         | 4 GiB                    |
| 8        | GQA     | 128 KiB         | 1 GiB                    |
| 1        | MQA     | 16 KiB          | 0.125 GiB                |

::figure kv-bytes-per-head | KV cache bytes per token for the Llama 3 8B shape: 512 KiB with 32 KV heads, 128 KiB with 8 and 16 KiB with 1. Llama 3 uses 8.

## Multi-Query and Grouped-Query Attention

::figure head-variants | Eight query heads in each case. Lines show which stored KV head each query head reads.

| Variant | Query heads | KV heads | Cache size versus MHA |
| ------- | ----------- | -------- | --------------------- |
| MHA     | $H_q$       | $H_q$    | 1                     |
| GQA     | $H_q$       | $H_{kv}$ | $H_{kv}/H_q$          |
| MQA     | $H_q$       | 1        | $1/H_q$               |

MQA and GQA change the shape of $W_K$ and $W_V$ too: they project to $H_{kv} \times d_{\text{head}}$, so the saving is in parameters and FLOPs as well as memory. It is a model architecture decided before training, not a serving switch.

For Llama 3 8B, $W_K$ and $W_V$ together would hold $2 \times 4096 \times 4096 = 33.6$ million numbers per layer with 32 KV heads, and $2 \times 4096 \times 1024 = 8.4$ million with 8. That saves about 0.8 billion parameters over 32 layers, against 8.03 billion in the real model.

MQA saves the most and costs some quality and training stability. GQA with a few KV heads (the usual choice in Llama 3 8B and 70B: 8 KV heads) stays close to MHA quality. The GQA paper also converts an existing MHA checkpoint by averaging the key and value heads in each group, then training a little more (5 percent of the original training compute in the paper).

_Practice:_ [Multi-Query Attention](problem:inf-attn-multi-query)

## Broadcasting KV heads in GQA

Query heads are assigned to KV heads in contiguous blocks. With 8 query heads and 2 KV heads, queries 0 to 3 read KV head 0 and queries 4 to 7 read head 1. The KV tensor must therefore be expanded **consecutively**:

```python
np.repeat(K, group_size, axis=0)        # k0 k0 k0 k0 k1 k1 k1 k1   correct
np.tile(K, (group_size, 1, 1))          # k0 k1 k0 k1 k0 k1 k0 k1   wrong
```

Both produce the same shape, so no shape check catches the mistake. The repeat is logical: real kernels index the same memory several times rather than copying it, because copying would give back the bandwidth that GQA saved.

In index form, query head $h$ reads KV head $\lfloor h / g \rfloor$, where $g = H_q / H_{kv}$. `tile` computes $h \bmod H_{kv}$ instead. The two agree only when $H_{kv} = 1$ or $H_{kv} = H_q$, so the bug hides in MQA and MHA tests.

_Practice:_ [Grouped-Query Attention](problem:inf-attn-grouped-query)

## Worked examples

### One query, three keys

Take one query with scores against three keys of $[2, 1, 0]$, and $d_k = 4$. Scaling divides by $\sqrt{4} = 2$, giving $[1.0, 0.5, 0]$. Softmax gives weights $[0.506, 0.307, 0.186]$. With value rows $[1,0]$, $[0,1]$ and $[1,1]$ the output is

$$0.506\,[1,0] + 0.307\,[0,1] + 0.186\,[1,1] = [0.693,\ 0.494].$$

The weights are rounded to three places, and the output uses the unrounded ones.

Every output is a blend of the value rows, so it always lies inside the region they span. That is a useful sanity check when you debug.

### A causal mask on three tokens

Take already scaled scores for three tokens, and values with $d_v = 2$:

$$S = \begin{pmatrix} 1.0 & 2.0 & 3.0 \\ 0.5 & 1.5 & 2.5 \\ 2.0 & 0.0 & 1.0 \end{pmatrix}, \qquad V = \begin{pmatrix} 1 & 0 \\ 0 & 2 \\ 3 & 1 \end{pmatrix}$$

The mask removes everything above the diagonal. Row 0 keeps one score, so its weights are $[1, 0, 0]$. Row 1 keeps $[0.5, 1.5]$ and gets $[0.269, 0.731]$, since $e^{0.5}/(e^{0.5} + e^{1.5}) = 1/(1 + e) = 0.269$. Row 2 keeps $[2, 0, 1]$ and gets $[0.665, 0.090, 0.245]$. The outputs are

$$\begin{pmatrix} 1 & 0 \\ 0.269 & 1.462 \\ 1.399 & 0.425 \end{pmatrix}$$

Now mask **after** softmax instead. The full softmax of row 0 is $[0.090, 0.245, 0.665]$, and zeroing the future entries leaves $[0.090, 0, 0]$, which sums to 0.09. Row 1 sums to 0.335. Only row 2 is intact.

::figure mask-order | The 3 by 3 example drawn twice. Masking before softmax keeps every row sum at 1. Masking after softmax leaves sums of 0.090, 0.335 and 1.000, so attention weight has been thrown away.

### One decode step with grouped-query attention

Four query heads share two KV heads, so $g = 2$. The head width is 2, so the scale is $1/\sqrt{2}$. The cache holds three tokens. KV head 0 has keys and values $[1,0], [0,1], [1,1]$. KV head 1 has keys $[0,1], [1,0], [2,0]$ and values $[2,0], [0,2], [1,1]$. The new token's query heads are $[1,0]$, $[0,1]$, $[1,1]$ and $[1,-1]$.

Head 1 (query $[0,1]$) belongs to group $\lfloor 1/2 \rfloor = 0$, so it reads KV head 0. Its scores are $[0, 1, 1]/\sqrt{2} = [0, 0.707, 0.707]$, the softmax is $[0.198, 0.401, 0.401]$, and the output is $0.198[1,0] + 0.401[0,1] + 0.401[1,1] = [0.599, 0.802]$.

With the `tile` order, head 1 would read KV head $1 \bmod 2 = 1$ and output $[1.255, 0.745]$. The shape is right and the values look plausible, so nothing crashes. Heads 0 and 3 give the same answer in both orders, so a test that checks only those passes. Heads 1 and 2 differ. A GQA test must compare every head.

## Why decode attention is memory bound

Prefill does a lot of arithmetic per byte it reads. Decode attention is the opposite: the new token has one query per head and must read every cached key and value of its sequence.

Count the work per cached element. Each key element is used in one multiply-add (2 FLOPs) for every query head in its group, and the same holds for each value element. An element is 2 bytes in BF16, so the arithmetic per byte is $2g/2 = g$ FLOP per byte. For MHA, $g = 1$. For Llama 3 8B, $g = 32/8 = 4$, and for Llama 3 70B, $g = 64/8 = 8$. An H100 does about 989 TFLOP/s of dense BF16 math and moves about 3.35 TB/s, so it needs about $989/3.35 \approx 295$ FLOPs per byte to keep the math units busy. Decode attention offers 4 to 8. The speed is set by memory bandwidth, however well the kernel is written. So GQA helps speed as well as capacity: fewer KV heads means fewer bytes to read.

Batching adds a second point. The weights are read once per step and shared by every sequence. The KV cache is not shared, so doubling the batch doubles the cache bytes read.

For Llama 3 8B on one H100 at the full 3.35 TB/s (a best case), with 16.06 GB of BF16 weights:

| Batch | Context | KV bytes per step | KV time  | Weights time | Total    | KV share |
| ----- | ------- | ----------------- | -------- | ------------ | -------- | -------- |
| 1     | 8,192   | 1 GiB             | 0.32 ms  | 4.79 ms      | 5.11 ms  | 6%       |
| 16    | 8,192   | 16 GiB            | 5.13 ms  | 4.79 ms      | 9.92 ms  | 52%      |
| 32    | 8,192   | 32 GiB            | 10.26 ms | 4.79 ms      | 15.05 ms | 68%      |

At batch 1 the cache is a rounding error. By batch 16 at 8k context it costs as much as the weights. The cache bytes equal the weight bytes at a batch of about 60 sequences at 2,048 tokens, 15 at 8,192 and 3.7 at 32,768.

### A back of the envelope recipe

1. Bytes per token $= 2 L H_{kv} d_{\text{head}} b$, with $H_{kv}$ from `num_key_value_heads`. For Llama 3 8B that is 128 KiB, which at peak bandwidth costs $128\text{ KiB} / 3.35\text{ TB/s} = 39$ ns per context token.
2. Cache bytes per step $=$ (sum of context lengths in the batch) $\times$ bytes per token.
3. Time floor per step $=$ (weight bytes + cache bytes) / memory bandwidth.
4. If the cache term is larger than the weight term, cutting cache bytes (GQA, shorter context, a quantised cache) beats anything else.

Real kernels reach only a fraction of datasheet bandwidth, so treat the result as a floor.

::figure gqa-roofline | H100 roofline on log axes. Decode attention does 4 FLOP per byte in Llama 3 8B and 8 in Llama 3 70B, both far left of the ridge point at 295, so memory bandwidth caps them at 1.4% and 2.7% of peak.

## FlashAttention: how it works

The formula suggests writing the $T \times T$ score matrix to memory, reading it back for softmax, writing the weights and reading them for the product with $V$. At $T = 8192$ and 2 bytes per score, one head's matrix is 128 MiB, so one layer of Llama 3 8B would hold 4 GiB of scores for one sequence. The four passes move 512 MiB per head. Reading $Q$, $K$, $V$ and writing the output once is only 8 MiB per head, 64 times less ($T/d_{\text{head}}$). At $T = 32768$ the gap is 256 times. The 8 MiB is a lower bound, since real kernels re-read some tiles, but it shows where the waste is.

FlashAttention computes the same exact result in tiles that stay in on-chip SRAM, keeping a running maximum and sum so softmax can be finished incrementally. The FLOPs are essentially unchanged and memory traffic falls sharply. Slow attention on a GPU usually moves too many bytes; it rarely does too much arithmetic.

### The trick: online softmax

A tile sees only a few keys, but softmax needs the maximum and sum over the whole row. So carry three running values per query row: the maximum $m$, the sum $\ell$ of $e^{s - m}$, and the unnormalised output $o$. When a block of scores $s_j$ with values $v_j$ arrives:

$$m' = \max(m, m_b), \qquad \ell' = \ell\, e^{m - m'} + \sum_j e^{s_j - m'}, \qquad o' = o\, e^{m - m'} + \sum_j e^{s_j - m'}\, v_j$$

where $m_b$ is the block's largest score. The factor $e^{m - m'}$ shrinks the old totals to the new maximum, and the answer at the end is $o / \ell$. Try scores $[2, 1, 0, 3]$ in two blocks of two. After block 1, $m = 2$ and $\ell = e^0 + e^{-1} = 1.368$. Block 2 has maximum 3, so $m' = 3$ and $\ell' = 1.368\,e^{-1} + e^{-3} + e^{0} = 0.503 + 0.050 + 1 = 1.553$. The weights $e^{s - 3} / 1.553$ are $[0.237, 0.087, 0.032, 0.644]$, exactly what the full softmax gives.

Here is the whole algorithm, causal and tiled, in NumPy:

```python
import numpy as np

def tiled(Q, K, V, blk=4):
    T, d = Q.shape
    O = np.zeros_like(V, dtype=np.float64)
    for i in range(0, T, blk):                     # one query tile at a time
        q = Q[i:i+blk]
        m = np.full(len(q), -np.inf)               # running max
        l = np.zeros(len(q))                       # running sum
        o = np.zeros((len(q), V.shape[1]))         # running output
        for j in range(0, i + blk, blk):           # stop at the diagonal
            s = q @ K[j:j+blk].T / np.sqrt(d)
            qi = np.arange(i, i+len(q))[:, None]; kj = np.arange(j, j+blk)[None, :]
            s = np.where(kj <= qi, s, -np.inf)
            m_new = np.maximum(m, s.max(1))
            scale = np.exp(m - m_new)
            p = np.exp(s - m_new[:, None])
            l = l * scale + p.sum(1)
            o = o * scale[:, None] + p @ V[j:j+blk]
            m = m_new
        O[i:i+blk] = o / l[:, None]
    return O
```

Against a plain implementation that builds the full score matrix (random inputs, $T = 16$, $d = 8$), the largest difference is about $2 \times 10^{-16}$. That is rounding error: the result is exact, not approximate.

Three points follow. The key loop stops at the diagonal, so a causal kernel skips every tile in the future, half the work at long lengths. The query tiles are independent, so they spread across the GPU's cores. The score matrix is never stored, so memory is $O(T)$. FlashAttention-2 cut the work that is not matrix multiplication, added parallelism over the sequence length, and split work between warps more evenly.

::figure tiled-attention | One query tile stays on chip while key and value tiles stream in from HBM one at a time. After each tile the running max m, sum l and output o are updated, and tiles above the diagonal are never visited.

### What it does not fix

The arithmetic is unchanged, so prefill attention still grows with $T^2$. For Llama 3 8B at $T = 8192$, causal attention takes about 17.6 TFLOP over 32 layers, against about 114 TFLOP for the weight matmuls, so attention is 13 percent of the layer FLOPs. The share is 4 percent at 2,048 tokens, 38 percent at 32,768 and 71 percent at 131,072. Averaged over a prompt, the two match at about 53,000 tokens.

Decode kernels split the cache length across many thread blocks and merge the partial results with the same $m, \ell, o$ update, so one long sequence can use the whole GPU. The PyTorch blog post that introduced the idea calls it Flash-Decoding. It reports up to 8 times faster decoding for very long sequences on CodeLlama 34B.

## In real systems

### Which models use what

Early Transformers used MHA. Multi-query attention was proposed in 2019 and appears in PaLM and Falcon-7B. Llama 2 used MHA for 7B and 13B and GQA with 8 KV heads for 34B and 70B, since the cache cost grows with model size. Llama 3 used 8 KV heads at both 8B and 70B. Mistral 7B uses 32 query heads and 8 KV heads, and also limits each token to a sliding window of 4,096 positions.

Llama 2 7B stores 512 KiB per token, so a 4,096-token context costs 2 GiB. Llama 3 8B stores 128 KiB, so 8,192 tokens cost 1 GiB: twice the context for half the memory.

### In libraries

Engines call a fused attention kernel (FlashAttention or a vendor equivalent) and never build the $T \times T$ matrix. PyTorch exposes the idea as `scaled_dot_product_attention`, which picks a fused kernel when it can. Its `is_causal` flag builds the mask inside the kernel, and PyTorch 2.5 and later have an `enable_gqa` flag (the 2.4 documentation has no such argument). In Hugging Face Transformers the config field `num_key_value_heads` holds the KV head count, the Llama code has a function `repeat_kv` that expands keys and values on the plain path, and `attn_implementation` chooses eager, SDPA or FlashAttention-2.

### Measuring it yourself

1. Log decode step time against context length at a fixed batch size. Healthy is a roughly straight line with a slope near cache bytes per token divided by bandwidth (39 ns per context token for Llama 3 8B on an H100, somewhat more in practice).
2. Compute effective bandwidth: (weight bytes + cache bytes read) divided by step time. Far below the datasheet figure at large batch suggests a poor kernel fit or a cache being copied.
3. Compare the cache size the engine reports with $2 L H_{kv} d_{\text{head}} b$ times tokens. Four times too large for Llama 3 8B means it sized by query heads.
4. Compare outputs with a reference implementation, head by head, before trusting a new kernel or converted checkpoint.

## Common mistakes

- **Softmax over the wrong axis.** Fix: it runs over the keys; check that `weights.sum(axis=-1)` is all ones.
- **Forgetting the scale**, or scaling by $d_{\text{model}}$. Fix: divide by $\sqrt{d_{\text{head}}}$.
- **Masking after softmax.** Rows no longer sum to 1. Fix: add the mask to the scores first.
- **Masking with $-10^9$ in half precision.** It becomes $-\infty$, and a fully masked row gives `NaN`. Fix: build the mask in float32 or use the dtype minimum, and test a fully masked row.
- **`tile` instead of `repeat`** when expanding KV heads for GQA. Fix: use `repeat`, or index KV head $\lfloor h/g \rfloor$, and test every head, not only head 0.
- **Counting query heads when sizing the cache.** Fix: read `num_key_value_heads`. The error is 4 times for Llama 3 8B.
- **Reshaping straight to `(H, T, d_head)`.** The data is scrambled. Fix: reshape to `(T, H, d_head)`, then transpose.
- **Skipping the max subtraction in softmax.** It works on small test scores and returns `NaN` once scores pass about 89 in float32. Fix: subtract the row maximum.

## Check yourself

1. $d_k = 256$, unit-variance entries. What is the typical magnitude of an unscaled score?
2. With 32 query heads and 8 KV heads, how many query heads share each KV head, and how much smaller is the cache than MHA?
3. Why can a causal model's past keys be cached, while a bidirectional encoder's cannot when you append a token?
4. Which is wrong for GQA, `repeat` or `tile`, and why does no shape error appear?
5. A model has 40 layers, 40 query heads, 8 KV heads and head width 128. How many bytes of FP16 KV cache does one token need, and how many GiB does a 16,384-token sequence need? How many times bigger would it be with plain MHA?
6. Scores $[3, 1, 0]$ and $d_k = 4$. After scaling and softmax, what are the weights?
7. Online softmax sees scores $[1, 2]$ in one block and $[4]$ in a second. What are $m$ and $\ell$ after the second block, and what is the weight on the last score?
8. Llama 3 70B (80 layers, 8 KV heads, head width 128) serves 8 sequences of 8,192 tokens in FP16. How many GiB of cache are read per decode step, and how long does that take at 3.35 TB/s?

<details class="answers">
<summary>Show answers</summary>

1. About $\sqrt{256} = 16$.
2. Four, and 4× smaller.
3. Under a causal mask, a past position never reads the new token, so its states are unchanged. In a bidirectional encoder every position reads it.
4. `tile` is wrong: it interleaves the groups. Both give the same output shape.
5. $2 \times 40 \times 8 \times 128 \times 2 = 163{,}840$ bytes (160 KiB). Times 16,384 tokens that is 2.5 GiB. Plain MHA has 40 KV heads, so $40/8 = 5$ times more: 800 KiB per token and 12.5 GiB.
6. The scaled scores are $[1.5, 0.5, 0]$. The exponentials are $4.482, 1.649, 1$, which sum to 7.130, so the weights are $[0.629, 0.231, 0.140]$.
7. After block 1, $m = 2$ and $\ell = e^{-1} + 1 = 1.368$. Block 2 has maximum 4, so $m = 4$ and $\ell = 1.368\,e^{-2} + 1 = 1.185$. The weight on the last score is $1 / 1.185 = 0.844$, the same as a direct softmax of $[1, 2, 4]$.
8. Per token it is $2 \times 80 \times 8 \times 128 \times 2 = 327{,}680$ bytes (320 KiB). Times 65,536 tokens that is 20 GiB, or $2.147 \times 10^{10}$ bytes. At $3.35 \times 10^{12}$ bytes per second that takes 6.4 ms.

</details>

## Going deeper

- **Vaswani et al., Attention Is All You Need (2017).** The original scaled dot-product and multi-head attention. Extends the first sections.
- **Shazeer, Fast Transformer Decoding (2019).** Why incremental decoding is limited by memory traffic, and multi-query attention. Extends the decode cost section.
- **Ainslie et al., GQA (2023).** Grouped-query attention, checkpoint conversion and the quality comparison. Extends the GQA sections.
- **Touvron et al., Llama 2 (2023).** Says which Llama 2 sizes use GQA. Extends the history in the real systems section.
- **Dao et al., FlashAttention (2022).** The IO analysis and the tiling algorithm. Extends the FlashAttention section.
- **Dao, FlashAttention-2 (2023).** The work partitioning changes that made the kernel faster. Extends the FlashAttention section.
- **Milakov and Gimelshein, Online normalizer calculation for softmax (2018).** The running maximum and sum behind tiled attention. Extends the softmax and online softmax parts.
- **PyTorch blog, Flash-Decoding for long-context inference.** Splitting the keys and values across thread blocks for decode. Extends "What it does not fix".
- **Jiang et al., Mistral 7B (2023).** Its table lists 32 query heads, 8 KV heads and a 4,096 window. Extends "Which models use what".
- **Chowdhery et al., PaLM (2022).** Uses multi-query attention. Extends "Which models use what".
- **PyTorch documentation, scaled_dot_product_attention.** The exact arguments of the function most Python code calls. Extends the libraries part of the real systems section.
