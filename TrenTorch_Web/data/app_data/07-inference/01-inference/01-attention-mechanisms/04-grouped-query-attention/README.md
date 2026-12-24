---
name: inf-attn-grouped-query
title: 'Grouped-Query Attention: the middle ground between MHA and MQA'
tags: [inference, attention, transformers, gqa, kv-cache]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

`[03-multi-query-attention]`'s single shared KV head can hurt quality on larger models, but `[02-multi-head-attention]`'s per-head KV cache is expensive. Grouped-Query Attention (GQA), used in Llama 2/3 and Mistral, is the middle ground: query heads are partitioned into `n_kv_heads` equal-sized groups, and every query head in a group attends to the SAME key/value head. `n_kv_heads == n_heads` recovers exactly MHA; `n_kv_heads == 1` recovers exactly MQA.

### From theory to code

Implement `grouped_query_attention(X, W_Q, W_K, W_V, W_O, n_heads, n_kv_heads, mask=None)`:

```
Q_h = X @ W_Q[h]                            for h = 0..n_heads-1
K_g = X @ W_K[g],  V_g = X @ W_V[g]          for g = 0..n_kv_heads-1
head_h = softmax(Q_h K_g^T / sqrt(d_head)) @ V_g   where g = h // (n_heads / n_kv_heads)
```

### Constraints

- `n_heads` must be divisible by `n_kv_heads`.
- Query head `h` attends to KV group `floor(h / (n_heads / n_kv_heads))`, consecutive query heads are grouped in blocks of size `n_heads // n_kv_heads`.
- Reduces to MQA behavior when `n_kv_heads == 1` and to MHA behavior when `n_kv_heads == n_heads`.
- Same scaling/masking rules as `[01-scaled-dot-product-attention]`.

### Hints

<details>
<summary>Hint: Repeat, don't loop</summary>

`np.repeat(K, group_size, axis=0)` on the KV-head axis turns `n_kv_heads` KV groups into `n_heads` rows where query head `h`'s row is exactly its assigned group `h // group_size`; so the rest of the computation is byte-for-byte identical to MHA's batched matmul, no per-head Python branching needed.

</details>

## Theory

### The simple version

Instead of every analyst keeping a private library (MHA, expensive), or all analysts sharing one library (MQA, cheap but less flexible), split the analysts into a few teams. Each team gets its own shared library. More teams means more viewpoints, which is closer to MHA. Fewer teams means less memory, which is closer to MQA. GQA lets you choose the number of teams.

### The formula

Here $g$ is the index of the key/value group that query head $h$ uses. The group size $n_{\text{heads}} / n_{\text{kv}}$ must be a whole number.

$$
Q_h = X W_Q^{(h)} \ \text{for } h = 1, \ldots, n_{\text{heads}}; \qquad K_g = X W_K^{(g)}, \ V_g = X W_V^{(g)} \ \text{for } g = 1, \ldots, n_{\text{kv}}
$$

$$
\text{head}_h = \operatorname{softmax}\!\left(\frac{Q_h K_g^{\top}}{\sqrt{d_{\text{head}}}}\right) V_g, \qquad g = \left\lfloor \frac{h}{n_{\text{heads}} / n_{\text{kv}}} \right\rfloor
$$

With $n_{\text{kv}}$ groups, the KV cache shrinks by a factor of $n_{\text{heads}} / n_{\text{kv}}$ compared to MHA (see `[../02-kv-cache-and-decoding/03-kv-cache-memory-footprint]`). It keeps more variety than MQA, since different groups of query heads can still use different keys and values.

### Worked example

Take $n_{\text{heads}} = 8$, $n_{\text{kv}} = 2$ and $d_{\text{head}} = 4$. The group size is $8 / 2 = 4$. Heads 1 to 4 use group 1, and heads 5 to 8 use group 2. In code, with heads counted from 0, the group is `h // 4`, so heads 0 to 3 map to group 0 and heads 4 to 7 map to group 1.

Cache numbers per token:

- MHA: $2 \times 8 \times 4 = 64$ numbers.
- GQA: $2 \times 2 \times 4 = 16$ numbers, which is $16 / 64 = 0.25$ of MHA.
- MQA, as a check with one group: $2 \times 1 \times 4 = 8$ numbers, which is $8 / 64 = 0.125$ of MHA.

### How PyTorch actually implements this

```python
def solve(X, W_Q, W_K, W_V, W_O, n_heads, n_kv_heads, mask=None):
    import torch, torch.nn.functional as F
    seq_len, d_model = X.shape
    d_head = d_model // n_heads
    group_size = n_heads // n_kv_heads
    Q = (X @ W_Q).view(seq_len, n_heads, d_head).transpose(0, 1)
    K = (X @ W_K).view(seq_len, n_kv_heads, d_head).transpose(0, 1).repeat_interleave(group_size, dim=0)
    V = (X @ W_V).view(seq_len, n_kv_heads, d_head).transpose(0, 1).repeat_interleave(group_size, dim=0)
    scores = Q @ K.transpose(-2, -1) / d_head**0.5
    if mask is not None:
        scores = scores.masked_fill(mask == 0, float("-inf"))
    heads = F.softmax(scores, dim=-1) @ V
    concat = heads.transpose(0, 1).reshape(seq_len, d_model)
    return concat @ W_O
```

`repeat_interleave` copies each key/value group so that every query head in the group gets its own row. After that, the matmul works exactly as it does in MHA.

### Common mistakes

- Mixing up the grouping. Consecutive query heads share a group, so head $h$ uses group $\lfloor h / \text{group size} \rfloor$. Grouping heads round-robin (0, 2, 4 in one group) computes a different function.
- Letting $n_{\text{heads}}$ be non-divisible by $n_{\text{kv}}$. Then the groups are not all the same size, and the heads cannot be assigned evenly.
- Treating GQA as a new algorithm. Set $n_{\text{kv}} = n_{\text{heads}}$ to get MHA, or $n_{\text{kv}} = 1$ to get MQA.

### Where this shows up in real systems

Llama and Mistral model families use GQA, which is why it is common in open-weight language models today. The GQA paper below describes how to convert existing multi-head checkpoints to this layout.

### Sources

- [GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints](https://arxiv.org/abs/2305.13245)
- [Fast Transformer Decoding: One Write-Head is All You Need](https://arxiv.org/abs/1911.02150)

## Explanation

`np.repeat(K, group_size, axis=0)` turns `n_kv_heads` KV groups into `n_heads` rows where query head `h`'s row is exactly its assigned group `h // group_size`; so the rest of the computation is byte-for-byte identical to MHA's batched matmul. This is what makes GQA a strict generalization rather than a separate algorithm: setting `group_size = 1` (i.e. `n_kv_heads = n_heads`) makes the repeat a no-op and reproduces MHA exactly, while setting `group_size = n_heads` (i.e. `n_kv_heads = 1`) repeats a single KV group across every head, reproducing MQA exactly; both earlier questions in this track are literal special cases of this one function.
