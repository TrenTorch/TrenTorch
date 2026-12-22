---
name: dist-model-parallelism-layer-split
title: 'Model Parallelism: Layer Splitting'
tags: ['dist']
difficulty: Intermediate
---

## Statement

### The problem

A model too big for one GPU can be cut by layers: the first few layers go to device 0, the next ones to device 1, and so on. The devices form a chain, so every group must be a **contiguous** block of layers. Each layer has a cost (its compute time or memory). The step is only as fast as the slowest device, so the goal is to make the **largest group cost as small as possible**.

Implement two functions. The signatures are already in the editor.

- `groups_needed(costs, limit)` returns the smallest number of contiguous groups you need so that no group costs more than `limit` (taking layers greedily from the left). Return `None` if some single layer costs more than `limit`.
- `solve(costs, devices)` returns the smallest possible value of the largest group cost when the layers are split into **at most** `devices` contiguous groups.

### Example

`solve([7, 2, 5, 10, 8], 2)` returns `18`: split into `[7, 2, 5]` (cost 14) and `[10, 8]` (cost 18). The other splits are worse, for example `[7, 2, 5, 10]` and `[8]` has a largest group of 24.

`groups_needed([7, 2, 5, 10, 8], 18)` returns `2`; with limit `14` it returns `3`; with limit `9` it returns `None`.

### Constraints

- `1 <= len(costs) <= 10**5`, `1 <= costs[i] <= 10**9`, `1 <= devices <= 10**5`.
- Costs are integers. Do not try every split: that is exponential.

### Hints

<details>
<summary>Hint 1</summary>

If a limit works, any larger limit works too. So you can **binary search** the answer between `max(costs)` and `sum(costs)`.

</details>

<details>
<summary>Hint 2</summary>

To test one limit, walk through the layers and start a new group whenever adding the next layer would pass the limit. The number of groups you used must be at most `devices`.

</details>

## Theory

### The simple version

Cutting a long queue of people into trucks of equal "weight". You cannot reorder the queue, and the trip lasts as long as the heaviest truck. You want the heaviest truck to be as light as possible.

### Key principles

- Splitting a model into stages is the basis of **pipeline parallelism**: if the stages are unbalanced, the slowest stage sets the speed of the whole pipeline and the others sit idle.
- Contiguity matters because activations flow from one device to the next. Sending them over a non-adjacent link would cost more.
- The problem is monotone (a bigger limit is never worse), which makes **binary search on the answer** work. The check takes O(n) and the search O(log(sum)) steps.
- A dynamic programming solution also exists in O(n^2 * devices), but it is too slow for large models.
- Real systems use measured layer times, not guesses, and also take the memory of every device into account.

## Explanation

`groups_needed` scans the layers, adding each one to the current group and starting a new group when the next layer would exceed the limit. `solve` binary searches the smallest `limit` between `max(costs)` and `sum(costs)` for which `groups_needed(costs, limit) <= devices`. The loop keeps the invariant that the answer lies in `[lo, hi]`, and ends when they meet.
