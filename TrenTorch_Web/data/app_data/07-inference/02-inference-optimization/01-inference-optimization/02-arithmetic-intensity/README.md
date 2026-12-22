---
name: inf-arithmetic-intensity-bottleneck
title: Arithmetic Intensity & Bottleneck
tags: ['inf']
difficulty: Beginner
---

## Statement

### The problem

**Arithmetic intensity** is the number of operations a kernel does per byte it moves: `flops / bytes`. Compared with the hardware's **ridge point** (peak FLOP/s divided by bandwidth) it tells whether the kernel is **compute bound** (intensity at or above the ridge) or **memory bound** (below it).

Implement three functions. The signatures are already in the editor.

- `gemm_intensity(M, N, K, itemsize)` returns the intensity of the matrix multiply `(M x K) @ (K x N)`: it does `2 * M * N * K` FLOPs and moves each of the three matrices once, `(M*K + K*N + M*N) * itemsize` bytes.
- `elementwise_intensity(flops_per_elem, itemsize, inputs=1)` returns the intensity of an element-wise operation that reads `inputs` tensors and writes one: `flops_per_elem / ((inputs + 1) * itemsize)`.
- `solve(intensity, ridge)` returns `"compute"` if `intensity >= ridge`, else `"memory"`.

### Example

```python
gemm_intensity(4096, 4096, 4096, 2)    # 4096 / 3 = 1365.3: a big matmul does a lot per byte
gemm_intensity(1, 4096, 4096, 2)       # about 1.0: one row (batch 1) barely reuses the weights
elementwise_intensity(1, 4, 1)         # 1 / 8 = 0.125
solve(1365.3, 156)                     # "compute"
solve(1.0, 156)                        # "memory"
```

### Constraints

- All sizes are positive integers, `itemsize` in bytes (2 for fp16, 4 for fp32). Return plain floats.

### Hints

<details>
<summary>Hint 1</summary>

For a square matmul of side `n` the intensity is `n / (3 * itemsize / 2)`: it grows with the size, because the work grows like `n^3` and the data like `n^2`.

</details>

<details>
<summary>Hint 2</summary>

An element-wise op reads `inputs` tensors and writes one, so it moves `(inputs + 1) * itemsize` bytes per element.

</details>

## Theory

### The simple version

Cooking: a recipe that needs an hour of work per shopping bag is limited by your hands. A recipe that needs only a minute of work per bag is limited by how fast you can carry the bags in.

### Key principles

- Matrix multiplies reuse every number many times, so their intensity grows with the matrix size. That is why large-batch inference and training are compute bound.
- With batch size 1 (the decode step of an LLM) the matmul becomes a matrix-vector product: each weight is used once, so the intensity is about 1 and it is **memory bound**. Batching raises it.
- Element-wise operations do a handful of FLOPs per element but move several bytes, so their intensity is far below the ridge: they are always memory bound.
- Lower precision (a smaller `itemsize`) raises the intensity, because the same work moves fewer bytes.

## Explanation

`gemm_intensity` divides `2*M*N*K` by the bytes of the three matrices. `elementwise_intensity` divides the FLOPs per element by the bytes per element. `solve` compares the intensity with the ridge point.
