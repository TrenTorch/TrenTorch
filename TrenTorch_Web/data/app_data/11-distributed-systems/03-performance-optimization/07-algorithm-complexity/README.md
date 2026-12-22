---
name: perf-algorithm-complexity-vs-constants
title: Complexity vs Constants
tags: ['perf']
difficulty: Intermediate
---

## Statement

### The problem

"`O(n log n)` beats `O(n^2)`" is true **for large `n`**. For small inputs, the algorithm with the worse big-O can win because it has a smaller **constant factor**: simple loops, fewer allocations, friendlier memory access. That is why `sorted()` in Python switches to insertion sort for short runs, and why you should measure on realistic sizes.

You are given cost functions `cost(n)` (for example "microseconds to process `n` items"). Implement two functions. The signatures are already in the editor.

- `crossover(cost_a, cost_b, limit)` returns the smallest `n` in `1..limit` such that `cost_a(m) < cost_b(m)` for **every** `m` from `n` up to `limit`: the point from which algorithm A is better and stays better. Return `None` if A is not cheaper at `limit` itself.
- `fastest(n, costs)` takes a dict from a name to a cost function and returns the **name** of the algorithm with the smallest `cost(n)`. If two tie, return the one whose name comes first alphabetically.

### Example

```python
import math
cost_a = lambda n: 50 * n * math.log2(n + 1)    # n log n, but a large constant
cost_b = lambda n: n * n                         # n^2, small constant
crossover(cost_a, cost_b, 10000)                 # 440
fastest(100, {"a": cost_a, "b": cost_b})         # "b": below the crossover
fastest(1000, {"a": cost_a, "b": cost_b})        # "a"
```

(Below `n = 440` the quadratic algorithm is cheaper; from 440 on the `n log n` one wins.)

### Constraints

- `1 <= limit <= 10**6`. Cost functions return positive numbers and cost `O(1)` to call.
- The costs may cross more than once (for example a cache effect); the answer is the **last** crossing, so scan from `limit` downwards.

### Hints

<details>
<summary>Hint 1</summary>

Walk `m` from `limit` down to 1 while `cost_a(m) < cost_b(m)`. The first `m` where that fails gives the answer `m + 1`.

</details>

<details>
<summary>Hint 2</summary>

Do not use binary search: it assumes a single crossing, and with several crossings it may stop at the wrong one.

</details>

## Theory

### The simple version

A truck and a bicycle courier. The truck needs 20 minutes to load but then carries everything. For one parcel the bike is faster; for a hundred the truck wins. Where they cross depends on the numbers, not on the words "faster in the long run".

### Key principles

- Big-O drops constants and lower-order terms. `5n + 1000` and `n^2` are `O(n)` and `O(n^2)`, yet up to `n = 34` the quadratic one costs less.
- Constants come from the real machine: cache misses, branch mispredictions, memory allocation, interpreter overhead, and the setup cost of a clever data structure.
- Hybrid algorithms use this: Timsort and introsort fall back to insertion sort for tiny ranges, Karatsuba multiplication falls back to the schoolbook method, and FFT convolution only pays off for long kernels.
- Always benchmark with your real input sizes. A cost model only tells you where to look.
- NumPy shows the same effect between a Python loop (large constant) and a vectorised call (small constant): the "worse" algorithm run as vector code can beat the "better" one in a Python loop.

## Explanation

`crossover` scans from `limit` down. If A is not cheaper at `limit`, it returns `None`. Otherwise it keeps stepping down while A is cheaper and returns the lowest `m` of the unbroken run that ends at `limit`. `fastest` computes every cost at `n` and picks the minimum by the pair `(cost, name)`, which resolves ties alphabetically.
