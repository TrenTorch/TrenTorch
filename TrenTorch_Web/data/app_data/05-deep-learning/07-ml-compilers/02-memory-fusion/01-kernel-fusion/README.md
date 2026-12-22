---
name: compiler-kernel-fusion
title: 'Kernel Fusion'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

A chain of element-wise operations such as `relu(neg(x) + 1)` can be run as separate kernels: each one reads the whole array from memory and writes a whole new array. **Kernel fusion** runs the whole chain in **one pass**: every element is read once, goes through all the operations in registers, and the final result is written once. The arithmetic is the same, but the memory traffic is much smaller.

Operations are unary and element-wise. The supported names are:

| name     | meaning     |
| -------- | ----------- |
| `neg`    | `-x`        |
| `relu`   | `max(x, 0)` |
| `square` | `x * x`     |
| `inc`    | `x + 1`     |
| `half`   | `x / 2`     |

Implement three functions. The signatures are already in the editor.

- `fuse(ops)` returns **one function** `f(x)` for a single number that applies the operations in order (`ops[0]` first). An unknown name raises `ValueError`. An empty list gives the identity.
- `solve(ops, values)` returns a new list with the fused function applied to every value, in one pass over `values`.
- `traffic_bytes(n, num_ops, itemsize, fused)` returns the bytes moved to and from memory for `n` elements. Unfused, every op reads and writes `n` elements: `2 * n * num_ops * itemsize`. Fused, the data is read once and written once: `2 * n * itemsize`. With `num_ops == 0` nothing moves and the answer is `0`.

### Example

```python
f = fuse(["neg", "inc", "relu"])
f(3)          # relu(-3 + 1) = 0
f(-4)         # relu(4 + 1)  = 5
solve(["square", "half"], [2, 4])      # [2.0, 8.0]
traffic_bytes(1000, 3, 4, False)       # 24000
traffic_bytes(1000, 3, 4, True)        # 8000
```

### Constraints

- Up to `10**5` values and 100 ops. Do not build one intermediate list per op.

### Hints

<details>
<summary>Hint 1</summary>

Look the names up in a dictionary of small functions, then apply them in a loop inside **one** function, so each element passes through all of them before the next element starts.

</details>

<details>
<summary>Hint 2</summary>

Check the names when `fuse` is called, not when the function runs, so a typo fails early.

</details>

## Theory

### The simple version

Washing dishes: you can wash every plate, then rinse every plate, then dry every plate (three trips to the cupboard for each), or wash, rinse and dry each plate in one go. The work on each plate is the same, but the walking is not.

### Key principles

- Element-wise kernels do almost no arithmetic per byte, so they are limited by **memory bandwidth**, not by compute. Fewer trips to memory means a faster kernel.
- Fusion removes the intermediate arrays: they live in registers, so they cost no bandwidth and no allocation.
- With `k` fused ops the traffic falls from `2 * k * n` to `2 * n` elements, a `k`-fold saving.
- Fusion is limited by what can be fused: ops that need data from other elements (a reduction, a transpose, a matrix multiply) break the chain, and registers are finite.
- Compilers such as XLA, TorchInductor and TVM fuse automatically; `torch.compile` is largely about this.

## Explanation

`fuse` checks every name against the table of ops and returns a closure that applies them in order to one number. `solve` builds the fused function once and calls it for every value, so each element is processed through the whole chain before the next one. `traffic_bytes` returns `2 * n * itemsize`, multiplied by `num_ops` when the ops are not fused.
