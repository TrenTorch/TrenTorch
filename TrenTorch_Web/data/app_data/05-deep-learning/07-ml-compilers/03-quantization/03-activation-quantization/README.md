---
name: compiler-activation-quantization
title: 'Activation Quantization'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

Weights are known before inference and can be quantized once. **Activations** change with every input, so their range is not known in advance. **Static quantization** measures the range on some sample batches during **calibration**, fixes the scale and zero point, and uses them for all later inputs. Values outside the calibrated range are **clipped**.

Implement the class `ActivationObserver`. The class and signatures are already in the editor. Quantization is **unsigned 8-bit** (`0..255`).

- `ActivationObserver(momentum=None)`: starts with no range seen.
- `observe(x)` updates the range with a batch `x` (NumPy array). Let `lo = x.min()` and `hi = x.max()` of the batch. For the first batch the range is `(lo, hi)`. After that:
  - if `momentum` is `None`, the range widens: `min(old_lo, lo)` and `max(old_hi, hi)`;
  - otherwise it is an **exponential moving average**: `old * momentum + new * (1 - momentum)` for each end.
- `qparams()` returns `(scale, zero_point)`. Extend the range to include 0 (`lo = min(lo, 0)`, `hi = max(hi, 0)`), then `scale = (hi - lo) / 255` (use `1.0` if `hi == lo`) and `zero_point = int(clip(rint(-lo / scale), 0, 255))`. Raise `RuntimeError` if nothing was observed.
- `quantize(x)` returns `clip(rint(x / scale) + zero_point, 0, 255)` as integers, with the stored parameters.

### Example

```python
obs = ActivationObserver()
obs.observe(np.array([0.0, 2.0, 4.0]))
obs.observe(np.array([-1.0, 1.0]))      # the range widens to [-1, 4]
scale, zp = obs.qparams()                # 5/255, 51
obs.quantize(np.array([10.0]))           # [255]: clipped, 10 is outside the range
```

### Constraints

- Batches have at least one element. `0 <= momentum < 1` when it is given.
- Never change the arrays passed in.

### Hints

<details>
<summary>Hint 1</summary>

Keep `self.lo` and `self.hi` as `None` until the first batch, and branch on that to initialise.

</details>

<details>
<summary>Hint 2</summary>

The result of `quantize` for a value inside the range is within half a step of the true value; outside it, the value is stuck at `0` or `255`.

</details>

## Theory

### The simple version

Setting the volume knob after listening to a few songs. If a much louder song comes later, it will be clipped at the maximum. A moving average slowly adapts to what you have heard recently, while a plain min/max remembers the loudest ever.

### Key principles

- **Static** quantization has no cost at inference time for finding the range; **dynamic** quantization measures the range on every batch, which is more accurate but slower.
- A min/max observer is sensitive to **outliers**: one huge value stretches the range for ever. A moving average or a percentile (next question) is more robust.
- Unsigned `0..255` suits non-negative activations (after ReLU) with a zero point of 0.
- Clipping trades a large error on a few extreme values for a smaller step for all the others.
- Frameworks place observers in the model, run a calibration pass, and then convert the model.

## Explanation

`observe` updates `lo` and `hi` according to the mode. `qparams` extends the range to include 0 and builds the scale and zero point. `quantize` applies them with rounding and clipping to `0..255`, so out-of-range values saturate.
