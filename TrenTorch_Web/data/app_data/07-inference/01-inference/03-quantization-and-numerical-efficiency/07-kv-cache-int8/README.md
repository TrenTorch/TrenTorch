---
name: lm-kv-cache-int8
title: INT8 KV-Cache Quantization
tags: [quantization, kv-cache, inference]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

At long context the KV cache, not the weights, dominates memory, and every decoding step reads the whole cache from memory. Storing keys and values as 8-bit integers instead of 16-bit floats halves both the memory and the bandwidth. The cache is quantized on write and dequantized on read. A single scale for the whole tensor would be ruined by one outlier, so the standard choice is a **scale per token and per head**: each `(token, head)` vector of length `d` is divided by its own `absmax / 127`, rounded, and stored as `int8` together with that one float scale.

### From theory to code

Implement `quantize_kv` and `dequantize_kv`.

### Constraints

- `kv` has shape `(T, H, d)`. For every `(t, h)` the scale is `max(|kv[t, h, :]|) / 127`, using scale `1.0` where that maximum is zero.
- `quantize_kv(kv)` returns `(q, scale)` where `q = clip(round(kv / scale), -127, 127)` as `np.int8` (use `np.round`, which rounds halves to even) and `scale` has shape `(T, H)`.
- `dequantize_kv(q, scale)` returns `q * scale[..., None]` as float64.

### Hints

<details>
<summary>Hint 1</summary>

`scale[..., None]` broadcasts over the head dimension.

</details>

<details>
<summary>Hint 2</summary>

The per-vector maximum maps exactly to `+-127`, so the largest element is reproduced without error.

</details>

## Theory

### The simple version

During generation, the model keeps a key vector and a value vector for every token, in every attention head. This store is the KV cache. It saves the model from recomputing old tokens, but it grows with the length of the conversation. Keeping each number in 8 bits instead of 16 halves its size.

Imagine weighing parcels with one scale that must handle a truck. A small parcel reads as zero. Now give each parcel a scale suited to its own size. A tiny parcel keeps its precision, and a huge one never overflows. That is the idea behind a scale for each (token, head) vector.

### The formula

$$
s_{t,h} = \frac{\max_i |x_{t,h,i}|}{127}, \qquad q = \text{clip}\big(\text{round}(x / s_{t,h}), -127, 127\big), \qquad \hat x = s_{t,h}\, q
$$

Symbols: $t$ is the token position and $h$ is the head. $i$ runs over the $d$ numbers in one vector. $x$ is an original value. $s_{t,h}$ is the scale for that vector. $q$ is the stored int8 value. The clip keeps $q$ between -127 and 127. The hat on $\hat x$ means "approximate", the value rebuilt from storage.

Each element is off by at most half a step, $s_{t,h}/2$. Since $s_{t,h}$ is the largest value divided by 127, the error is at most $1/254$ of the vector's largest entry.

### Worked example

Take one token, one head, and a vector of three numbers: [0.5, -2.0, 1.27].

1. Scale: the largest absolute value is 2.0, so $s = 2.0 / 127 = 0.015748$.
2. Divide each value by $s$: 0.5 gives 31.75, -2.0 gives -127.0, and 1.27 gives 80.645.
3. Round to whole numbers: 31.75 becomes 32, -127.0 stays -127, and 80.645 becomes 81. These are the stored int8 values.
4. Rebuild: 32 * 0.015748 = 0.50394, -127 * 0.015748 = -2.0, and 81 * 0.015748 = 1.27559.
5. Errors: 0.00394, 0.00000, and 0.00559. Half a step is 0.00787, so every error fits inside the bound.

Memory: take head size d = 128. Stored as 16-bit floats, one (token, head) vector takes 2 * 128 = 256 bytes. Stored as int8 values plus one 4-byte float scale, it takes 128 + 4 = 132 bytes. That is 132 / 256 = 52% of the original size.

### How this is done in practice

Some serving engines offer a lower-precision KV cache as a memory-saving option. Scale size is a tradeoff. One scale per tensor is the cheapest to store but the least accurate. One scale per (token, head) costs a little extra memory for the scales, and it keeps one large value from hurting the rest of the vector.

### Common mistakes

- **Using one scale for the whole cache.** One large value sets the scale and crushes all the small ones.
- **Forgetting to store the scales.** Without them, the int8 values cannot be turned back into real numbers.
- **Rounding by truncation.** `np.round` rounds to the nearest integer, and halves go to the even number. So -63.5 becomes -64. Truncation would give -63.
- **Dividing by zero on an all-zero vector.** The code uses scale 1.0 there.
- **Expecting zero error.** Rounding always leaves an error of up to half a step.

### Where this shows up in real systems

Long-context chat and long-document processing are where the cache can take more memory than the weights. The PagedAttention paper describes how KV cache memory limits how many requests a serving system can hold at once. The LLM.int8() paper found a few very large outlier values that break a simple scale over a whole matrix. It uses finer-grained scales to handle them, which is the same reason per-vector scales are used here.

### Sources

- [Efficient Memory Management for LLM Serving with PagedAttention](https://arxiv.org/abs/2309.06180)
- [LLM.int8()](https://arxiv.org/abs/2208.07339)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

The function is one reduction, one division and one rounding. Storing the scales next to the integers is what makes the cache self-contained, and the error bound in the tests follows directly from rounding to the nearest integer.
