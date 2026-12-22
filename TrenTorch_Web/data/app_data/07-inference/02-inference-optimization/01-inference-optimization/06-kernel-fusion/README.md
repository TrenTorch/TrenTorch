---
name: inf-kernel-fusion-memory-savings
title: Kernel Fusion Memory Savings
tags: ['inf']
difficulty: Intermediate
---

## Statement

### The problem

Running a chain of element-wise operations (for example `add bias`, `GELU`, `scale`, `dropout`) one kernel at a time makes every kernel **read** its input tensor from GPU memory and **write** its output back. **Fusing** the chain into one kernel reads the input once, keeps the intermediate values in registers, and writes only the final result.

For a tensor of `n_elems` elements of `itemsize` bytes and a chain of `ops` unary element-wise operations:

- **Unfused:** every operation reads and writes the tensor, `ops * 2 * n_elems * itemsize` bytes.
- **Fused:** one read and one write, `2 * n_elems * itemsize` bytes.

Implement three functions. The signatures are already in the editor.

- `unfused_bytes(n_elems, ops, itemsize)` and `fused_bytes(n_elems, itemsize)` return the traffic in bytes.
- `solve(n_elems, ops, itemsize, bandwidth)` returns a dict with `"unfused_bytes"`, `"fused_bytes"`, `"saved_bytes"` (the difference), `"time_saved"` (`saved_bytes / bandwidth`, seconds) and `"speedup"` (`unfused_bytes / fused_bytes`, valid for memory-bound chains).

### Example

```python
solve(1_000_000, 4, 4, 1e12)
# {"unfused_bytes": 32_000_000, "fused_bytes": 8_000_000, "saved_bytes": 24_000_000,
#  "time_saved": 2.4e-05, "speedup": 4.0}
```

A chain of one operation has nothing to fuse: `saved_bytes` is `0` and `speedup` is `1.0`.

### Constraints

- `n_elems >= 1`, `ops >= 1`, `itemsize >= 1`, `bandwidth > 0`. The byte counts are integers.

### Hints

<details>
<summary>Hint 1</summary>

The speedup of a fused memory-bound chain is exactly the number of operations: the saved traffic is `(ops - 1) / ops` of the original.

</details>

<details>
<summary>Hint 2</summary>

Use integer arithmetic for the byte counts and a float division only for the time and the speedup.

</details>

## Theory

### The simple version

Imagine washing, rinsing, drying and polishing a plate. You could carry the plate to a different room for each step, or do all four at one sink. The work is the same, but the carrying disappears when you use one sink. A GPU kernel works the same way: every separate kernel carries its data to memory and back.

### Key principles

Take a chain of `ops` element-wise operations on `n_elems` numbers, each `itemsize` bytes.

- **Unfused:** each operation reads the whole tensor and writes it back. The traffic is $\text{ops} \cdot 2 \cdot \text{n\_elems} \cdot \text{itemsize}$ bytes.
- **Fused:** the chain reads the input once, keeps the intermediate values in registers, and writes the result once. The traffic is $2 \cdot \text{n\_elems} \cdot \text{itemsize}$ bytes.

An element-wise operation does almost no maths per byte, so it is **memory bound**. Its time is its traffic divided by the bandwidth. Fewer bytes means less time, directly. The speedup of a fused memory bound chain is

$$\text{speedup} = \frac{\text{unfused}}{\text{fused}} = \text{ops}$$

so the saved traffic is $(\text{ops} - 1) / \text{ops}$ of the original.

Practical rules:

- Fusion also removes the launch overhead of every kernel, and the memory needed for the intermediate tensors.
- `torch.compile`, TorchInductor, XLA, TVM and TensorRT fuse chains like this, often automatically. FlashAttention is a hand-written fused kernel that avoids writing the full attention matrix to memory.
- Fusion does not make a large matmul faster, because that is compute bound. It still removes the cost of the element-wise operations after it, such as the bias and the activation.

### Worked example

Take 1,000,000 elements, 4 operations, fp32 (`itemsize` = 4), and a bandwidth of $10^{12}$ bytes per second.

- Unfused: $4 \cdot 2 \cdot 1{,}000{,}000 \cdot 4 = 32{,}000{,}000$ bytes.
- Fused: $2 \cdot 1{,}000{,}000 \cdot 4 = 8{,}000{,}000$ bytes.
- Saved: $32{,}000{,}000 - 8{,}000{,}000 = 24{,}000{,}000$ bytes.
- Time saved: $24 \times 10^{6} / 10^{12} = 0.000024$ s, which is 24 microseconds.
- Speedup: $32{,}000{,}000 / 8{,}000{,}000 = 4$, equal to the number of operations.

With one operation there is nothing to fuse. The saved bytes are 0 and the speedup is 1.

### Common mistakes

- Expecting fusion to speed up a large matmul. The matmul is compute bound, so fusion targets the element-wise operations around it.
- Forgetting the write. Each unfused operation writes its output as well as reading its input, which is half of the traffic.
- Treating the speedup as a promise. The formula assumes every step is memory bound and that the data does not already sit in a fast on-chip cache.
- Applying the formula to operations of different sizes. It assumes every operation reads and writes a tensor of the same size.

### Where this shows up in real systems

Attention is the best-known case. FlashAttention computes attention in blocks, so the large attention matrix never has to be written to and read from GPU memory. The same idea, applied to smaller chains, is what fusing compilers do.

### Sources

- [FlashAttention](https://arxiv.org/abs/2205.14135)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

`unfused_bytes` counts a read and a write of the whole tensor for every operation, `fused_bytes` counts one read and one write. `solve` returns both, their difference, the time that difference takes at the given bandwidth, and the ratio of the traffics as the speedup.
