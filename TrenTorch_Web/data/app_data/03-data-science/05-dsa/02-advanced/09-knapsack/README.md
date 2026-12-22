---
name: dsa-knapsack
title: 'Knapsack (0/1)'
tags: [dsa]
difficulty: Advanced
---

## Statement

### The problem

A thief has a bag that can carry at most `capacity` kilograms and a list of items, each with a weight and a value. Each item can be taken **once or not at all** (hence "0/1"). Choose items to maximise the total value without exceeding the capacity, and return that maximum value.

Implement `solve(weights, values, capacity)`. Item `i` weighs `weights[i]` and is worth `values[i]`. The signature and docstring are already in the editor.

### Examples

`solve([1, 3, 4, 5], [1, 4, 5, 7], 7)` returns `9`: take the items of weight 3 and 4 (value 4 + 5 = 9). Taking weight 5 and 1 gives only 8.

`solve([2, 3], [10, 10], 1)` returns `0`: nothing fits.

`solve([5], [7], 5)` returns `7`: an item that exactly fills the bag is allowed.

### Constraints

- `0 <= n <= 200` items, with `len(weights) == len(values) == n`.
- `1 <= weights[i] <= 1000`, `0 <= values[i] <= 10^6`, `0 <= capacity <= 10 000`.
- Trying every subset of items takes O(2^n) time. Use dynamic programming: O(n * capacity) time.
- Taking the item with the best value-to-weight ratio first (a greedy rule) is **wrong** for the 0/1 version.

### Hints

<details>
<summary>Hint 1</summary>

For each item there are only two choices: leave it or take it. Define `best[c]` as the best value that fits in a bag of capacity `c`, using the items considered so far.

</details>

<details>
<summary>Hint 2</summary>

For an item with weight `w` and value `v`, update `best[c] = max(best[c], best[c - w] + v)`. Go through the capacities **from high to low**, so that the item cannot be counted twice in the same round.

</details>

## Theory

### The simple version

Packing a suitcase: for every item you decide "in" or "out". The best packing for a small suitcase and the first few items is built from the best packings of smaller problems, so you can solve small cases first and reuse them.

### Key principles

- State: `dp[i][c]` is the best value using the first `i` items with capacity `c`. Transition: skip item `i` (`dp[i-1][c]`) or take it (`dp[i-1][c-w] + v`, if `w <= c`).
- Since row `i` only needs row `i - 1`, one array of size `capacity + 1` is enough if capacities are updated from high to low. Updating from low to high would let an item be reused, which is the **unbounded** knapsack.
- Time is O(n * capacity) and space O(capacity). This is _pseudo-polynomial_: it depends on the **number** `capacity`, not on how many digits it has. The 0/1 knapsack is NP-hard in general.
- Greedy by value-to-weight ratio fails: with capacity 10 and items (weight 6, value 7), (weight 5, value 5) and (weight 5, value 5), greedy takes the first item (ratio 1.17) and nothing else fits, ending with 7, while the best is 5 + 5 = 10.
- Related: subset sum, partition into equal halves, budgeting, cargo loading, selecting ads under a size limit.

## Explanation

The solution keeps `best`, a list of `capacity + 1` zeros where `best[c]` is the best value for a bag of size `c`. For each item it loops `c` from `capacity` down to `w` and sets `best[c] = max(best[c], best[c - w] + v)`. Because `c` goes downwards, `best[c - w]` still holds the value from before this item, so each item is used at most once. The answer is `best[capacity]`.
