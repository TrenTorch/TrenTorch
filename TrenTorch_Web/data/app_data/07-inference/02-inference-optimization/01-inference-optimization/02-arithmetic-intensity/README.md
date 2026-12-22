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

Think of cooking. A recipe that needs an hour of work per shopping bag is limited by your hands. A recipe that needs only a minute of work per bag is limited by how fast you can carry the bags in. Arithmetic intensity asks the same question about a GPU kernel: how much work does it do for each byte it has to carry from memory?

### Key principles

Arithmetic intensity is the number of floating point operations (FLOPs) divided by the number of bytes moved:

$$I = \frac{\text{flops}}{\text{bytes}}$$

Compare it with the ridge point of the chip, which is `peak_flops / bandwidth`. At or above the ridge the kernel is **compute bound**. Below it, the kernel is **memory bound**. The solution uses exactly this rule: `solve(intensity, ridge)` returns `"compute"` when `intensity >= ridge`.

For a matrix multiply `(M x K) @ (K x N)`, each output number is a sum of `K` products. One product plus one sum is 2 FLOPs, so the total work is $2MNK$. The three matrices are each moved once. The bytes are $(MK + KN + MN)$ times `itemsize`, the size of one number in bytes (2 for fp16, 4 for fp32). So

$$I_{\text{GEMM}} = \frac{2MNK}{(MK + KN + MN) \cdot \text{itemsize}}$$

An element-wise operation does `flops_per_elem` FLOPs on each element. It reads `inputs` tensors and writes one, so it moves $(\text{inputs} + 1) \cdot \text{itemsize}$ bytes per element:

$$I_{\text{elem}} = \frac{\text{flops\_per\_elem}}{(\text{inputs} + 1) \cdot \text{itemsize}}$$

Practical rules:

- Matrix multiplies reuse every number many times, so their intensity grows with the matrix size. Large-batch inference and training are compute bound.
- With batch size 1, the decode step of an LLM is a matrix-vector product. Each weight is used once, so the intensity is about 1 and the layer is memory bound. Batching raises it.
- Element-wise operations do a few FLOPs per element but move several bytes. They sit far below the ridge and are always memory bound.
- A smaller `itemsize` (lower precision) raises the intensity, because the same work moves fewer bytes.

### Worked example

Take a weight matrix with $N = K = 4096$ in fp16, so `itemsize` = 2. A chip with `peak_flops` = $312 \times 10^{12}$ and `bandwidth` = $2 \times 10^{12}$ has a ridge point of $312 / 2 = 156$ FLOP per byte. Now change $M$, the number of rows in the batch.

- $M = 1$. FLOPs: $2 \cdot 1 \cdot 4096 \cdot 4096 = 33{,}554{,}432$. Bytes: $(4096 + 16{,}777{,}216 + 4096) \cdot 2 = 33{,}570{,}816$. Intensity: $33{,}554{,}432 / 33{,}570{,}816 = 0.9995$. This is below 156, so it is memory bound.
- $M = 64$. FLOPs: $2 \cdot 64 \cdot 4096 \cdot 4096 = 2{,}147{,}483{,}648$. Bytes: $(262{,}144 + 16{,}777{,}216 + 262{,}144) \cdot 2 = 34{,}603{,}008$. Intensity: $62.06$. Still memory bound.
- $M = 256$. FLOPs: $8{,}589{,}934{,}592$. Bytes: $37{,}748{,}736$. Intensity: $227.6$. This is above 156, so it is compute bound.

Element-wise case from the statement: `elementwise_intensity(1, 4, 1)` is 1 FLOP per element, fp32, one input. The bytes are $(1 + 1) \cdot 4 = 8$, so the intensity is $1 / 8 = 0.125$.

### Common mistakes

- Counting one FLOP per multiply-add. A multiply and an add are two FLOPs, which is why the formula has the factor 2.
- Using the wrong `itemsize`. For $M = 64$, fp32 instead of fp16 halves the intensity to 31.03.
- Forgetting that the bytes include all three matrices, not only the weights. The input and output also move.
- Assuming a large model is always compute bound. The intensity depends on the matrix shape and the batch size, not only on the model size.

### Where this shows up in real systems

Serving systems raise the batch size so that a decode step moves from the memory bound side toward the ridge. Quantization does something similar by lowering `itemsize`. The papers and the CUDA course chapter below cover these ideas for LLM inference.

### Sources

- [Roofline: An Insightful Visual Performance Model](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.pdf)
- [Efficiently Scaling Transformer Inference](https://arxiv.org/abs/2211.05102)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

`gemm_intensity` divides `2*M*N*K` by the bytes of the three matrices. `elementwise_intensity` divides the FLOPs per element by the bytes per element. `solve` compares the intensity with the ridge point.
