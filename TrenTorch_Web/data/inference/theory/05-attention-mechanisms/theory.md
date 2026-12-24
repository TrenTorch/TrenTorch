# Attention Mechanisms

## Scaled Dot-Product Attention

Each position produces three vectors. The **query** says what it is looking for, the **key** says what it offers, the **value** is what it passes on if chosen.

$$\text{Attention}(Q, K, V) = \text{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}} + M\right)V$$

Read it as a soft dictionary lookup. Row $i$ of $QK^\top$ scores query $i$ against every key. Softmax turns the scores into weights that sum to 1. The output is that weighted average of values.

::figure causal-attention | Masking happens on scores, before softmax, so every row still sums to 1.

The mask $M$ is 0 where reading is allowed and $-\infty$ where it is not. Masking after softmax is a different and wrong operation: the remaining weights no longer sum to 1, and future positions have already influenced the denominator.

The cost for a sequence of length $T$ is $O(T^2 d_k)$ time and, if the score matrix is materialised, $O(T^2)$ memory.

_Practice:_ [Scaled Dot-Product Attention](problem:inf-attn-scaled-dot-product)

## Why divide by the square root of d_k

Suppose the entries of $q$ and $k$ are independent with mean 0 and variance 1. The dot product $q \cdot k = \sum_{i=1}^{d_k} q_i k_i$ is a sum of $d_k$ terms, each with mean 0 and variance 1. Its variance is $d_k$ and its standard deviation $\sqrt{d_k}$.

At $d_k = 64$ scores routinely differ by 8 or more. With scores $[8, 0, 0, 0]$, softmax puts 0.999 on the first key. Divided by 8 they become $[1, 0, 0, 0]$ and the weight is 0.475. The saturated version passes almost no gradient during training, and at inference it turns attention into a hard pick.

::viz attention | Toggle the mask and the scaling, and click a row

## Multi-Head Attention

One softmax produces one weighting per position. **Multi-head attention** runs $H$ smaller attentions in parallel, each with $d_k = d_{\text{model}}/H$, then concatenates the results and mixes them with $W_O$. One head can track the previous token while another finds the matching bracket. The total FLOPs match a single head of full width.

The implementation is one matmul per projection followed by a reshape:

```python
# (T, d_model) -> (H, T, d_head)
Q = (X @ W_Q).reshape(T, H, d_head).transpose(1, 0, 2)
```

The reshape must split the last axis first and transpose second. `reshape(H, T, d_head)` directly has the right shape and silently scrambles the data.

_Practice:_ [Multi-Head Attention](problem:inf-attn-multi-head)

## What MHA costs at decode time

Training computes keys and values once per batch. Decoding stores them and re-reads the whole store for every new token. The store has $2 \times L \times H_{kv} \times d_{\text{head}}$ numbers per cached token, so it is proportional to the number of KV heads.

With 64 heads of width 128 across 80 layers at FP16, plain MHA needs 2.5 MiB per token. A single 8,192-token conversation would hold 20 GiB. Queries are never cached, which suggests the fix: keep many query heads and store fewer keys and values.

## Multi-Query and Grouped-Query Attention

::figure head-variants | Eight query heads in each case. Lines show which stored KV head each query head reads.

| Variant | Query heads | KV heads | Cache size versus MHA |
| ------- | ----------- | -------- | --------------------- |
| MHA     | $H_q$       | $H_q$    | 1                     |
| GQA     | $H_q$       | $H_{kv}$ | $H_{kv}/H_q$          |
| MQA     | $H_q$       | 1        | $1/H_q$               |

MQA and GQA change the shape of $W_K$ and $W_V$ too: they project to $H_{kv} \times d_{\text{head}}$, so the saving is in parameters and FLOPs as well as memory. It is a model architecture decided before training, not a serving switch.

MQA saves the most and costs some quality and training stability. GQA with a few KV heads (the usual choice in Llama 3 8B and 70B: 8 KV heads) stays close to MHA quality.

_Practice:_ [Multi-Query Attention](problem:inf-attn-multi-query)

## Broadcasting KV heads in GQA

Query heads are assigned to KV heads in contiguous blocks. With 8 query heads and 2 KV heads, queries 0 to 3 read KV head 0 and queries 4 to 7 read head 1. The KV tensor must therefore be expanded **consecutively**:

```python
np.repeat(K, group_size, axis=0)        # k0 k0 k0 k0 k1 k1 k1 k1   correct
np.tile(K, (group_size, 1, 1))          # k0 k1 k0 k1 k0 k1 k0 k1   wrong
```

Both produce the same shape, so no shape check catches the mistake. The repeat is logical: real kernels index the same memory several times rather than copying it, because copying would give back the bandwidth that GQA saved.

_Practice:_ [Grouped-Query Attention](problem:inf-attn-grouped-query)

## FlashAttention in one paragraph

The formula suggests writing the $T \times T$ score matrix to memory, reading it back for softmax, writing it again and reading it for the product with $V$. FlashAttention computes the same exact result in tiles that stay in on-chip SRAM, keeping a running maximum and sum so softmax can be finished incrementally. The FLOPs are essentially unchanged and memory traffic falls sharply. Attention that is slow on a GPU is usually moving too many bytes, not doing too much arithmetic.

## A worked example

Take one query with scores against three keys of $[2, 1, 0]$, and $d_k = 4$. Scaling divides by $\sqrt{4} = 2$, giving $[1.0, 0.5, 0]$. Softmax gives weights $[0.507, 0.307, 0.186]$. With value rows $[1,0]$, $[0,1]$ and $[1,1]$ the output is

$$0.507\,[1,0] + 0.307\,[0,1] + 0.186\,[1,1] = [0.693,\ 0.493].$$

Every output is a blend of the value rows, so it always lies inside the region they span. That is a useful sanity check when you debug.

## Common mistakes

- **Softmax over the wrong axis.** It runs over the keys, so each query's weights sum to 1. Over the queries, nothing is wrong in shape but everything is wrong in meaning.
- **Forgetting the scale**, or scaling by $d_{\text{model}}$ instead of the per-head $d_k$.
- **Masking after softmax**, or masking with a large negative number in half precision, where $-10^9$ can overflow to $-\infty$ and then produce `NaN` in a fully masked row.
- **`tile` instead of `repeat`** when expanding KV heads for GQA.
- **Counting query heads when sizing the cache.** The cache holds KV heads only.

## In real systems

Almost every recent open model uses grouped-query attention: Llama 3 uses 8 KV heads at both 8B and 70B, and Mistral 7B also uses GQA. Multi-query attention appears in earlier models such as PaLM and Falcon. Inference engines do not materialise the $T \times T$ matrix. They call a fused attention kernel (FlashAttention or a vendor equivalent), and PyTorch exposes the same idea as `scaled_dot_product_attention`.

## Check yourself

1. $d_k = 256$, unit-variance entries. What is the typical magnitude of an unscaled score?
2. With 32 query heads and 8 KV heads, how many query heads share each KV head, and how much smaller is the cache than MHA?
3. Why can a causal model's past keys be cached, while a bidirectional encoder's cannot when you append a token?
4. Which is wrong for GQA, `repeat` or `tile`, and why does no shape error appear?

<details class="answers">
<summary>Show answers</summary>

1. About $\sqrt{256} = 16$.
2. Four, and 4× smaller.
3. Under a causal mask, a past position never reads the new token, so its states are unchanged. In a bidirectional encoder every position reads it.
4. `tile` is wrong: it interleaves the groups. Both give the same output shape.

</details>
