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

Imagine a helper who writes a note card for every sentence said so far in a long conversation. Each new sentence needs the old cards, so the helper never re-reads the talk from the start. The longer the talk, and the more talks run at once, the more cards pile up. The desk fills up before the ideas run out.

### Key principles

During generation, a transformer stores a key vector and a value vector for every token, in every layer, for every sequence. Together these form the **KV cache**. The size of one token's entry is

$$\text{bytes per token} = 2 \cdot \text{layers} \cdot \text{kv\_heads} \cdot \text{head\_dim} \cdot \text{itemsize}$$

Here the 2 is for keys and values, `kv_heads` is the number of key/value heads, `head_dim` is the length of one head's vector, and `itemsize` is the bytes per number. The full cache is

$$\text{cache bytes} = \text{bytes per token} \cdot \text{seq\_len} \cdot \text{batch}$$

Practical rules:

- The cache grows **linearly** with sequence length and batch size. Long contexts and many users compete for the same GPU memory.
- **Grouped-query attention** uses fewer KV heads than query heads. The cache shrinks by the ratio of query heads to KV heads, usually at a small cost in quality. **Multi-query attention** is the extreme case with one KV head.
- Storing the cache in fp8 or int8 uses 1 byte per number. That halves it compared with fp16, which uses 2.
- PagedAttention, used in vLLM, stores the cache in fixed-size blocks. Memory is handed out as it is needed, instead of being reserved for the longest possible answer.
- The memory left over after the weights and activations decides the largest batch, and so the throughput.

### Worked example

Take a 7B-style model with 32 layers, 32 KV heads and head size 128, in fp16 (`itemsize` = 2), with a context of 4096 tokens.

- One token: $2 \cdot 32 \cdot 32 \cdot 128 \cdot 2 = 524{,}288$ bytes, which is 512 KiB.
- One sequence: $524{,}288 \cdot 4096 = 2{,}147{,}483{,}648$ bytes, which is 2 GiB.
- Same model with grouped-query attention using 8 KV heads: one token is $2 \cdot 32 \cdot 8 \cdot 128 \cdot 2 = 131{,}072$ bytes, and one sequence is $536{,}870{,}912$ bytes, which is 512 MiB. That is four times smaller.
- Batch size with 40 GiB free: $40 / 2 = 20$ sequences of the first model. With the grouped-query model the same 40 GiB holds $40 \cdot 1024 / 512 = 80$ sequences.

### Common mistakes

- Forgetting the factor 2 for keys and values.
- Using the query head count for a grouped-query model. The cache is sized by the KV heads.
- Mixing up bytes and bits, or using the wrong `itemsize`. fp16 is 2 bytes per number.
- Forgetting the batch. Every sequence has its own cache, so the total grows with the batch.
- Forgetting the weights. They also need memory, and the cache only gets what they leave free.

### Where this shows up in real systems

Serving systems first load the weights, then split the remaining memory into cache blocks. The number of sequences a server can run at once is set by this split. Long-context models hit this limit first.

### Sources

- [GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints](https://arxiv.org/abs/2305.13245)
- [Efficient Memory Management for LLM Serving with PagedAttention](https://arxiv.org/abs/2309.06180)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

`kv_cache_bytes` multiplies the factors directly. `max_batch` divides the free memory by the size of one full sequence, and `max_seq_len` divides it by the size of one token across the whole batch, both with integer division.
