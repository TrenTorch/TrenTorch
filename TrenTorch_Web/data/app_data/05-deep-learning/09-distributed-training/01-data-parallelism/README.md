---
name: dist-data-parallelism
title: 'Data Parallelism'
tags: [distributed]
difficulty: Advanced
---

## Statement

### The problem

In data parallel training every worker (rank) must see a **different part** of the dataset in each epoch, and all ranks must do the **same number of steps**, otherwise the ranks that finish early wait for ever in the gradient all-reduce. PyTorch's `DistributedSampler` does this by giving rank `r` every `world_size`-th index starting at `r`.

Implement two functions. The signatures are already in the editor.

- `shard_indices(n, world_size, rank, drop_last=False)` returns the list of dataset indices for one rank, from a dataset of `n` items numbered `0 .. n-1` (no shuffling):
  - With `drop_last=False`, every rank gets `ceil(n / world_size)` items. To make that possible the index list `0 .. n-1` is **padded** by repeating it from the start (cyclically) until it has `ceil(n / world_size) * world_size` entries.
  - With `drop_last=True`, the list is cut to `(n // world_size) * world_size` entries instead.
  - In both cases rank `r` takes entries `r, r + world_size, r + 2 * world_size, ...` of that list.
  - Raise `ValueError` if `rank` is not in `0 .. world_size - 1`.
- `solve(n, world_size, drop_last=False)` returns the list with the shard of every rank.

### Example

`n = 10`, `world_size = 4`: `ceil(10 / 4) = 3` items per rank, so the list is padded to 12 entries: `0 1 2 3 4 5 6 7 8 9 0 1`.

```python
shard_indices(10, 4, 0)    # [0, 4, 8]
shard_indices(10, 4, 2)    # [2, 6, 0]
solve(10, 4, drop_last=True)   # [[0, 4], [1, 5], [2, 6], [3, 7]]
```

### Constraints

- `0 <= n <= 10**6`, `1 <= world_size <= 1024`. For `n = 0` every shard is empty.
- When `n < world_size` the list is repeated more than once (`solve(2, 5)` is `[[0], [1], [0], [1], [0]]`).

### Hints

<details>
<summary>Hint 1</summary>

Build `indices = list(range(n))`, then `(indices * reps)[:total]` pads cyclically: `reps = ceil(total / n)`.

</details>

<details>
<summary>Hint 2</summary>

The stride slice `padded[rank::world_size]` is the whole shard.

</details>

## Theory

### The simple version

Dealing a deck of cards to players one card at a time. Everyone gets a different set of cards, and if the deck does not divide evenly, you either add a few extra cards from the top of the deck (padding) or remove the leftover (drop last).

### Key principles

- Equal shard sizes keep all ranks in **lock step**: each rank runs the same number of batches, so all-reduce calls match up.
- Interleaving (`rank::world_size`) gives every rank a similar mix, which matters when the data is ordered.
- Padding repeats a few samples, which is harmless for training. `drop_last` loses a few samples, which are different in every epoch if the data is shuffled.
- A real sampler shuffles with a seed shared by all ranks and changes the seed every epoch (`set_epoch`), so the ranks agree on the permutation.
- The effective batch size is `per-rank batch * world_size`; the learning rate is often scaled with it.

## Explanation

`shard_indices` validates the rank, computes the total length for the chosen mode, builds the (padded or cut) list and returns the strided slice for the rank. `solve` calls it for every rank.
