---
name: compiler-structured-sparsity
title: 'Structured Sparsity'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

Removing arbitrary weights (unstructured pruning) gives a smaller model but no faster one, because the hardware cannot skip scattered zeros. **Structured sparsity** forces a pattern the hardware understands. The best known is **N:M sparsity**: in **every group of `M` consecutive weights, at most `N` are non-zero**. NVIDIA tensor cores execute 2:4 sparsity (2 of every 4) at about twice the speed.

Implement two functions. The signatures are already in the editor. `w` is a NumPy array and the groups run along its **last axis**, in consecutive blocks of `m`.

- `prune_nm(w, n, m)` returns a new array in which, in every group of `m` weights, only the `n` with the **largest absolute value** are kept and the rest are set to `0`. If two weights in a group have the same absolute value, the one with the **lower index** is kept. Raise `ValueError` if the last axis is not a multiple of `m`.
- `is_nm_sparse(w, n, m)` returns `True` if every group of `m` along the last axis has at most `n` non-zero entries (same `ValueError` rule).

### Example

```python
w = np.array([[0.1, -0.9, 0.4, 0.2, 5.0, 1.0, -1.0, 0.0]])
prune_nm(w, 2, 4)      # [[0.0, -0.9, 0.4, 0.0, 5.0, 1.0, 0.0, 0.0]]
```

In the first group `[0.1, -0.9, 0.4, 0.2]` the two largest magnitudes are `-0.9` and `0.4`. In the second group `[5.0, 1.0, -1.0, 0.0]` the largest is `5.0`, and `1.0` and `-1.0` tie for second place, so the lower index wins and `1.0` stays.

### Constraints

- `1 <= n <= m <= 16`. `w` has 1 to 3 dimensions and up to `10**6` entries. The input is not modified.
- No Python loop over the groups.

### Hints

<details>
<summary>Hint 1</summary>

Reshape to `(-1, m)`. Sorting each row by `-abs` with a **stable** sort puts the largest first and keeps the lower index first among equals: `np.argsort(-np.abs(g), axis=1, kind="stable")`.

</details>

<details>
<summary>Hint 2</summary>

Build a boolean mask of the same shape that is `True` for the first `n` positions of every sorted row, scatter it back with `np.put_along_axis`, and multiply.

</details>

## Theory

### The simple version

A parking lot with a rule: every row of four spaces must have at most two cars. The attendant always knows where to look, so finding a free space is quick. A lot with the same number of cars scattered anywhere takes longer to search.

### Key principles

- The fixed pattern lets the hardware store only the `n` kept values plus a small **index** (2 bits each for 2:4) and skip the zeros: half the memory and up to twice the speed for the multiply.
- 2:4 pruning keeps most of the accuracy of a dense network when it is **fine-tuned** after pruning (it removes 50 % of the weights).
- A bigger `M` gives more freedom (a better accuracy) but no hardware support; `2:4` is what Ampere and later GPUs support.
- Keeping the largest magnitudes in each group is the simplest rule. Better ones use the effect on the loss.
- Block sparsity (whole blocks of zeros) and channel pruning are other structured patterns with coarser granularity.

## Explanation

The weights are reshaped into rows of `m`. A stable argsort of the negated absolute values gives each row's order from the largest to the smallest with ties by the lower index. The first `n` entries of every row are marked as kept, the mask is put back into the original positions, and the result is `w * mask`. `is_nm_sparse` counts the non-zeros per group.
