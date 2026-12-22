---
name: dist-model-parallelism
title: 'Model Parallelism'
tags: [distributed]
difficulty: Advanced
---

## Statement

### The problem

When a single weight matrix is too big for one GPU, **tensor (intra-layer) model parallelism** splits the matrix across devices. For a linear layer `y = x @ W` there are two ways to cut `W`:

- **Column parallel:** split the columns of `W` (the output features). Every device gets the whole input `x`, computes its **slice of the output**, and the slices are **concatenated** (an all-gather).
- **Row parallel:** split the rows of `W` (the input features) and split `x` along its columns the same way. Each device computes a **partial sum** of the full output, and the partial sums are **added** (an all-reduce).

Implement three functions. The signatures are already in the editor. `x` has shape `(batch, d_in)` and `W` has shape `(d_in, d_out)`. Split with `np.array_split`, so that parts differ in size by at most one.

- `column_parallel(x, W, parts)` returns `x @ W` computed by splitting `W` into `parts` column blocks and concatenating the results along the last axis.
- `row_parallel(x, W, parts)` returns `x @ W` computed by splitting `W` into `parts` row blocks, and `x` into the matching column blocks, and summing the partial products.
- `comm_bytes(kind, batch, d_out, parts, itemsize)` returns the number of bytes each device has to **receive** for the communication step, as a float:
  - `"column"` (all-gather of the output): `(parts - 1) / parts * batch * d_out * itemsize`,
  - `"row"` (ring all-reduce of the output): `2 * (parts - 1) / parts * batch * d_out * itemsize`.
  - Any other `kind` raises `ValueError`.

Both parallel functions raise `ValueError` if `parts` is larger than the dimension being split.

### Example

```python
x = np.ones((2, 4)); W = np.arange(12.0).reshape(4, 3)
np.allclose(column_parallel(x, W, 3), x @ W)    # True: three devices, one output column each
np.allclose(row_parallel(x, W, 2), x @ W)       # True: two devices, two input rows each
comm_bytes("row", 8, 1024, 4, 2)                # 2 * 3/4 * 8 * 1024 * 2 = 24576.0
```

### Constraints

- `1 <= parts <= 64`. Inputs are not modified.
- The result must equal `x @ W` up to floating point rounding.

### Hints

<details>
<summary>Hint 1</summary>

`np.array_split(W, parts, axis=1)` gives the column blocks and `np.array_split(x, parts, axis=1)` the matching split of `x` for the row version.

</details>

<details>
<summary>Hint 2</summary>

Check `parts > W.shape[1]` (column) or `parts > W.shape[0]` (row) first, since `array_split` would silently make empty blocks.

</details>

## Theory

### The simple version

Two cooks making one huge cake. Either each makes half of the cake from the same recipe (column parallel: the halves are joined at the end), or each handles half of the ingredients and their results are added together (row parallel).

### Key principles

- Megatron-LM pairs the two: the first linear layer of an MLP is **column parallel** (no communication between the layers, because a pointwise activation works on each slice), and the second is **row parallel**, which needs just one all-reduce for the whole block.
- Tensor parallelism needs very fast links (NVLink inside a node) because it communicates in the middle of every layer.
- It saves **memory** (each device holds `1 / parts` of the weights) and parallelises the compute, but the communication volume grows with the batch and sequence length.
- It is combined with data parallelism across nodes, and pipeline parallelism across layers (see the pipeline questions).
- Uneven splits waste time: the slowest, biggest part decides the speed.

## Explanation

`column_parallel` multiplies `x` with each column block of `W` and concatenates the results. `row_parallel` multiplies each column block of `x` with the matching row block of `W` and adds the partial results. `comm_bytes` implements the two traffic formulas: the all-gather moves the missing `(parts - 1) / parts` of the output, and the ring all-reduce moves twice that.
