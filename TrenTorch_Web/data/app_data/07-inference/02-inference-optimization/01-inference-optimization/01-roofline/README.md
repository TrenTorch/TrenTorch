---
name: inf-roofline-model-analysis
title: Roofline Model Analysis
tags: ['inf']
difficulty: Intermediate
---

## Statement

### The problem

A GPU has a compute peak `peak_flops` (FLOP/s) and a memory bandwidth `bandwidth` (bytes/s). A layer that does `flops` operations and moves `bytes` bytes needs at least `flops / peak_flops` seconds of compute and `bytes / bandwidth` seconds of memory traffic. The slower of the two decides its run time. This is the **roofline model**.

Implement three functions. The signatures are already in the editor.

- `ridge_point(peak_flops, bandwidth)` returns `peak_flops / bandwidth`, the arithmetic intensity (FLOP per byte) where the two limits meet.
- `attainable(intensity, peak_flops, bandwidth)` returns the best speed a kernel with that intensity can reach: `min(peak_flops, bandwidth * intensity)`.
- `solve(layers, peak_flops, bandwidth)` takes a list of `(name, flops, bytes)` and returns a list of `(name, bound, time)` in the same order, where `time = max(flops / peak_flops, bytes / bandwidth)` and `bound` is `"compute"` if the compute time is **at least** the memory time, else `"memory"`.

### Example

With `peak_flops = 100e12` and `bandwidth = 2e12` the ridge point is `50`:

```python
ridge_point(100e12, 2e12)              # 50.0
attainable(10, 100e12, 2e12)           # 20e12
solve([("gemm", 1e12, 1e9), ("norm", 1e8, 1e9)], 100e12, 2e12)
# [("gemm", "compute", 0.01), ("norm", "memory", 0.0005)]
```

### Constraints

- All inputs are positive floats, except that `bytes` may be `0` (then the layer is compute bound). Return plain floats.

### Hints

<details>
<summary>Hint 1</summary>

Compute both times for each layer and compare them, instead of comparing intensities: it also handles `bytes = 0`.

</details>

<details>
<summary>Hint 2</summary>

`attainable` is flat (equal to `peak_flops`) for every intensity above the ridge point.

</details>

## Theory

### The simple version

A factory with a fast machine and a narrow door. If each part needs a lot of machine time the machine is the limit; if each part needs only a touch, the door is. A faster machine does not help a door-limited factory.

### Key principles

- Large matrix multiplies are compute bound. Element-wise layers, normalisation and the decode step of an LLM are memory bound.
- A memory bound layer is made faster by moving fewer bytes (fusion, lower precision, caching). A compute bound layer by using tensor cores or doing less work.
- The roofline gives an **upper bound**. A kernel far below its roof has a different problem, such as poor occupancy or uncoalesced access.
- The ridge point of a modern GPU is in the hundreds of FLOP/byte, so most inference layers sit to its left.

## Explanation

`ridge_point` is a division. `attainable` takes the smaller of the compute peak and `bandwidth * intensity`. `solve` computes the compute time and the memory time of each layer, keeps the larger one as its time, and labels the layer by which one is larger (compute on a tie).
