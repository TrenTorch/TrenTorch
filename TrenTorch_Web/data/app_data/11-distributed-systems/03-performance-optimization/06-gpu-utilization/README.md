---
name: perf-gpu-utilization-tracker
title: GPU Utilization Tracker
tags: ['perf']
difficulty: Beginner
---

## Statement

### The problem

`nvidia-smi` shows a "GPU utilization" figure: the share of a time window in which **at least one kernel was running**. To compute it from a trace, you have the start and end time of every kernel. Kernels can **overlap** (different streams) and may begin before or end after the window you look at, so you cannot just add the durations.

Implement two functions. The signatures are already in the editor. A kernel is a pair `(start, end)` with `start < end`, in seconds.

- `busy_time(kernels, window_start, window_end)` returns the total length of time inside `[window_start, window_end]` during which **at least one** kernel was running. Overlapping time counts once, and parts outside the window are ignored.
- `solve(kernels, window_start, window_end)` returns the utilization: `busy_time / (window_end - window_start)`, as a float between 0 and 1. The window has a positive length.

### Example

Kernels `[(0, 4), (2, 6), (8, 9)]` in the window `[0, 10]`: the first two overlap and cover `[0, 6]`, so `busy_time` is `6 + 1 = 7` and `solve` returns `0.7`.

In the window `[5, 10]` the same kernels give `1 + 1 = 2` busy seconds out of 5, so `solve` returns `0.4`.

### Constraints

- Up to `10**5` kernels, in any order; they can touch (`(0, 2)` and `(2, 5)`) or be nested.
- Do not mark every time unit: times are floats.

### Hints

<details>
<summary>Hint 1</summary>

Clip every kernel to the window first: `start = max(start, window_start)` and `end = min(end, window_end)`. Drop the kernel if `start >= end`.

</details>

<details>
<summary>Hint 2</summary>

Sort the clipped kernels by start, then sweep: keep the end of the current merged block, and add the part of each new kernel that lies beyond it.

</details>

## Theory

### The simple version

A shop with several tills. "The shop was busy" means that at least one till had a customer. Two tills serving at the same time do not make it twice as busy.

### Key principles

- The reported utilization says **whether the GPU was used**, not **how well**. A tiny kernel that occupies 1 of 100 multiprocessors for the entire window gives 100 % "utilization".
- Real efficiency measures are the achieved **occupancy**, **FLOP/s versus peak** and **bandwidth versus peak** (see the roofline question).
- Gaps between kernels are usually caused by the CPU: launching too slowly, waiting for data, or calling `.item()` which synchronises. Profilers show them as white space in the timeline.
- Merging overlapping intervals is a classic sweep: after sorting by start, one pass is enough, giving `O(n log n)` for the sort.
- Fixes for a low utilization: bigger batches, asynchronous data loading, fewer small kernels (fusion, CUDA graphs).

## Explanation

The solution clips each interval to the window and discards the empty ones, sorts by start and sweeps with a variable `covered_until`. For each interval, the new busy time is `end - max(start, covered_until)` when that is positive, and `covered_until` becomes the larger of the two ends. `solve` divides by the window length.
