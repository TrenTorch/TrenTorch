---
name: dist-distributed-checkpoint
title: 'Distributed Checkpointing'
tags: [distributed]
difficulty: Advanced
---

## Statement

### The problem

A big model's state is **sharded**: each worker holds a part of every tensor. A **distributed checkpoint** saves each worker's shard on its own (in parallel, so saving is fast). The hard part is **loading** it again with a **different number of workers**: a model trained on 8 GPUs may have to be resumed on 4, or 16. The shards must be **resharded**.

Treat a tensor as a flat one-dimensional array of `n` numbers. With `world` workers it is cut into `world` contiguous shards whose sizes differ by at most one: the first `n % world` shards have `n // world + 1` elements and the others have `n // world`.

Implement three functions. The signatures are already in the editor.

- `shard_ranges(n, world)` returns the list of `(start, end)` index pairs of the shards (end exclusive). Empty shards, when `world > n`, are `(n, n)`.
- `shard(flat, world)` returns the list of shards (NumPy arrays) of the 1-D array `flat`.
- `solve(shards, new_world)` takes the shards saved by some number of workers and returns the shards for `new_world` workers: the same data, cut again.

### Example

```python
shard_ranges(10, 4)           # [(0, 3), (3, 6), (6, 8), (8, 10)]
flat = np.arange(10)
shards = shard(flat, 4)       # [0 1 2], [3 4 5], [6 7], [8 9]
solve(shards, 3)              # [0 1 2 3], [4 5 6], [7 8 9]
```

### Constraints

- `0 <= n <= 10**6`, `1 <= world, new_world <= 1024`. Shards are 1-D and may be empty. Inputs are not modified.
- The resharded data must contain exactly the original elements in the original order.

### Hints

<details>
<summary>Hint 1</summary>

`base, extra = divmod(n, world)`: shard `i` starts at `i * base + min(i, extra)` and has `base + (1 if i < extra else 0)` elements.

</details>

<details>
<summary>Hint 2</summary>

For `solve`, join the shards with `np.concatenate` and call `shard` again. A real system avoids building the whole tensor on one machine, but the result must be the same.

</details>

## Theory

### The simple version

A library split between several buildings. Moving to a different number of buildings means redistributing the books, but the order on the shelves stays the same, so the catalogue still works.

### Key principles

- Each rank writes **only its own shard**, so the checkpoint time stays about constant as the cluster grows. A single-node checkpoint would funnel everything through one machine.
- Saving the **layout** (shapes, offsets, the number of ranks) together with the data is what makes loading with another number of ranks possible. PyTorch's `torch.distributed.checkpoint` stores exactly this metadata.
- Optimizer state (momentum and variance) is as large as the weights, so it is sharded and saved the same way.
- A good loader reads only the byte ranges it needs from each file, so loading with a new size does not read everything on every rank.
- Writing should be **atomic**: a crash during a save must not destroy the last good checkpoint (write to a temporary name, then rename).

## Explanation

`shard_ranges` computes `base` and `extra` with `divmod`, then each start and end from the formula above. `shard` slices the array with those ranges (as views, or copies). `solve` concatenates the old shards back into the flat array and cuts it with `shard` for the new number of workers.
