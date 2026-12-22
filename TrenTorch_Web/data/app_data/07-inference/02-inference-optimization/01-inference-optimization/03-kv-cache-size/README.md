---
name: inf-kv-cache-size-estimation
title: KV Cache Size Estimation
tags: ['inf']
difficulty: Intermediate
---

## Statement

### The problem

During text generation a transformer stores the **keys and values** of every earlier token in every layer, so it does not recompute them for each new token. This **KV cache** grows with the sequence and often takes more memory than the weights.

For one sequence the cache holds, per layer, one key and one value vector of `kv_heads * head_dim` numbers for each token.

Implement three functions. The signatures are already in the editor.

- `kv_cache_bytes(layers, kv_heads, head_dim, seq_len, batch, itemsize)` returns the total cache size in bytes: `2 * layers * kv_heads * head_dim * seq_len * batch * itemsize` (the `2` is for keys and values).
- `max_batch(free_bytes, layers, kv_heads, head_dim, seq_len, itemsize)` returns how many sequences of length `seq_len` fit in `free_bytes` (a whole number, possibly `0`).
- `max_seq_len(free_bytes, layers, kv_heads, head_dim, batch, itemsize)` returns the longest sequence (in tokens) that fits for `batch` sequences (a whole number, possibly `0`).

### Example

A 7B-style model (32 layers, 32 KV heads, head size 128) in fp16 (`itemsize = 2`) with a 4096-token context:

```python
kv_cache_bytes(32, 32, 128, 4096, 1, 2)    # 2 147 483 648 bytes = 2 GiB
kv_cache_bytes(32, 8, 128, 4096, 1, 2)     # grouped-query attention with 8 KV heads: 512 MiB
max_batch(40 * 2**30, 32, 32, 128, 4096, 2)   # 20 sequences in 40 GiB
```

### Constraints

- All inputs are positive integers. Use integer arithmetic (the numbers are large, but Python integers are exact).

### Hints

<details>
<summary>Hint 1</summary>

Compute the size of **one token of one sequence** first: `2 * layers * kv_heads * head_dim * itemsize`. Then the other two functions are integer divisions.

</details>

<details>
<summary>Hint 2</summary>

`free_bytes // per_sequence` and `free_bytes // (per_token * batch)` already round down to a whole number.

</details>

## Theory

### The simple version

A conversation where you keep a note card for every sentence said so far. The longer the talk and the more talks at once, the more cards, and you run out of desk before you run out of ideas.

### Key principles

- The cache grows **linearly** with the sequence length and the batch, so long contexts and many users compete for the same GPU memory.
- **Grouped-query attention** (fewer KV heads than query heads) and **multi-query attention** shrink the cache by the same factor, at little cost in quality.
- Lower precision (fp8 or int8 KV cache) halves the size of fp16.
- PagedAttention (vLLM) stores the cache in blocks so that no memory is wasted on padding or on unused context.
- The memory that is left for the cache after the weights and activations decides the largest batch, and so the throughput.

## Explanation

`kv_cache_bytes` multiplies the factors directly. `max_batch` divides the free memory by the size of one full sequence, and `max_seq_len` divides it by the size of one token across the whole batch, both with integer division.
