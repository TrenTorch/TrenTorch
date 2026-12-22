---
name: compiler-pruning
title: 'Pruning'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

Removing 90 % of the weights in one step usually breaks a network. **Gradual (iterative) pruning** removes them in several rounds with training in between, so the network can adapt. A popular schedule (Zhu and Gupta, 2017) prunes quickly at first and slowly at the end:

`sparsity(t) = final + (initial - final) * (1 - t / T) ** 3`

for round `t = 0 .. T`, from `initial` at `t = 0` to `final` at `t = T`.

Implement two functions. The signatures are already in the editor.

- `sparsity_at(step, total_steps, final, initial=0.0)` returns the formula above, with `step` clamped to `0 .. total_steps`.
- `solve(w, final, steps)` prunes `w` (a NumPy array) in `steps` rounds. In round `t = 1 .. steps`, remove the globally smallest-magnitude weights until the number of zeros is `k_t = int(sparsity_at(t, steps, final) * w.size + 1e-9)` (ties: lower flat index first; weights already zero count as removed). Return `(pruned, zero_counts)`: the final array and the list of `k_t` values, one per round.

In this simplified version no training happens between rounds, so each round removes the weights with the smallest magnitude in the **current** array: the already pruned zeros first, then the smallest remaining ones.

### Example

For `final = 0.9`, `steps = 3` on 100 weights the targets are `0.633`, `0.867` and `0.9`, so the zero counts are `[63, 86, 90]`.

```python
sparsity_at(0, 3, 0.9)      # 0.0
sparsity_at(3, 3, 0.9)      # 0.9
sparsity_at(1, 3, 0.9)      # 0.9 * (1 - (2/3) ** 3) = 0.6333...
```

### Constraints

- `0 <= final <= 1`, `1 <= steps <= 100`, `w` has up to `10**6` entries. The input is not modified.
- The final array must be the same as one-shot magnitude pruning to `final`.

### Hints

<details>
<summary>Hint 1</summary>

Because pruned weights are zero and have the smallest magnitude, each round is the same as "keep the `size - k_t` largest weights of the **original** array", so you can reuse one stable ordering of the original magnitudes.

</details>

<details>
<summary>Hint 2</summary>

Do the rounds on the current array anyway if it is clearer: one stable argsort of `np.abs(current).ravel()` per round and zero the first `k_t`.

</details>

## Theory

### The simple version

Slimming down: losing a few kilos a month while staying active lets the body adapt, whereas a crash diet in a week does damage. The cubic schedule is "lose weight quickly while it is easy, then slow down".

### Key principles

- The cubic schedule removes most weights early, when the network has the most redundant ones, and gives the last rounds a gentle pace.
- Between rounds the remaining weights are **fine-tuned**, so the network recovers. Without that step, as in this exercise, the schedule only controls how many weights are removed per round.
- Once removed, a weight stays removed (a **fixed mask**), unless the method allows regrowth (RigL, SET).
- Different schedules exist: linear, exponential, one-shot. The final sparsity and the total training budget matter most.
- Sparse models at 90 % sparsity can match dense accuracy for some networks, which is why pruning is part of efficient inference.

## Explanation

`sparsity_at` clamps the step and evaluates the cubic formula. `solve` loops over the rounds, computes `k_t` for each, and in each round zeros the `k_t` smallest-magnitude entries of the current array using a stable argsort (so pruned zeros go first and ties break by index). The list of `k_t` values and the final array are returned.
