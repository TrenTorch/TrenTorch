---
name: inference-early-exit
title: 'Early Exit Networks'
tags: [inference]
difficulty: Advanced
---

## Statement

### The problem

Not every input needs the whole network. An **early-exit network** has classifier heads (exits) at several depths. An easy input can leave at the first exit when the head is confident enough, and only the hard ones go deeper. That saves compute on average.

For every sample you are given the **confidence** of each exit, in order from the earliest to the last. A sample leaves at the **first** exit whose confidence is `>= threshold`; if no exit is confident enough it uses the **last** exit.

Implement three functions. The signatures are already in the editor.

- `exit_points(confidences, threshold)` returns the exit index (starting at 0) chosen for each sample. `confidences` is a list with one list per sample.
- `expected_cost(exits, costs)` returns the average cost per sample, where `costs[i]` is the total cost of running the network up to and including exit `i`.
- `solve(confidences, threshold, costs)` returns a dict with `"exits"`, `"mean_cost"` and `"speedup"`: `costs[-1] / mean_cost`, how many times cheaper than always using the last exit. For no samples, `"exits"` is `[]`, `"mean_cost"` is `0.0` and `"speedup"` is `1.0`.

### Example

```python
confidences = [[0.9, 0.95, 0.99], [0.4, 0.8, 0.9], [0.3, 0.4, 0.5]]
costs = [1.0, 3.0, 10.0]
exit_points(confidences, 0.8)          # [0, 1, 2]
expected_cost([0, 1, 2], costs)        # (1 + 3 + 10) / 3 = 4.667
solve(confidences, 0.8, costs)         # speedup = 10 / 4.667 = 2.143
```

The third sample is never confident enough, so it uses the last exit.

### Constraints

- Every sample has the same number of exits as `costs` has entries (1 to 20). Up to `10**5` samples.
- Costs are positive and increasing.

### Hints

<details>
<summary>Hint 1</summary>

`next((i for i, c in enumerate(row) if c >= threshold), len(row) - 1)` finds the first confident exit and falls back to the last.

</details>

<details>
<summary>Hint 2</summary>

The threshold is a trade-off: a low threshold exits early more often (cheap but less accurate), a high one rarely exits early.

</details>

## Theory

### The simple version

A pub quiz where you may answer as soon as you are sure. Easy questions are answered at once, and only the hard ones take the full time to think.

### Key principles

- Inputs differ in difficulty. A fixed-depth network spends the same compute on a clear photo of a cat and on a blurred, ambiguous one.
- The confidence is often the maximum softmax probability, or the entropy of the prediction. It must be **calibrated**, otherwise confident wrong exits hurt the accuracy.
- The threshold sets the accuracy and cost trade-off, and can be changed at serving time without retraining, for example to shed load when the service is busy.
- With **batching**, an early exit saves less than in theory: the batch is as slow as its slowest sample unless finished samples are removed.
- The same idea appears as the **cascade** (small model first, big model for the hard cases) and in speculative decoding for LLMs.

## Explanation

`exit_points` picks the first index at which the confidence reaches the threshold, falling back to the last exit. `expected_cost` averages `costs[exit]` over the samples. `solve` combines them and divides the full cost by the average to get the speed-up, handling the empty case separately.
