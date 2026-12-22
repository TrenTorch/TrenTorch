---
name: mlc-kernel-splitting-reduce
title: 'Kernel Splitting: Reductions'
tags: ['mlc']
difficulty: Intermediate
---

## Statement

### The problem

Summing a million numbers on a GPU cannot be done by one thread block: blocks cannot wait for each other inside a single kernel. The compiler **splits the reduction into stages**. In every stage each group of `block` neighbouring values is reduced to one value by one block, and the next stage reduces those partial results, until one value is left.

Implement three functions. The signatures are already in the editor.

- `stage_sizes(n, block)` returns the list of sizes `[n, ceil(n / block), ..., 1]`: the number of values at the start of each stage, ending with `1`. For `n = 1` the list is `[1]`.
- `solve(nums, block)` returns the sum of `nums`, computed in these stages: every stage sums consecutive groups of `block` values (the last group may be shorter). An empty list gives `0`.
- `launches(n, block)` returns how many kernel launches that takes: the number of stages, which is `len(stage_sizes(n, block)) - 1`.

### Example

`stage_sizes(1000, 10)` is `[1000, 100, 10, 1]` and `launches(1000, 10)` is `3`.

`solve([1, 2, 3, 4, 5], 2)`: stage one gives `[3, 7, 5]`, stage two `[10, 5]`, stage three `[15]`. The result is `15`.

### Constraints

- `0 <= n <= 10**6`, `2 <= block <= 1024`.
- Work stage by stage, as the compiler would. A single `sum(nums)` gives the same number for integers, but it is not what this question is about.
- The input list must not be modified.

### Hints

<details>
<summary>Hint 1</summary>

`ceil(a / b)` for positive integers is `(a + b - 1) // b`.

</details>

<details>
<summary>Hint 2</summary>

One stage is `[sum(vals[k:k + block]) for k in range(0, len(vals), block)]`. Repeat while more than one value is left.

</details>

## Theory

### The simple version

A knockout tournament sheet: 1000 players are put in groups of 10, each group picks one winner, and then the winners play in groups of 10 again. Everyone is placed after 3 rounds, even though a single referee could never watch 1000 players at once.

### Key principles

- A reduction (sum, max, mean) is **associative**, so the order of grouping does not change the maths (but it can change floating point rounding).
- A kernel launch has a fixed cost, and blocks of a launch cannot talk to each other safely. Splitting into stages trades more launches for full parallelism.
- With a block of `b` values, the number of stages is `ceil(log_b(n))`. Large blocks give fewer stages but each block needs more shared memory and threads.
- Real implementations reduce inside a block with shared memory first, then use a second kernel (or atomics) for the partial results.
- Compilers decide this split automatically when they **lower** a `sum` over a big axis to GPU kernels.

## Explanation

`stage_sizes` starts with `[n]` and keeps appending the rounded-up quotient `ceil(size / block)` until the size is 1 (an empty input counts as the single value `0`, so it needs no stage). `solve` runs the stages on a copy of the data: each stage replaces the list by its group sums, and the answer is the one remaining value. `launches` counts the stages.
