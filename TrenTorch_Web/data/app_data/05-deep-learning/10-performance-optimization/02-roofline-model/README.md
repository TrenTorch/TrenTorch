---
name: perf-roofline-model
title: 'Roofline Model'
tags: [performance]
difficulty: Advanced
---

## Statement

### The problem

The **roofline model** says that the speed of a kernel is limited either by the compute peak of the chip or by the memory bandwidth. A kernel does `flops` floating point operations and moves `bytes` bytes to and from memory. Its **arithmetic intensity** is `flops / bytes`. The best speed it can reach is

`attainable = min(peak_flops, bandwidth * intensity)`

The **ridge point** `peak_flops / bandwidth` is the intensity where the two limits meet: a kernel to the left of it is **memory bound**, to the right **compute bound**.

Implement four functions. The signatures are already in the editor. `peak_flops` is in FLOP/s and `bandwidth` in bytes/s.

- `attainable(flops, bytes_, peak_flops, bandwidth)` returns the attainable FLOP/s from the formula above.
- `bound(flops, bytes_, peak_flops, bandwidth)` returns `"memory"` if the intensity is **below** the ridge point and `"compute"` otherwise (at exactly the ridge point it is `"compute"`).
- `min_time(flops, bytes_, peak_flops, bandwidth)` returns the shortest possible run time, `flops / attainable`.
- `solve(kernels, peak_flops, bandwidth)` takes a list of `(name, flops, bytes)` and returns a list of dicts `{"name", "bound", "attainable", "time"}` in the same order, followed by nothing else; an empty list gives an empty list.

### Example

An accelerator with `peak_flops = 100e12` and `bandwidth = 2e12` (ridge point 50 FLOP/byte):

```python
attainable(1e9, 1e8, 100e12, 2e12)   # intensity 10  -> 20e12
bound(1e9, 1e8, 100e12, 2e12)        # "memory"
bound(1e12, 1e9, 100e12, 2e12)       # intensity 1000 -> "compute"
min_time(1e9, 1e8, 100e12, 2e12)     # 1e9 / 20e12 = 5e-05
```

### Constraints

- All inputs are positive floats. A kernel with `bytes_ = 0` has infinite intensity: it is compute bound and attainable is `peak_flops`.
- Return plain floats.

### Hints

<details>
<summary>Hint 1</summary>

Compare with the ridge point instead of dividing by zero: `bytes_ * peak_flops <= flops * bandwidth` means compute bound.

</details>

<details>
<summary>Hint 2</summary>

`min_time` can also be written `max(flops / peak_flops, bytes_ / bandwidth)`: the slower of the two resources decides.

</details>

## Theory

### The simple version

A factory with a fast machine and a narrow delivery door. If every part needs a lot of machine time, the machine is the limit. If each part needs only a touch of work, the door is, and a faster machine does not help.

### Key principles

- Most deep learning operations are **memory bound**: element-wise operations, normalisations, softmax, and the attention of small batch sizes. Large matrix multiplies are compute bound.
- The ridge point of modern GPUs is high (hundreds of FLOP/byte for fp16 tensor cores), so a kernel needs a lot of data reuse to become compute bound.
- To speed up a memory bound kernel: move fewer bytes (fusion, lower precision, better caching). To speed up a compute bound kernel: use tensor cores, better tiling, or less work.
- The roofline gives an **upper bound**. A kernel far below its roof has other problems, such as poor occupancy or uncoalesced access.
- Real rooflines have several ceilings (L2 bandwidth, fp32 vs tensor core peak).

## Explanation

`attainable` takes the smaller of the compute peak and the bandwidth times the intensity, treating zero bytes as infinite intensity. `bound` compares the kernel with the ridge point without dividing. `min_time` divides the work by the attainable speed. `solve` applies the three to every kernel.
