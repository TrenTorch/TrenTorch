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

Picture a factory with a very fast machine and one narrow door. Every part needs some machine work and must also pass through the door. If a part needs a lot of machine work, the machine is the limit. If it needs only a little, the door is the limit. A faster machine does not help a factory whose door is the limit.

A GPU works the same way. Its compute units are the machine. Its memory bandwidth is the door.

### Key principles

The chip has two limits:

- `peak_flops` is how many floating point operations (FLOPs, such as one multiply or one add) it can do each second.
- `bandwidth` is how many bytes it can move to and from memory each second.

A layer does `flops` operations and moves `bytes` bytes, the number of bytes it reads and writes. Its two minimum times are

$$t_{\text{compute}} = \frac{\text{flops}}{\text{peak\_flops}} \qquad t_{\text{memory}} = \frac{\text{bytes}}{\text{bandwidth}}$$

The layer cannot finish faster than the slower of the two:

$$t = \max\left(t_{\text{compute}},\ t_{\text{memory}}\right)$$

The **arithmetic intensity** of a layer is `flops / bytes`, the work it does for each byte it moves. The **ridge point** is the intensity where the two times are equal:

$$I_{\text{ridge}} = \frac{\text{peak\_flops}}{\text{bandwidth}}$$

A layer below the ridge is **memory bound**. A layer at or above it is **compute bound**. The best speed a kernel with intensity $I$ can reach is

$$\text{attainable}(I) = \min\left(\text{peak\_flops},\ \text{bandwidth} \times I\right)$$

This line rises with slope `bandwidth` up to the ridge and then stays flat at `peak_flops`. That shape is the "roof" in the model's name.

Practical rules:

- Large matrix multiplies are compute bound. Element-wise layers, normalisation and the decode step of an LLM are memory bound.
- A memory bound layer gets faster only by moving fewer bytes, through fusion, lower precision or caching. A compute bound layer needs faster math units or less work.
- The roofline is an **upper bound**. A kernel far below its roof has a different problem, such as poor occupancy or uncoalesced memory access.
- The ridge point of a modern GPU is high, so most inference layers sit to its left.

### Worked example

Use the numbers from the statement: `peak_flops` = $100 \times 10^{12}$ FLOP/s and `bandwidth` = $2 \times 10^{12}$ bytes/s.

$$I_{\text{ridge}} = \frac{100 \times 10^{12}}{2 \times 10^{12}} = 50 \text{ FLOP per byte}$$

Layer A is a large matrix multiply with $10^{12}$ FLOPs and $10^{9}$ bytes.

- Intensity: $10^{12} / 10^{9} = 1000$. This is above 50, so the layer is compute bound.
- Compute time: $10^{12} / (100 \times 10^{12}) = 0.01$ s.
- Memory time: $10^{9} / (2 \times 10^{12}) = 0.0005$ s.
- Run time: the larger of the two, 0.01 s.

Layer B is a normalisation with $10^{8}$ FLOPs and $10^{9}$ bytes.

- Intensity: $10^{8} / 10^{9} = 0.1$. This is below 50, so the layer is memory bound.
- Compute time: $10^{8} / (100 \times 10^{12}) = 0.000001$ s.
- Memory time: 0.0005 s.
- Run time: 0.0005 s. A chip with twice the FLOP/s would not make this layer faster.

Attainable speed at intensity 10: $\min(100 \times 10^{12},\ 2 \times 10^{12} \times 10) = 20 \times 10^{12}$ FLOP/s. That is only a fifth of the peak.

### Common mistakes

- Judging a layer by its FLOP count alone. The bytes it moves can decide the run time.
- Dividing by `bytes` when it is 0. This is why the solution compares the two times instead of the intensities. A layer with no memory traffic is compute bound.
- Expecting a faster chip to speed up a memory bound layer. If the bandwidth stays the same, it will not.
- Reading the roofline as a promise. It is a best case, and real kernels usually reach only part of it.

### Where this shows up in real systems

Performance engineers often plot each kernel on a roofline chart, using numbers from a profiler. A point far below the roof shows how much room is left. Decode steps and element-wise layers usually sit left of the ridge, so their fixes are about moving fewer bytes.

### Sources

- [Roofline: An Insightful Visual Performance Model](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.pdf)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

`ridge_point` is a division. `attainable` takes the smaller of the compute peak and `bandwidth * intensity`. `solve` computes the compute time and the memory time of each layer, keeps the larger one as its time, and labels the layer by which one is larger (compute on a tie).
