---
name: inf-batch-latency-percentiles
title: 'Calculate P50, P95, and P99 Inference Latency'
tags: [inference, latency, percentiles, serving-metrics]
difficulty: Beginner
---

## Statement

### The problem, from first principles

Averages hide tail behavior: a service with a 50ms average latency can still have some users waiting 2 seconds. Given a list of per-request latency measurements, compute the P50 (median), P95, and P99 latency percentiles using linear interpolation between the two nearest ranks; the standard method reported by serving dashboards.

### From theory to code

```
rank = p/100 * (n - 1)
percentile = sorted[floor(rank)] + (rank - floor(rank)) * (sorted[ceil(rank)] - sorted[floor(rank)])
```

### Constraints

- Use the `(n-1)`-based linear interpolation rank formula, not the `(n+1)`-based or nearest-rank method.
- Handle `n == 1` (all percentiles equal the single sample).
- Accept an arbitrary list of percentiles to compute (not hardcoded to just 50/95/99).

### Hints

<details>
<summary>Hint: Sort once, index repeatedly</summary>

Sort the array once, then just index it with `int(rank)` and `int(rank)+1` (clip the upper index to the last valid index) for each requested percentile; no need to re-sort per percentile.

</details>

## Theory

### The simple version

An average can hide a problem. If 99 requests take 50 ms and one takes 5 seconds, the average still looks small. But one user waited 5 seconds. A percentile answers the question "how long do the slowest X% of requests take?"

P50, the median, describes the typical request. P95 and P99 describe the tail: the slow requests that users notice, and that service targets are usually written against.

### The formula

$$
\text{rank} = \frac{p}{100}(n - 1)
$$

$$
\text{percentile} = \text{sorted}_{\lfloor \text{rank} \rfloor} + \{\text{rank}\} \cdot \big(\text{sorted}_{\lceil \text{rank} \rceil} - \text{sorted}_{\lfloor \text{rank} \rfloor}\big)
$$

Symbols: $p$ is the percentile you want, from 0 to 100. $n$ is how many measurements you have. The measurements are sorted from smallest to largest, and the first one has index 0. $\lfloor \text{rank} \rfloor$ rounds down and $\lceil \text{rank} \rceil$ rounds up. $\{\text{rank}\}$ is the fraction left over after rounding down. So the answer lies between the two nearest sorted values, closer to whichever one the rank is nearer.

Linear interpolation is the standard method in most metrics libraries. Estimates change smoothly as samples arrive. P0 is the smallest sample and P100 is the largest.

### Worked example

Ten requests took these times in milliseconds: 48, 50, 52, 55, 57, 60, 63, 70, 85, 1200. The list is already sorted, so n = 10 and n - 1 = 9.

- **P50:** rank = 0.50 * 9 = 4.5. Round down to index 4 (value 57) and up to index 5 (value 60). The fraction is 0.5. Result = 57 + 0.5 * (60 - 57) = 58.5 ms.
- **P95:** rank = 0.95 * 9 = 8.55. The neighbors are index 8 (85) and index 9 (1200). The fraction is 0.55. Result = 85 + 0.55 * (1200 - 85) = 698.25 ms.
- **P99:** rank = 0.99 * 9 = 8.91. Result = 85 + 0.91 * (1200 - 85) = 1099.65 ms.
- **Mean:** the sum is 1740, and 1740 / 10 = 174 ms.

The mean of 174 ms looks like a typical time. But six of the ten requests finished in 60 ms or less. One slow request pulls the mean up and pushes P95 and P99 far above P50.

### How PyTorch actually implements this

This is a plain statistics calculation on a list of numbers. No tensors are involved. The NumPy function `numpy.percentile(arr, p, method='linear')` uses the same interpolation rule, so it is a good check for your own code.

### Common mistakes

- **Forgetting to sort.** The rank only means something on sorted values.
- **Reading the mean as the typical experience.** In the example above, the mean is 174 ms, but six of the ten requests took 60 ms or less.
- **Trusting P99 from few samples.** With 10 values, P99 is just a blend of the top two values. Collect many samples before you trust a tail number.
- **Mixing percentile methods.** Nearest-rank and linear interpolation can give different answers on the same data. Say which one you use.
- **Averaging percentiles.** The average of several P95 values is not the P95 of all the data together. Keep the raw samples or a histogram, then compute the percentile.

### Where this shows up in real systems

Service dashboards and service level objectives (SLOs) are often written as targets such as "P99 under 2 seconds". The Tail at Scale paper explains why rare slow responses matter so much. When one user request fans out to many servers, the user waits for the slowest of them, so the tail of each server's latency decides the total.

### Sources

- [The Tail at Scale](https://research.google/pubs/the-tail-at-scale/)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

The `(n-1)`-based rank formula places the 0th percentile exactly on the smallest sample and the 100th percentile exactly on the largest, with every other percentile linearly interpolated between the two neighboring sorted samples, which is what makes the estimate change smoothly rather than jump as new samples arrive. This smoothness matters in practice: a dashboard tracking P99 latency over time would show artificial step-jumps every time the sample count crossed a rank boundary under a nearest-rank method, which is exactly the noise linear interpolation avoids.
