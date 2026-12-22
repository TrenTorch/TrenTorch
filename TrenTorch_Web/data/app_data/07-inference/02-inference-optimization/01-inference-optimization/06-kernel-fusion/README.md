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

Washing, rinsing, drying and polishing a plate by carrying it to a different room for each step, versus doing all four at one sink. The work is the same, but the carrying disappears.

### Key principles

- Element-wise operations are **memory bound**: they do almost no maths per byte, so their time is the time to move the data. Fewer bytes moved means less time, directly.
- Fusion also removes the **launch overhead** of every kernel and the need to store the intermediate tensors, saving memory too.
- `torch.compile`, TorchInductor, XLA, TVM and TensorRT fuse chains like this automatically. FlashAttention is a hand-fused kernel that avoids writing the attention matrix.
- Fusion does not help a compute bound operation such as a large matmul, but it still removes the cost of the element-wise operations after it (for example the bias and activation).

## Explanation

`unfused_bytes` counts a read and a write of the whole tensor for every operation, `fused_bytes` counts one read and one write. `solve` returns both, their difference, the time that difference takes at the given bandwidth, and the ratio of the traffics as the speedup.
