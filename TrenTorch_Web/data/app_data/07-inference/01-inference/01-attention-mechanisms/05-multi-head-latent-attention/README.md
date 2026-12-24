---
name: inf-attn-multi-head-latent
title: 'Multi-Head Latent Attention: compressing KV into a shared low-rank latent'
tags: [inference, attention, transformers, mla, kv-cache, deepseek]
difficulty: Advanced
---

## Statement

### The problem, from first principles

`[03-multi-query-attention]` and `[04-grouped-query-attention]` reduce the KV cache by sharing K/V ACROSS heads. Multi-Head Latent Attention (MLA, used in DeepSeek-V2/V3) takes a different route: compress K and V for ALL heads into one small shared latent vector `c` of dimension `d_latent` (far smaller than `n_heads * d_head`), and reconstruct per-head keys/values from that latent on the fly. Implement a simplified version of this scheme.

### From theory to code

Implement `multi_head_latent_attention(X, W_Q, W_DKV, W_UK, W_UV, W_O, n_heads, mask=None)`:

```
c = X @ W_DKV                          # (seq_len, d_latent) -- this is what actually gets cached
K = c @ W_UK,   V = c @ W_UV            # up-project the latent into full per-head K, V
Q_h = X @ W_Q[h]                        # queries are computed directly, no compression
head_h = softmax(Q_h K_h^T / sqrt(d_head)) @ V_h;  output = concat(heads) @ W_O
```

### Constraints

- Compute latent `c = X @ W_DKV` once (shape `(seq_len, d_latent)`).
- Reconstruct full `K`, `V` via `K = c @ W_UK`, `V = c @ W_UV`, then reshape into `n_heads` heads.
- Queries are computed directly from `X` per head (no compression on the query side).
- Return both the attention output and the latent cache `c`, what would actually be stored per token in a real KV cache.
- `d_latent < n_heads * d_head` (a real compression, not a no-op).

### Hints

<details>
<summary>Hint: Reuse the MHA attention loop</summary>

First compute the latent `c = X @ W_DKV` once per token; this is the only thing you'd persist in a real KV cache. Up-project `c` into `K` and `V` using `W_UK`/`W_UV`, reshape into per-head form exactly like `[02-multi-head-attention]`, then reuse that same attention computation unchanged.

</details>

## Theory

### The simple version

Instead of every head keeping its own full notebook of keys and values (MHA), or all heads sharing one notebook (MQA), imagine writing one small index card per token that holds the important information in compressed form. Whenever a head needs a detail, the card is expanded back into the keys and values that head needs. Storing index cards takes far less space than storing full notebooks.

### The formula

Here $c$ is the latent, a short vector for each token. $W_{\text{DKV}}$ compresses the input into $c$, and $W_{\text{UK}}$ and $W_{\text{UV}}$ expand it back into keys and values.

$$
c = X W_{\text{DKV}} \qquad \text{(the cacheable artifact)}
$$

$$
K_{\text{full}} = c\, W_{\text{UK}}, \qquad V_{\text{full}} = c\, W_{\text{UV}}
$$

$$
Q_h = X W_Q^{(h)} \qquad \text{head}_h = \operatorname{softmax}\!\left(\frac{Q_h K_h^{\top}}{\sqrt{d_{\text{head}}}}\right) V_h \qquad \text{output} = \operatorname{concat}(\text{heads})\, W_O
$$

Because `W_UK`/`W_UV` are fixed, learned matrices, this is mathematically a low-rank factorization of what would otherwise be a full-rank per-head K/V: $K_{\text{full}} = (X W_{\text{DKV}}) W_{\text{UK}} = X (W_{\text{DKV}} W_{\text{UK}})$, a single projection whose rank is capped at `d_latent`.

### Worked example

Take $d_{\text{model}} = 8$, $n_{\text{heads}} = 4$ (so $d_{\text{head}} = 2$) and $d_{\text{latent}} = 3$.

Per token, MHA caches full keys and values: $2 \times 8 = 16$ numbers. MLA caches only $c$: $3$ numbers, which is $3 / 16 = 0.1875$ of MHA.

Take one token with input $x = [1, 2, 3, 0, 0, 0, 0, 0]$. Suppose $W_{\text{DKV}}$ passes the first three inputs straight through, so $c = [1, 2, 3]$. Suppose $W_{\text{UK}}$ expands $c$ into keys $K = [1, \ 1, \ 6, \ 0, \ 0, \ 0, \ 0, \ 0]$. This is a toy choice, since real up-projection matrices are learned.

### How PyTorch actually implements this

```python
def solve(X, W_Q, W_DKV, W_UK, W_UV, W_O, n_heads, mask=None):
    import torch, torch.nn.functional as F
    seq_len, d_model = X.shape
    d_head = d_model // n_heads
    c = X @ W_DKV
    K = (c @ W_UK).view(seq_len, n_heads, d_head).transpose(0, 1)
    V = (c @ W_UV).view(seq_len, n_heads, d_head).transpose(0, 1)
    Q = (X @ W_Q).view(seq_len, n_heads, d_head).transpose(0, 1)
    scores = Q @ K.transpose(-2, -1) / d_head**0.5
    if mask is not None:
        scores = scores.masked_fill(mask == 0, float("-inf"))
    heads = F.softmax(scores, dim=-1) @ V
    concat = heads.transpose(0, 1).reshape(seq_len, d_model)
    return concat @ W_O, c
```

The attention math is the same as MHA. The only change is that the cache stores $c$ instead of $K$ and $V$. DeepSeek-V2 uses a design in this family to shrink its KV cache. The real model has two extra details that this simplified version leaves out. First, it handles position information (RoPE) on a separate small part of the key, because rotating the key would otherwise stop the up-projection from being merged into the query projection. Second, at decode time it folds `W_UK` into the query side (called absorption), so it never has to rebuild the full keys from the latent.

### Common mistakes

- Caching $K$ and $V$ after expanding them. That removes the saving. Only $c$ should be stored.
- Choosing $d_{\text{latent}}$ at least as large as $2 \cdot n_{\text{heads}} \cdot d_{\text{head}}$. MHA caches a key and a value for every head, which is $2 \cdot n_{\text{heads}} \cdot d_{\text{head}}$ numbers per token, and MLA caches one latent of width $d_{\text{latent}}$. So the saving only exists when the latent is narrower than that. In the worked example the break-even is $2 \times 4 \times 2 = 16$, and $3$ is well below it.
- Thinking the heads disappear. Each head still gets its own keys and values after expansion. The saving comes from the narrow latent, not from sharing across heads.

### Where this shows up in real systems

GQA shrinks the cache by sharing key/value heads. MLA shrinks it with a narrow latent that every head expands from. DeepSeek-V2 is the model this design comes from.

### Sources

- [DeepSeek-V2 (multi-head latent attention)](https://arxiv.org/abs/2405.04434)
- [GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints](https://arxiv.org/abs/2305.13245)

## Explanation

Since `K_full = (X @ W_DKV) @ W_UK = X @ (W_DKV @ W_UK)`, the compression is mathematically equivalent to a single low-rank K projection `W_DKV @ W_UK` whose rank is capped at `d_latent`; the model can only express as many independent K directions as the latent has dimensions, which is exactly the storage saving: only `c` (width `d_latent`) needs to be cached, not the full-width K/V. This is a genuinely different lever than MQA/GQA's "share across heads": MLA compresses the INFORMATION CONTENT itself into a narrow bottleneck, so every head still gets its own reconstructed K/V (unlike MQA/GQA, where heads literally share the same values); the saving comes from the latent's rank, not from head-sharing.
