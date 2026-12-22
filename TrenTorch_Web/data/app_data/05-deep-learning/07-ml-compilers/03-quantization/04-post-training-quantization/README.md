---
name: compiler-post-training-quantization
title: 'Post-Training Quantization'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

**Post-training quantization** (PTQ) quantizes a trained model without retraining. The key decision is the **clipping range**. Using the absolute maximum keeps every value but gives a coarse step if there are outliers. Clipping at a **percentile** of the absolute values gives a finer step for the bulk of the values and accepts a large error on a few extreme ones.

Take symmetric quantization with `bits` bits: `levels = 2 ** (bits - 1) - 1`.

Implement three functions. The signatures are already in the editor. `values` is a NumPy array.

- `clip_range(values, percentile)` returns `np.percentile(np.abs(values), percentile)`: the clip value. `percentile = 100` gives the absolute maximum.
- `fake_quantize(x, clip, bits)` quantizes and dequantizes `x` in one step: `scale = clip / levels`, `q = clip(rint(x / scale), -levels, levels)`, result `q * scale`. If `clip == 0`, return zeros of the same shape.
- `best_percentile(values, bits, candidates)` returns the candidate percentile whose `fake_quantize(values, clip_range(values, p), bits)` has the **lowest mean squared error** against `values`. On a tie, return the first one in `candidates`.

### Example

Take 10 000 normal values plus five outliers of `12`. With `bits = 4`, the absolute maximum (`percentile = 100`) gives a clip of `12` and a step of `1.7`, so every normal value (between about `-3.5` and `3.5`) is rounded very coarsely: the mean squared error is about `0.25`. Clipping at the 99.9th percentile (clip about `3.35`, step `0.48`) cuts the five outliers down to `3.35`, but the error falls to about `0.057`.

With `bits = 8` the step is small enough that the maximum is already the best choice: clipping the outliers costs more than the finer step gains.

```python
best_percentile(values, 4, [100, 99.9, 99, 95])      # 99.9, 99 or 95: some clipping wins
best_percentile(values, 8, [100, 99.9, 99, 95])      # 100
```

### Constraints

- `2 <= bits <= 8`, `values` has 1 to `10**6` entries, `candidates` is a non-empty list of numbers in `(0, 100]`.
- No Python loop over the values.

### Hints

<details>
<summary>Hint 1</summary>

Clipping an outlier costs `(outlier - clip) ** 2 / n` in the mean squared error, and rounding costs about `step ** 2 / 12` over every value. The best percentile balances these two, and it moves with `bits`.

</details>

<details>
<summary>Hint 2</summary>

Evaluate the error with `np.mean((fake_quantize(...) - values) ** 2)` for each candidate and keep the smallest with a strict `<`, so the first one wins ties.

</details>

## Theory

### The simple version

Setting the zoom of a camera to photograph a crowd with one very tall person at the edge. Fitting the tall person in the frame makes everybody else tiny. A frame that cuts off the tall person's head gives a much better picture of everyone else.

### Key principles

- Two kinds of error: **rounding** error (inside the range, about `step / 2`) and **clipping** error (outside the range, can be large). The best clip balances them.
- Real activations and weights are often heavy-tailed, so the optimum clip is well below the maximum.
- Calibration methods: percentile (as here), minimising the mean squared error, or minimising the KL divergence between the original and quantized distributions (TensorRT).
- PTQ needs a small calibration set, no labels and no training; when accuracy drops too much, **quantization-aware training** is the next step.
- The best clip can differ per layer and per channel.

## Explanation

`clip_range` takes the percentile of the absolute values. `fake_quantize` computes the step, rounds to integers in `[-levels, levels]` and scales back. `best_percentile` loops over the few candidates (not over the values), measures the error of each and keeps the best, using a strict comparison so the earliest candidate wins a tie.
