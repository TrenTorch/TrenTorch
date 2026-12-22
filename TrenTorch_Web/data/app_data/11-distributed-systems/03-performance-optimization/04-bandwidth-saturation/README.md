---
name: perf-memory-bandwidth-calculator
title: Memory Bandwidth Saturation
tags: ['perf']
difficulty: Intermediate
---

## Statement

### The problem

A kernel can be slow for two different reasons: the chip has too little **arithmetic** speed for it, or the memory cannot deliver the data fast enough. The **roofline model** tells which one limits you. A kernel does `flops` floating point operations while moving `bytes_moved` bytes to and from memory. Its **arithmetic intensity** is `flops / bytes_moved`. A device has a peak compute rate `peak_flops` (FLOP/s) and a peak memory bandwidth `peak_bandwidth` (bytes/s).

The kernel needs at least `flops / peak_flops` seconds for the maths and at least `bytes_moved / peak_bandwidth` seconds for the data movement. The slower of the two is the time you cannot beat (the kernel overlaps them).

Implement two functions. The signatures are already in the editor.

- `ridge_point(peak_flops, peak_bandwidth)` returns the intensity `peak_flops / peak_bandwidth` at which the two limits are equal (in FLOP/byte).
- `solve(flops, bytes_moved, peak_flops, peak_bandwidth)` returns a dict with
  - `"intensity"`: `flops / bytes_moved`,
  - `"time"`: the minimum run time, `max(flops / peak_flops, bytes_moved / peak_bandwidth)`,
  - `"bound"`: `"memory"` if the data movement takes strictly longer than the maths, otherwise `"compute"`,
  - `"bandwidth_utilization"`: the achieved bandwidth `bytes_moved / time` divided by `peak_bandwidth`,
  - `"compute_utilization"`: the achieved rate `flops / time` divided by `peak_flops`.

### Example

Adding two vectors of 10**9 `float32`: `flops = 10**9`, `bytes_moved = 12 * 10**9` (read two, write one). On a device with `peak_flops = 19.5e12` and `peak_bandwidth = 1.5e12`:

`solve(...)` gives `intensity` of about `0.083`, `time` of `0.008` s, `bound = "memory"`, `bandwidth_utilization = 1.0`, and `compute_utilization` of about `0.0064`. The chip is 99 % idle: the memory is saturated.

### Constraints

- All inputs are positive numbers. Do not divide by zero: `bytes_moved > 0`, `flops > 0`.
- Return plain Python floats and strings.

### Hints

<details>
<summary>Hint 1</summary>

The utilization that belongs to the limiting resource is exactly `1.0`, and the other is smaller. A good check for your own code.

</details>

<details>
<summary>Hint 2</summary>

A kernel is memory bound when its intensity is **below** the ridge point.

</details>

## Theory

### The simple version

A kitchen where the cook (compute) can chop 100 vegetables a minute but the delivery van (memory) brings only 10. However quick the cook, the dinner is ready when the vegetables arrive.

### Key principles

- Modern accelerators have far more arithmetic than bandwidth: for an A100 the ridge point is about 13 FLOP/byte for `float32`, and about 200 for tensor-core `float16`.
- Elementwise operations (add, ReLU, layer norm) do only a few FLOPs per element and are almost always **memory bound**. A big matrix multiply does `O(n)` FLOPs per element and is **compute bound**.
- To speed up a memory-bound kernel, move fewer bytes: **fuse** operations so intermediates stay in registers, use smaller types, or reuse data from the cache.
- To speed up a compute-bound kernel, use faster units (tensor cores), better tiling, or less work.
- Achieved bandwidth well below the peak with a memory-bound kernel points to poor access patterns (see cache lines).

## Explanation

`solve` computes both lower bounds on time, takes the larger as `time`, and derives the utilizations from the achieved rates. The `bound` is `"memory"` exactly when `bytes_moved / peak_bandwidth > flops / peak_flops`, which is the same as the intensity being below the ridge point. `ridge_point` is one division.
