---
name: perf-memory-optimization
title: 'Memory Optimization'
tags: [performance]
difficulty: Advanced
---

## Statement

### The problem

The memory a training or inference job needs at its **peak** is decided by how long each tensor stays **alive**. Freeing a tensor as soon as its last use is over lowers the peak, and a different order of the operations can lower it further.

A program is a list of operations. Operation `i` is `(name, output_size, inputs)`: it creates a tensor called `name` of `output_size` bytes, and reads the tensors listed in `inputs`. Operations run in the given order, one at a time. Tensors named in `inputs` that were never produced are **external inputs**, are not counted, and need no memory here.

Rules for the memory:

- The output of operation `i` is allocated when the operation starts, and the inputs are still alive then, so the peak **during** the operation includes both.
- A tensor is freed **right after** the last operation that reads it ends. A tensor that nothing reads is freed right after the operation that makes it.
- The tensors in the list `keep` are never freed.

Implement two functions. The signatures are already in the editor.

- `solve(ops, keep=())` returns the **peak memory** in bytes over the whole run.
- `liveness(ops)` returns a dict `name -> (first, last)`: the index of the operation that produces the tensor, and the index of the last operation that reads it (the production index itself if nothing reads it).

### Example

```python
ops = [("a", 10, []), ("b", 20, ["a"]), ("c", 5, ["b"])]
solve(ops)              # a(10) + b(20) = 30 while b is made; then b(20) + c(5) = 25 -> 30
solve(ops, keep=["a"])  # a stays: a(10) + b(20) = 30, then a + b + c = 35 -> 35
liveness(ops)           # {"a": (0, 1), "b": (1, 2), "c": (2, 2)}
```

### Constraints

- Up to 10 000 operations. Names are unique. Sizes are non-negative integers.

### Hints

<details>
<summary>Hint 1</summary>

First compute `liveness`. Then walk through the operations with a running `current` value: add the output size, record the peak, then subtract the tensors whose last use is this operation (unless in `keep`).

</details>

<details>
<summary>Hint 2</summary>

A tensor whose `last` equals its own producing index (never read) is freed after that same step, so it counts toward the peak at that step but not later.

</details>

## Theory

### The simple version

A workbench: you need all the parts of the step you are working on, but once a part is fitted and nothing else needs it, you can sweep it away. A tidy worker needs a smaller table.

### Key principles

- The memory peak happens where many tensors are alive at once. In training, activations needed for the backward pass stay alive for the whole forward pass, which is why they dominate the memory.
- Ways to lower the peak: free early (reference counting does this in PyTorch), **reorder** operations, **recompute** instead of storing (activation checkpointing), use lower precision, in-place operations, and offload to CPU memory.
- The peak, not the total, decides if a model fits on a GPU: the sum of all tensors can be far larger than the peak.
- Memory fragmentation adds to the peak in real allocators; this model ignores it.
- `torch.cuda.max_memory_allocated()` reports the measured peak.

## Explanation

`liveness` records, for every tensor, the index where it is produced and the last index where it is read. `solve` walks through the operations: it adds the new output (so the inputs are still counted), updates the peak, then frees every tensor whose last use is the current operation, except those in `keep`.
