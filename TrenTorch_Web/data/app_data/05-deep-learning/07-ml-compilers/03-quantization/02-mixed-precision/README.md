---
name: compiler-mixed-precision
title: 'Mixed Precision'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

A mixed-precision compiler decides **per operation** whether it runs in `fp16` (fast, small) or must stay in `fp32` (for accuracy). Operations that add up many numbers, take exponentials or logs, or normalise are sensitive to the short `fp16` range and precision, so they stay in `fp32`. Every time two neighbouring operations use different types, the compiler has to insert a **cast** (a conversion kernel), which costs time.

Implement four functions. The signatures are already in the editor. `FP32_OPS` is given in the starter: `{"softmax", "layernorm", "exp", "log", "sum", "loss"}`.

- `assign(ops, fp32_ops=FP32_OPS)` returns a list with `"fp32"` for every op whose name is in `fp32_ops` and `"fp16"` for all the others.
- `count_casts(dtypes, input_dtype="fp32")` returns how many casts are needed: one for each place where the type changes, **starting with the model input**, which has type `input_dtype`. (A cast to the first op counts if its type differs from `input_dtype`.)
- `memory(sizes, dtypes)` returns the total bytes of the activations: for op `i`, `sizes[i]` elements at 2 bytes (`fp16`) or 4 bytes (`fp32`).
- `solve(ops, sizes=None)` returns a dict with `"dtypes"`, `"casts"` and `"fp16_fraction"` (the fraction of ops in `fp16`, `0.0` for an empty list). With `sizes` it also has `"bytes"`.

### Example

```python
ops = ["matmul", "relu", "softmax", "matmul", "sum"]
assign(ops)                 # ["fp16", "fp16", "fp32", "fp16", "fp32"]
count_casts(assign(ops))    # 4: fp32->fp16, fp16->fp32, fp32->fp16, fp16->fp32
memory([10, 10, 10, 10, 10], assign(ops))   # 140: three fp16 ops (60 bytes) and two fp32 ops (80 bytes)
```

### Constraints

- `ops` is a list of names (0 to 1000 entries). `sizes` has the same length as `ops`.
- `dtypes` contains only `"fp16"` and `"fp32"`.

### Hints

<details>
<summary>Hint 1</summary>

Casts are changes between **neighbours**, so scan the list with the previous type starting at `input_dtype`.

</details>

<details>
<summary>Hint 2</summary>

Several `fp32` ops in a row cost no extra casts, so a compiler may keep a few cheap `fp16` ops in `fp32` just to avoid two casts. That is a later optimisation: here you only count.

</details>

## Theory

### The simple version

Two workshops that use different units, inches and centimetres. Each time a part moves from one to the other it must be converted and checked. A good plant layout keeps parts in one workshop for as long as possible.

### Key principles

- Matmuls and convolutions are the bulk of the compute and run well in `fp16` on tensor cores. Softmax, normalisation, reductions and losses need `fp32` accumulation to stay accurate.
- **Autocast** in PyTorch uses exactly such an allow-list and a deny-list.
- A cast is a memory-bound kernel (read and write the whole tensor), so too many casts erase the benefit. Fusing a cast into its neighbour removes it.
- `fp16` activations halve the memory, which also allows larger batches.
- `bfloat16` has the range of `fp32`, so fewer ops need to stay in `fp32`.

## Explanation

`assign` is a membership test per op. `count_casts` keeps the previous dtype (starting with `input_dtype`) and counts the positions where the current dtype differs. `memory` adds `size * (2 or 4)` per op. `solve` combines the three and computes the fraction of `fp16` ops.
