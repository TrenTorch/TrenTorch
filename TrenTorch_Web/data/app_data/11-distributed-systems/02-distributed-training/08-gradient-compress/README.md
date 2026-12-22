---
name: dist-gradient-compression
title: Gradient Compression
tags: ['dist']
difficulty: Intermediate
---

## Statement

### The problem

In data parallel training, workers exchange a gradient as large as the model after every step, and the network is often the bottleneck. **Gradient compression** sends fewer bits: either each number with a few bits (**quantization**) or only the biggest entries (**sparsification**).

Implement three functions. The signatures are already in the editor. `grad` is a 1-D NumPy array of floats.

- `quantize(grad, bits)` uses **symmetric uniform quantization** with `levels = 2 ** (bits - 1) - 1`. The `scale` is `max(abs(grad)) / levels`, or `1.0` if the gradient is all zeros. The integers are `q = np.rint(grad / scale)` (round half to even), converted to an integer array. Return `(q, scale)`.
- `dequantize(q, scale)` returns `q * scale` as a float array.
- `top_k(grad, k)` keeps the `k` entries with the largest absolute value. It returns `(indices, values)`: the indices in **increasing order** and the matching values. When two entries have the same absolute value, the one with the **lower index** is kept first. For `k = 0` both are empty; for `k >= len(grad)` everything is kept.

### Example

```python
g = np.array([0.5, -1.0, 0.25, 0.0])
q, scale = quantize(g, bits=4)     # levels = 7, scale = 1/7
q                                   # [4, -7, 2, 0]
dequantize(q, scale)                # [0.571, -1.0, 0.286, 0.0]  (close to g)
top_k(g, 2)                         # indices [0, 1], values [0.5, -1.0]
```

### Constraints

- `2 <= bits <= 8`, `0 <= k`. The gradient has 1 to `10**6` entries.
- The input is not modified. Do not use a Python loop over the entries.

### Hints

<details>
<summary>Hint 1</summary>

The biggest entry always maps to exactly `+-levels`, so the quantization error of every entry is at most `scale / 2`.

</details>

<details>
<summary>Hint 2</summary>

`np.argsort(-np.abs(grad), kind="stable")` sorts by size and keeps the original order for ties (stable). Take the first `k`, then sort the chosen indices.

</details>

## Theory

### The simple version

Sending a photo over a slow line: you can shrink every pixel to fewer colours (quantization) or send only the bright parts and drop the rest (sparsification). The picture is a little worse, but it arrives much sooner.

### Key principles

- **Quantization** to 8 bits is 4 x smaller than `float32`; 1-bit and ternary schemes (signSGD, TernGrad) are much smaller still. The error per entry is bounded by half a step.
- **Top-k sparsification** sends `k` values plus their indices. Most gradient entries are small, so a small `k` carries most of the signal.
- Compression is **lossy**. In practice the part that was not sent is kept in a local buffer and added to the next gradient (**error feedback**), which keeps the training convergent.
- Compression pays off only when the network is the bottleneck. On fast links (NVLink, InfiniBand) the extra compute is not worth it.
- Quantized values from different workers cannot just be added as integers unless they share the same scale; real systems agree on a scale first or dequantize before summing.

## Explanation

`quantize` computes `levels` and the `scale`, divides the gradient by the scale, rounds with `np.rint` and casts to integers. `dequantize` multiplies back. `top_k` sorts the indices by decreasing absolute value with a stable sort (so ties keep the lower index first), takes the first `k`, and sorts them into increasing order before reading the values.
