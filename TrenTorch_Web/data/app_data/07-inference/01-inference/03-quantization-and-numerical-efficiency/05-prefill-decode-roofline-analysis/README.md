---
name: inf-quant-roofline
title: 'Prefill and Decode Analysis with the Roofline Model'
tags: [inference, roofline, performance-analysis, prefill, decode]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Whether quantization (or any optimization) actually speeds up a workload depends on whether that workload is compute-bound or memory-bound, optimizing the wrong resource does nothing. Given GPU compute (FLOP/s) and memory bandwidth (bytes/s) specs, and a model/workload's FLOPs and bytes moved, classify a prefill step and a decode step as compute-bound or memory-bound using the roofline model, and estimate each step's wall-clock time.

### From theory to code

```
intensity = flops / bytes_moved
ridge_point = peak_flops_per_sec / peak_bytes_per_sec
time = max(flops / peak_flops_per_sec, bytes_moved / peak_bytes_per_sec)
```

### Constraints

- Compute arithmetic intensity, ridge point, both individual time estimates, the overall predicted time (max of the two), and a `'compute_bound'` vs `'memory_bound'` classification.
- Do this independently for a `'prefill'` step and a `'decode'` step given separately, in one call.
- Handle the edge case `bytes_moved == 0` (pure-compute op, always compute-bound) without dividing by zero.

### Hints

<details>
<summary>Hint: You don't need intensity to get the time right</summary>

Compute both `flops / peak_flops_per_sec` and `bytes_moved / peak_bytes_per_sec` directly; you don't strictly need the intensity/ridge-point comparison to get the right time, but it's the cleanest way to also report WHICH bound is active. The classification is just whichever of the two times is larger.

</details>

## Theory

### The simple version

Think of a kitchen. A meal can only go as fast as its slowest step: either the cook, or the pantry that supplies the ingredients.

A GPU works the same way. It can do a fixed number of math operations per second. That is its **compute** limit. It can also move a fixed number of bytes per second from memory. That is its **bandwidth** limit. A step of work runs at the speed of whichever limit it hits first. If math is the limit, the step is **compute-bound**. If moving data is the limit, the step is **memory-bound**.

### The formula

$$
\text{intensity} = \frac{\text{flops}}{\text{bytes\_moved}} \qquad \text{ridge\_point} = \frac{\text{peak\_flops\_per\_sec}}{\text{peak\_bytes\_per\_sec}}
$$

$$
\text{time} = \max\!\left(\frac{\text{flops}}{\text{peak\_flops\_per\_sec}},\ \frac{\text{bytes\_moved}}{\text{peak\_bytes\_per\_sec}}\right)
$$

Here **flops** is the number of math operations a step needs. **bytes_moved** is the number of bytes the step reads or writes. **Intensity** is the math done per byte moved. The **ridge point** is the intensity where the two limits take the same time. A step with intensity above the ridge point is compute-bound. A step below it is memory-bound.

LLM **prefill** tends to be compute-bound. It handles many prompt tokens in one large matrix multiply, reusing each loaded weight many times. **Decode** handles one token at a time, so its intensity is low and it tends to be memory-bound. This gap is the reason techniques like quantization (`[01-symmetric-int8-quantization]` through `[04-blockwise-fp8-quantization]`, all of which move fewer bytes) and batching (`../04-batching-and-serving-metrics`) matter most for decode.

### Worked example

Take a GPU with 300e12 FLOP/s of math (300 trillion operations per second) and 3e12 bytes/s of memory bandwidth (3 trillion bytes per second). Its ridge point is 300e12 / 3e12 = 100 FLOP per byte.

Prefill step: 2e12 flops, 4e9 bytes.

- intensity = 2e12 / 4e9 = 500, above 100, so compute-bound
- compute time = 2e12 / 300e12 = 0.00667 s (6.67 ms)
- memory time = 4e9 / 3e12 = 0.00133 s (1.33 ms)
- predicted time = max(6.67 ms, 1.33 ms) = 6.67 ms

Decode step: 2e9 flops, 4e9 bytes.

- intensity = 2e9 / 4e9 = 0.5, below 100, so memory-bound
- compute time = 2e9 / 300e12 = 0.00000667 s (6.67 microseconds)
- memory time = 4e9 / 3e12 = 0.00133 s (1.33 ms)
- predicted time = max(6.67 microseconds, 1.33 ms) = 1.33 ms

Now suppose quantization cuts the decode step's bytes in half, from 4e9 to 2e9. Memory time falls to 2e9 / 3e12 = 0.67 ms, and the predicted decode time halves. The prefill time stays at 6.67 ms. Its compute time was already the larger one, so moving fewer bytes changes nothing there.

### How PyTorch actually implements this

This is a plain performance model with no tensors, so the same function works whatever framework produced the flop and byte counts. NVIDIA's Nsight Compute draws a roofline chart for each GPU kernel, placing measured intensity against the GPU's limits.

### Common mistakes

- **Using only the peak FLOP/s number.** A chip can be fast at math and still wait on memory. Check both limits.
- **Mixing up bytes and bits.** An int8 weight is 1 byte. A 16-bit weight is 2 bytes. A byte is 8 bits.
- **Expecting a memory saving to speed up a compute-bound step.** The prefill step above did not get faster when bytes were halved.
- **Treating the predicted time as exact.** It is a lower bound based on peak numbers. Real kernels run slower than peak.

### Where this shows up in real systems

Engineers use roofline analysis to pick an optimization. For a memory-bound step, quantization or batching can help. Batching raises decode intensity: with batch size B, one weight load serves B tokens, so flops grow about B times while weight bytes stay the same.

### Sources

- [Roofline: An Insightful Visual Performance Model](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.pdf)
- [Efficiently Scaling Transformer Inference](https://arxiv.org/abs/2211.05102)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

Taking the max of `flops/peak_flops_per_sec` and `bytes_moved/peak_bytes_per_sec` directly encodes the roofline model's assumption that the device is limited by whichever resource (compute throughput or memory bandwidth) takes longer to satisfy, comparing intensity to the ridge point is an equivalent, more diagnostic way to express the same comparison, since `ridge_point` is exactly the intensity at which the two times are equal. This is why quantizing weights helps DECODE specifically far more than PREFILL: quantization reduces `bytes_moved` (fewer bytes per weight) without changing `flops`, which only shortens the memory-bound decode step's dominant term, a compute-bound prefill step, whose time is already dominated by `flops/peak_flops_per_sec`, sees little benefit from moving fewer bytes.
