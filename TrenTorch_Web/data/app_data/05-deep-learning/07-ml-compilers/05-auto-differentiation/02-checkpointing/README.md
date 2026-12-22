---
name: compiler-checkpointing
title: 'Gradient Checkpointing'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

Backpropagation needs the activation of every layer, so a network with `n` layers stores `n` activations, which can be too much for the memory. **Gradient checkpointing** (activation recomputation) stores only a few of them and **recomputes** the rest during the backward pass, trading extra compute for less memory.

The simplest scheme for a chain of `n` layers: keep the output of every `k`-th layer as a **checkpoint** (layers `0, k, 2k, ...`). During the backward pass, handle the network one **segment** (the layers from a checkpoint to the next one) at a time: re-run the forward pass inside the segment from its checkpoint, store that segment's activations, and back-propagate through them.

Implement three functions. The signatures are already in the editor.

- `solve(n, k)` returns a dict with
  - `"checkpoints"`: how many checkpoints are stored, `ceil(n / k)`,
  - `"peak_memory"`: the most activations alive at the same time, `checkpoints + min(k, n)`: all the checkpoints plus one segment of up to `k` activations,
  - `"recomputed"`: how many layer forward evaluations are repeated in the backward pass, `n - checkpoints` (each segment recomputes all its layers except the first, whose input is the checkpoint).
- `best_k(n)` returns the segment length `k` in `1..n` with the **smallest** `peak_memory`. If several `k` tie, return the smallest.
- `slowdown(n, k)` returns the cost of one training step relative to a normal one, if a backward pass costs twice a forward pass: `(n + recomputed + 2 * n) / (n + 2 * n)`.

### Example

For `n = 100`: `solve(100, 10)` is `{"checkpoints": 10, "peak_memory": 20, "recomputed": 90}`. Without checkpointing all `100` activations are stored. `best_k(100)` is `10`.

### Constraints

- `1 <= n <= 10**6`, `1 <= k <= n`. Do not simulate the network.
- `best_k` can try every `k`, but for `n = 10**6` it must still run in well under a second per the tests (use an `O(n)` loop at most).

### Hints

<details>
<summary>Hint 1</summary>

`ceil(n / k)` is `(n + k - 1) // k`.

</details>

<details>
<summary>Hint 2</summary>

`peak_memory` is smallest near `k = sqrt(n)`, but because of the rounding up the exact best has to be found by checking the neighbours, or every `k`.

</details>

## Theory

### The simple version

Reading a long book while keeping bookmarks. With a bookmark in every chapter you never lose your place, but to find a sentence in the middle you reread the chapter from its bookmark. Fewer bookmarks mean less to carry and more rereading.

### Key principles

- With checkpoints every `k` layers the memory is about `n / k + k`, and it is smallest at `k = sqrt(n)`: memory `O(sqrt n)` instead of `O(n)`.
- The price is about **one extra forward pass** (the `recomputed` layers), around 33 % more compute for a typical step.
- Recursive schemes (the `log n` memory version of Chen et al., 2016) trade even more compute for even less memory.
- Frameworks expose it as `torch.utils.checkpoint` and `jax.checkpoint` (`remat`). It is standard when training large transformers.
- A checkpoint should be at a layer whose activation is small (a block boundary), because a segment's inside activations are freed after use.

## Explanation

`solve` computes `c = ceil(n / k)`, the peak `c + min(k, n)` and the recomputation `n - c`. `best_k` tries every `k` from 1 to `n`, keeping the smallest peak and, on ties, the smallest `k` (a strict comparison does this). `slowdown` is the ratio of the step costs, with the forward pass counted as `n`, the backward as `2n`, and the extra forward as `recomputed`.
