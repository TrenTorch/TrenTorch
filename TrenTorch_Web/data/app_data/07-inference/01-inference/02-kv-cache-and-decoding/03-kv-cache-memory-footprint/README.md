---
name: inf-kv-memory-footprint
title: 'KV Cache Memory Footprint Across Attention Variants'
tags: [inference, kv-cache, memory, capacity-planning]
difficulty: Beginner
---

## Statement

### The problem, from first principles

`[02-autoregressive-decoding-kv-cache]` built a cache that grows one row per generated token. Every real serving deployment needs to know, ahead of time, how much GPU memory that cache will actually consume; this is the calculation every serving-capacity plan starts from. Compute the KV cache memory footprint (in bytes) for a batch of sequences, given model shape parameters and which attention variant (MHA, MQA, or GQA) is in use.

### From theory to code

```
kv_heads = n_heads (MHA)  |  1 (MQA)  |  n_kv_heads (GQA)
bytes_per_token = 2 * n_layers * kv_heads * d_head * bytes_per_element
total_bytes = batch_size * seq_len * bytes_per_token
```

### Constraints

- `variant` is one of `'mha'`, `'mqa'`, `'gqa'`; for `'mha'` effective `kv_heads = n_heads`, for `'mqa'` it's `1`, for `'gqa'` it's the given `n_kv_heads`.
- Account for K and V separately (factor of 2).
- Multiply across `n_layers`, `seq_len`, and `batch_size`.
- Return total bytes, and also bytes-per-token-per-layer for reference.

### Hints

<details>
<summary>Hint: A pure product, no loops needed</summary>

The formula is a pure product of six numbers; no loops or matrices needed, just get the variant-to-`kv_heads` mapping right. Always include the factor of 2 for storing both K and V, not just one of them.

</details>

## Theory

### The simple version

A language model writes one token at a time. For each new token, it needs the attention keys (K) and values (V) of every earlier token. It saves them in a store called the KV cache, so it does not have to recompute them at every step. The cache takes GPU memory, and it grows with every token. Before you serve a model, you need to know how large the cache will get.

Every transformer layer keeps its own store. For one token in one layer, K holds `kv_heads * d_head` numbers, and V holds the same amount. So one token costs `2 * kv_heads * d_head` numbers per layer. Here `d_head` is the size of one attention head, and `kv_heads` is how many K/V heads the layer has. To get the total, multiply by the number of layers, the bytes per number, the number of tokens, and the number of sequences in the batch.

### The formula

Here `n_layers` is the number of transformer layers, `seq_len` is the number of tokens in each sequence, and `batch_size` is how many sequences run together. `bytes_per_element` is in bytes: 2 for fp16 or bf16, 4 for fp32, and 1 for int8. The factor 2 is there because the GPU stores both K and V.

The attention type sets `kv_heads`. In MHA (multi-head attention) each query head has its own K and V head. In MQA (multi-query attention) all query heads share one K/V head. In GQA (grouped-query attention) groups of query heads share a smaller set of K/V heads.

$$
\text{kv\_heads} = \begin{cases} n_{\text{heads}} & \text{MHA} \\ 1 & \text{MQA} \\ n_{\text{kv\_heads}} & \text{GQA} \end{cases}
$$

$$
\text{bytes\_per\_token\_per\_layer} = 2 \cdot \text{kv\_heads} \cdot d_{\text{head}} \cdot \text{bytes\_per\_element}
$$

$$
\text{total\_bytes} = \text{batch\_size} \cdot \text{seq\_len} \cdot n_{\text{layers}} \cdot \text{bytes\_per\_token\_per\_layer}
$$

This is why `[../01-attention-mechanisms/03-multi-query-attention]` and `[../01-attention-mechanisms/04-grouped-query-attention]` matter in practice. Cutting `kv_heads` from `n_heads` down to a smaller `n_kv_heads` (GQA) or to `1` (MQA) shrinks the cache by the same factor. A cache that is 4 times smaller leaves room for roughly 4 times the batch size or the context length on the same GPU, all else equal.

### Worked example

Model: 32 layers, 32 query heads, `d_head = 128`, fp16 (2 bytes per number), one sequence of 2,048 tokens (`batch_size = 1`). One MiB is 1,048,576 bytes.

MHA, with `kv_heads = 32`:
- Per token, per layer: 2 * 32 * 128 * 2 = 16,384 bytes.
- Per token, all 32 layers: 16,384 * 32 = 524,288 bytes.
- Total: 524,288 * 2,048 = 1,073,741,824 bytes, which is 1,024 MiB (1 GiB).

GQA, with `n_kv_heads = 8`:
- Per token, per layer: 2 * 8 * 128 * 2 = 4,096 bytes.
- Per token, all layers: 4,096 * 32 = 131,072 bytes.
- Total: 131,072 * 2,048 = 268,435,456 bytes, which is 256 MiB. That is 4 times smaller than MHA.

MQA, with `kv_heads = 1`:
- Total: 2 * 1 * 128 * 2 * 32 * 2,048 = 33,554,432 bytes, which is 32 MiB.

### How PyTorch actually implements this

This is plain integer arithmetic with no tensor operations, so the same function works with NumPy or PyTorch. vLLM's `gpu_memory_utilization` setting follows the same budget idea. The KV cache gets the GPU memory left after the model weights are loaded.

### Common mistakes

- Leaving out the factor 2. K and V are both stored.
- Mixing bits and bytes. `bytes_per_element` counts bytes, so fp16 is 2, not 16.
- Forgetting `n_layers`. Every layer has its own cache.
- Forgetting the batch. Each sequence in the batch keeps its own cache.
- Using `n_heads` for GQA. Query heads do not change the cache size. Only the K/V heads do.

### Where this shows up in real systems

Capacity planning starts here. Divide the GPU memory left after the weights by `bytes_per_token` to get the number of tokens the cache can hold.

### Sources

- [Fast Transformer Decoding: One Write-Head is All You Need](https://arxiv.org/abs/1911.02150)
- [GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints](https://arxiv.org/abs/2305.13245)
- [Efficiently Scaling Transformer Inference](https://arxiv.org/abs/2211.05102)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

The mapping from attention variant to `kv_heads` is the only place the three variants differ; once `kv_heads` is fixed, the byte count is just the product of every dimension the cache spans (layers × heads × head-dim × elements × tokens × batch) times 2 for storing both K and V. Because the formula is linear in `kv_heads`, halving `kv_heads` (e.g. GQA with `n_kv_heads = n_heads / 2`) exactly halves the cache size; this direct proportionality is what makes "how many KV heads" a clean, predictable dial for trading model quality against serving capacity, unlike most other memory-saving techniques which have more complicated, non-linear trade-off curves.
