---
name: perf-i-o-bottleneck
title: 'I/O Bottleneck'
tags: [performance]
difficulty: Advanced
---

## Statement

### The problem

A training job is a **pipeline**: stages such as reading files from disk, decoding and augmenting on the CPU, and the GPU step. Each stage can process only so many samples per second. When the stages run **in parallel** as a pipeline, the whole job is as fast as the **slowest** stage: that stage is the **bottleneck**, and the faster ones sit idle waiting for it.

Implement three functions. The signatures are already in the editor. `stages` is a dict `name -> (samples_per_second_per_worker, workers)`.

- `throughput(stages)` returns the samples per second of the whole pipeline: the minimum over the stages of `rate * workers`.
- `bottleneck(stages)` returns the name of the stage with the lowest `rate * workers`. On a tie, the name that comes first alphabetically.
- `utilization(stages)` returns a dict `name -> throughput / (rate * workers)`: the fraction of the time that stage is busy. The bottleneck has `1.0`.

For a pipeline with **no** stages, `throughput` is `0.0`; `bottleneck` raises `ValueError`; `utilization` returns `{}`.

### Example

```python
stages = {"read": (200, 2), "decode": (150, 4), "gpu": (1000, 1)}
# capacities: read 400, decode 600, gpu 1000
throughput(stages)     # 400
bottleneck(stages)     # "read"
utilization(stages)    # {"read": 1.0, "decode": 0.667, "gpu": 0.4}
```

The GPU is only 40 % busy: the job is I/O bound, and a faster GPU would change nothing.

### Constraints

- Rates are positive numbers, `workers >= 1` (integers). Return floats for the throughput and utilization.

### Hints

<details>
<summary>Hint 1</summary>

Compute `capacity = {name: rate * workers}` once, and use it in all three functions.

</details>

<details>
<summary>Hint 2</summary>

`min(capacity, key=lambda n: (capacity[n], n))` gives the tie rule.

</details>

## Theory

### The simple version

A kitchen line: the cook can make 10 dishes an hour, the dishwasher can clean only 6. The restaurant serves 6 dishes an hour, and hiring a faster cook does nothing.

### Key principles

- A pipeline's throughput is set by its slowest stage. Improving any other stage is wasted effort until the bottleneck moves.
- A GPU at low utilization with a busy CPU is the classic sign of an **input bottleneck**. The fixes: more data loader workers, faster formats (sharded, uncompressed), caching decoded data, decoding on the GPU, prefetching.
- After you fix a bottleneck, the next-slowest stage becomes the new one, so measure again.
- Prefetching (loading the next batch while the GPU works on this one) is what lets stages overlap; without it, the stage times add up instead of taking the maximum.
- `num_workers`, `pin_memory`, `prefetch_factor` in PyTorch's `DataLoader`, and NVIDIA DALI, tune this.

## Explanation

The solution computes the capacity of each stage as `rate * workers`. `throughput` is the minimum capacity, `bottleneck` the name with the minimum (breaking ties by name), and `utilization` divides the pipeline throughput by each stage's capacity.
