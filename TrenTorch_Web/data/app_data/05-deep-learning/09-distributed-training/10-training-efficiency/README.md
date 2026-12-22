---
name: dist-training-efficiency
title: 'Training Efficiency Metrics'
tags: [distributed]
difficulty: Advanced
---

## Statement

### The problem

How well does a training job use a cluster? A few standard numbers answer this.

- **Speedup** with `n` GPUs: `t1 / tn`, where `t1` is the time of a step (or an epoch) on one GPU and `tn` on `n`.
- **Scaling efficiency**: `speedup / n`, `1.0` for perfect linear scaling.
- **Amdahl's law**: if a fraction `s` of the work is serial (cannot be parallelised), the best possible speedup with `n` GPUs is `1 / (s + (1 - s) / n)`, and it can never exceed `1 / s`.
- **MFU** (model FLOPs utilization): the share of the hardware's peak compute that goes into useful model maths: `model_flops_per_token * tokens_per_second / (peak_flops_per_gpu * n_gpus)`.

Implement four functions. The signatures are already in the editor.

- `speedup(t1, tn)` and `scaling_efficiency(t1, tn, n)` as defined above.
- `amdahl(serial_fraction, n)` returns the Amdahl speedup.
- `mfu(model_flops_per_token, tokens_per_second, peak_flops_per_gpu, n_gpus)` returns the MFU as a fraction.
- `solve(t1, tn, n)` returns a dict with `"speedup"` and `"efficiency"`.

### Example

```python
speedup(100.0, 15.0)                # 6.667
scaling_efficiency(100.0, 15.0, 8)  # 0.833
amdahl(0.05, 8)                     # 1 / (0.05 + 0.95 / 8) = 5.93
amdahl(0.05, 10**9)                 # about 20, the limit 1 / 0.05
mfu(6 * 7e9, 3000, 312e12, 1)       # 6 * 7e9 FLOPs per token (7B params) * 3000 tokens/s / 312 TFLOPs = 0.404
```

### Constraints

- All times, rates and FLOPs are positive; `0 <= serial_fraction <= 1`; `n >= 1`.
- Return plain floats.

### Hints

<details>
<summary>Hint 1</summary>

A transformer needs about `6 * parameters` FLOPs per token for training (2 for the forward pass, 4 for the backward), which is the usual `model_flops_per_token`.

</details>

<details>
<summary>Hint 2</summary>

Amdahl with `serial_fraction = 0` is the perfect speedup `n`; with `1` it is `1` for any `n`.

</details>

## Theory

### The simple version

Hiring more painters for one wall. Two painters nearly halve the time, but at some point they get in each other's way, or you wait for the paint to dry (the serial part). The speedup you observe against the number of painters tells how well they work together.

### Key principles

- **Strong scaling** keeps the problem size fixed and adds GPUs; **weak scaling** grows the problem with the GPUs. Weak scaling is easier to keep efficient.
- The serial part includes communication that cannot be hidden, data loading, and the synchronisation of the slowest worker (stragglers).
- **MFU** is the number that matters for large language model training: well-tuned runs reach 40 to 60 % on modern GPUs. It is better than "GPU utilization" because a kernel can be busy and still be inefficient.
- MFU ignores recomputation (activation checkpointing), so **hardware FLOPs utilization** (HFU) is higher than MFU in those runs.
- The efficiency typically falls as the cluster grows, because the communication per GPU stays the same while the compute per GPU shrinks.

## Explanation

`speedup` is the ratio of the times and `scaling_efficiency` divides it by `n`. `amdahl` evaluates `1 / (s + (1 - s) / n)`. `mfu` divides the useful FLOPs per second by the peak FLOPs of all the GPUs together. `solve` bundles the speedup and the efficiency.
