---
name: inf-kv-autoregressive-cache
title: 'Autoregressive Generation with a KV Cache: prefill then decode'
tags: [inference, kv-cache, decoding, autoregressive]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Without caching, generating token `t+1` naively means re-running the whole sequence through the model again, recomputing keys and values for every position, `O(t)` wasted work per step. Since keys and values for already-seen positions never change (they only depend on the frozen input token at that position), they can be computed once and reused. Implement single-head causal self-attention generation with a KV cache: a "prefill" pass over the whole prompt at once (building the initial cache), then generating `n_new_tokens` one at a time, each time appending only the new token's key/value to the cache instead of recomputing the whole sequence.

### From theory to code

```
# Prefill: compute K, V once for every prompt position and cache them.
K_cache, V_cache = X_prompt @ W_K, X_prompt @ W_V

# Each decode step, compute K/V ONLY for the new token, append to cache.
k_new, v_new = x_new @ W_K, x_new @ W_V;  K_cache <- concat(K_cache, k_new)

# Attend the new token's query against the FULL cache (old + new).
out_new = softmax(q_new @ K_cache^T / sqrt(d_k)) @ V_cache
```

### Constraints

- Prefill must process the full prompt in a single batched causal attention call and populate the cache.
- Each decode step computes Q/K/V for exactly the single new token (not the whole running sequence).
- The new query attends over the entire cache including the just-appended new K/V (self-attention).
- Return the final generated hidden states for the new tokens AND the final cache length.

### Hints

<details>
<summary>Hint: Never recompute cached rows</summary>

Prefill is just standard causal attention over the whole prompt, reuse `[../01-attention-mechanisms/01-scaled-dot-product-attention]`'s masked-softmax machinery for it. In the decode loop, only ever concatenate ONE new row onto `K_cache`/`V_cache` per step, recomputing cached rows anywhere in the loop defeats the entire point of this exercise.

</details>

## Theory

### The simple version

Imagine writing a story one word at a time. Each earlier word's meaning in context never changes once it is written. Instead of rereading and reanalyzing the whole story each time you add a word, you keep a notebook with one entry per word. Each step adds ONE new entry. Earlier pages are never rewritten.

### The formula

```
K_cache, V_cache = X_prompt @ W_K, X_prompt @ W_V        # prefill, once
for each new token x_new:
    k_new, v_new = x_new @ W_K, x_new @ W_V
    K_cache = concat(K_cache, k_new);  V_cache = concat(V_cache, v_new)
    out_new = softmax(q_new @ K_cache^T / sqrt(d_k)) @ V_cache
```

The **prefill** phase processes the whole prompt in one batched forward pass (compute-bound, GPU-friendly). Each subsequent **decode** step then only computes Q/K/V for the single new token, turning per-step cost from `O(t)` new K/V projections down to `O(1)`, attention itself is still `O(t)` per step since the new query must scan `t` cached keys, but the expensive projection matmuls no longer get repeated.

### Worked example

The prompt has two tokens, $X_{\text{prompt}} = \begin{bmatrix} 1 & 0 \\ 0 & 1 \end{bmatrix}$. Use identity matrices for $W_Q$, $W_K$ and $W_V$. Prefill stores both rows as keys and values in the cache.

Now a new token arrives, $x_{\text{new}} = [1, 1]$. Its key and value are $[1, 1]$, so the cache becomes $K_{\text{cache}} = \begin{bmatrix} 1 & 0 \\ 0 & 1 \\ 1 & 1 \end{bmatrix}$. The new query is $q = [1, 1]$.

The scores are $K q / \sqrt{2} = [0.7071, \ 0.7071, \ 1.4142]$. After softmax, the weights are $[0.2483, \ 0.2483, \ 0.5035]$. So the output is

$$
0.2483 \cdot [1, 0] + 0.2483 \cdot [0, 1] + 0.5035 \cdot [1, 1] = [0.7517, \ 0.7517]
$$

Now count the work for 3 new tokens after this 2-token prompt. Without a cache, each step recomputes K and V for every position so far: $3 + 4 + 5 = 12$ rows. With the cache, prefill computes 2 rows and each step adds 1 row: $2 + 1 + 1 + 1 = 5$ rows.

### How PyTorch actually implements this

```python
def solve(X_prompt, W_Q, W_K, W_V, new_tokens):
    import torch
    d_k = W_K.shape[1]
    K_cache, V_cache = X_prompt @ W_K, X_prompt @ W_V
    Q_p = X_prompt @ W_Q
    prompt_len = X_prompt.shape[0]
    causal = torch.tril(torch.ones(prompt_len, prompt_len))
    scores = (Q_p @ K_cache.T / d_k**0.5).masked_fill(causal == 0, float("-inf"))
    prefill_out = torch.softmax(scores, dim=-1) @ V_cache
    outputs = []
    for x_new in new_tokens:
        q_new, k_new, v_new = x_new @ W_Q, x_new @ W_K, x_new @ W_V
        K_cache = torch.cat([K_cache, k_new[None]], dim=0)
        V_cache = torch.cat([V_cache, v_new[None]], dim=0)
        w = torch.softmax(K_cache @ q_new / d_k**0.5, dim=-1)
        outputs.append(w @ V_cache)
    return prefill_out, torch.stack(outputs), K_cache.shape[0]
```

Inference servers such as vLLM use this same prefill and decode split. `[03-kv-cache-memory-footprint]` quantifies the cost of the cache this builds up.

### Common mistakes

- Recomputing the old keys and values at every step. That throws away the whole benefit.
- Leaving out the causal mask during prefill. Prefill sees the whole prompt at once, so it needs the mask. Decode needs no mask, because its one query only sees the cache.
- Expecting the cache to remove all attention work. The new query still reads all $t$ cached keys, so attention cost still grows with length. The cache only saves the projection work.

### Where this shows up in real systems

The cache grows with prompt length and with the number of sequences served at once, so memory often becomes the limit. PagedAttention manages this cache in fixed-size blocks to reduce wasted memory. The NVIDIA course chapter in the sources covers the GPU side of LLM inference.

### Sources

- [Efficient Memory Management for LLM Serving with PagedAttention](https://arxiv.org/abs/2309.06180)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

Because keys and values for a fixed input token never depend on any token that comes after it, appending exactly one new row to `K_cache`/`V_cache` per decode step and leaving earlier rows untouched produces exactly the same cache as recomputing K/V for the entire sequence-so-far at every step; the only thing saved is the redundant work. This is a purely algebraic optimization, not an approximation: a decode step's output is mathematically identical whether the cache was built incrementally or recomputed from scratch each time, since both compute the same `softmax(q_new @ K^T) @ V` over the identical set of keys and values.
