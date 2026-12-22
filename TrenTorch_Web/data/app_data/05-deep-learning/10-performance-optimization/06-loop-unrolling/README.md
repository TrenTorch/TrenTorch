---
name: perf-loop-unrolling
title: 'Loop Unrolling'
tags: [performance]
difficulty: Advanced
---

## Statement

### The problem

**Loop unrolling** repeats the body of a loop several times per iteration. Fewer iterations means less loop overhead (the counter update, the compare and the branch), and the longer straight code gives the compiler and the CPU more independent work to schedule. But unrolling makes the code bigger, and if the iteration count is not a multiple of the unroll factor, a **remainder** loop is needed.

Use this simple cost model. A loop with `n` iterations has a body costing `body` cycles and a per-iteration overhead of `overhead` cycles. Unrolled by a factor `u`:

- The main loop runs `n // u` times, each iteration costs `u * body + overhead`.
- The remainder loop runs the other `n % u` iterations, each costing `body + overhead` (not unrolled).

Implement three functions. The signatures are already in the editor.

- `cost(n, body, overhead, u=1)` returns the total cycles of the model above. With `u = 1` it is `n * (body + overhead)`.
- `unrolled_sum(values, u)` computes `sum(values)` the way an unrolled loop does: the main loop takes `u` values per iteration and adds them into **u separate accumulators** `acc[0..u-1]` (element `j` of the group goes to `acc[j]`), the remainder values are added to `acc[0]`, and the result is the sum of the accumulators added in order `acc[0] + acc[1] + ...`. Return `0` for an empty list.
- `best_unroll(n, body, overhead, factors)` returns the factor from the list with the lowest `cost`; on a tie, the smaller factor.

### Example

```python
cost(100, 1, 2, 1)       # 100 * 3 = 300
cost(100, 1, 2, 4)       # 25 * (4 + 2) = 150
cost(10, 1, 2, 4)        # 2 * 6 + 2 * 3 = 18
unrolled_sum([1, 2, 3, 4, 5, 6, 7], 3)   # accs: [1+4, 2+5, 3+6] then 7 into acc0 -> 12 + 7 + 9 = 28
best_unroll(100, 1, 2, [1, 2, 4, 8])     # cost: 300, 200, 150, 125 + 0 -> 8
```

### Constraints

- `n >= 0`, `u >= 1`, factors are positive integers (a non-empty list). Costs are non-negative numbers.
- `unrolled_sum` works on integers (the grouping only matters for the model, not for the value).

### Hints

<details>
<summary>Hint 1</summary>

`divmod(n, u)` gives the number of main iterations and the remainder size in one step.

</details>

<details>
<summary>Hint 2</summary>

For `best_unroll`, `min(factors, key=lambda u: (cost(...), u))` implements the tie rule.

</details>

## Theory

### The simple version

Carrying shopping from the car. Taking one bag per trip wastes time on walking back and forth. Taking four bags per trip makes fewer trips, until your arms are full and you start dropping things.

### Key principles

- The overhead of a loop is the counter, the compare and the jump. When the body is tiny (like adding two numbers), the overhead is a big part of the cost, so unrolling gains the most.
- Several **independent accumulators** break the dependency chain: with one accumulator each add must wait for the previous one, but with `u` accumulators `u` adds can be in flight at once. For floating point this changes the order of the additions, and so slightly the result.
- Too much unrolling hurts: the code no longer fits in the instruction cache and uses more registers, which can cause spills.
- Compilers unroll automatically (`-funroll-loops`, `#pragma unroll` in CUDA); look at the profile before unrolling by hand.
- The gains from unrolling flatten quickly: from `u = 1` to `u = 4` is a lot, from `u = 8` to `u = 16` is little.

## Explanation

`cost` splits `n` into whole groups and a remainder with `divmod`, and charges the unrolled iterations and the remainder iterations by the model. `unrolled_sum` keeps a list of `u` accumulators, feeds the main loop's groups into them, adds the tail to the first one and combines the accumulators. `best_unroll` evaluates `cost` for every factor and returns the best, preferring smaller factors on a tie.
