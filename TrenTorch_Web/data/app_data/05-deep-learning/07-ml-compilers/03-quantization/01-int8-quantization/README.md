---
name: compiler-int8-quantization
title: 'INT8 Quantization'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

**Affine (asymmetric) quantization** stores a real number `x` as a small integer `q`, using a **scale** and a **zero point**:

`q = clip(round(x / scale) + zero_point, qmin, qmax)` and `x ≈ (q - zero_point) * scale`

For signed 8-bit numbers `qmin = -128` and `qmax = 127`. The range of the data is stretched over all `qmax - qmin` steps. The range always includes `0`, and the zero point is chosen so that **real `0` is stored exactly**: padding and ReLU outputs are exactly zero, and they must stay so.

Implement two functions. The signatures are already in the editor. `x` is a NumPy array of floats.

- `quantize(x, qmin=-128, qmax=127)` returns `(q, scale, zero_point)`:
  - `lo = min(x.min(), 0)`, `hi = max(x.max(), 0)`,
  - `scale = (hi - lo) / (qmax - qmin)`; if `hi == lo` (all zeros) use `scale = 1.0`,
  - `zero_point = int(clip(rint(qmin - lo / scale), qmin, qmax))`,
  - `q = clip(rint(x / scale) + zero_point, qmin, qmax)` as an integer array (`np.rint` rounds half to even).
- `dequantize(q, scale, zero_point)` returns `(q - zero_point) * scale` as floats.

### Example

For `x = [-1.0, 0.0, 3.0]` the range is `[-1, 3]`, so `scale = 4 / 255 ≈ 0.01569` and `zero_point = rint(-128 + 63.75) = -64`. The quantized values are `[-128, -64, 127]`, and dequantizing gives `[-1.004, 0.0, 2.996]`: close to `x` (within one step), and the zero is exact.

### Constraints

- `x` has 1 to `10**6` entries; `qmin < qmax`.
- The input is not modified. Do not use a Python loop over the entries.

### Hints

<details>
<summary>Hint 1</summary>

Including `0` in the range (the `min(..., 0)` and `max(..., 0)`) is what makes `zero_point` land inside `[qmin, qmax]` and real zero exact.

</details>

<details>
<summary>Hint 2</summary>

The rounding error of any value inside the range is at most `scale / 2`.

</details>

## Theory

### The simple version

A thermometer with only 256 tick marks. You pick where the lowest mark is (the zero point) and how far apart the marks are (the scale), so the whole range of temperatures you care about is covered, and a reading is the nearest mark.

### Key principles

- INT8 values take 4 times less memory than `float32`, and integer matrix multiply units are faster and use less energy.
- **Symmetric** quantization (the previous gradient-compression idea) uses a zero point of 0 and wastes half of the range for data that is all positive (such as ReLU outputs). **Asymmetric** quantization uses the whole range.
- The zero point must be an integer so that real zero is exactly representable; otherwise zero padding would become a small non-zero value.
- Error per value is up to half a step: `scale / 2`. A big outlier stretches the range and makes every value coarser, which is why calibration (next questions) clips the range.
- Frameworks store the scale and zero point per tensor, or per channel for weights.

## Explanation

`quantize` extends the range to include 0, computes the scale, picks the zero point that maps `lo` to `qmin` (rounded and clipped), and rounds `x / scale`, shifts by the zero point and clips. `dequantize` undoes the shift and the scaling. Because `zero_point` is an integer, `x = 0` gives `q = zero_point` and dequantizes to exactly `0.0`.
