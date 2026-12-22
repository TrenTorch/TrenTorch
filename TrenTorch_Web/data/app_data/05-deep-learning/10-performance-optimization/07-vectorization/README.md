---
name: perf-vectorization
title: 'Vectorization'
tags: [performance]
difficulty: Advanced
---

## Statement

### The problem

A CPU with **SIMD** (single instruction, multiple data) instructions works on a **vector** of numbers with one instruction: for example 8 float32 values at once with AVX2. A loop that adds a million numbers one by one can be turned into a loop with one eighth of the iterations.

Model SIMD with a vector width of `lanes`.

Implement four functions. The signatures are already in the editor.

- `simd_sum(values, lanes)` adds the numbers in the way SIMD code does: split the list into groups of `lanes` consecutive values; add each group **lane by lane** into a vector accumulator of `lanes` entries (a missing value in the last, incomplete group counts as `0`); finally add up the `lanes` entries of the accumulator (a **horizontal sum**). Return `0` for an empty list.
- `iterations(n, lanes)` returns the number of vector iterations needed for `n` elements: `ceil(n / lanes)`.
- `speedup(n, lanes)` returns the ideal speedup over the scalar loop, `n / iterations(n, lanes)`; for `n = 0` it is `1.0`.
- `padding_waste(n, lanes)` returns the fraction of lanes wasted in the last iteration's padding: `(iterations * lanes - n) / (iterations * lanes)`; for `n = 0` it is `0.0`.

### Example

```python
simd_sum([1, 2, 3, 4, 5], 4)    # groups [1,2,3,4] and [5,0,0,0] -> acc [6,2,3,4] -> 15
iterations(5, 4)                # 2
speedup(5, 4)                   # 5 / 2 = 2.5
padding_waste(5, 4)             # (8 - 5) / 8 = 0.375
```

### Constraints

- `lanes >= 1`, `n >= 0`. `simd_sum` works on integers and must return the same value as `sum(values)`.

### Hints

<details>
<summary>Hint 1</summary>

`-(-n // lanes)` is a ceiling division for integers.

</details>

<details>
<summary>Hint 2</summary>

In `simd_sum`, pad the list with zeros up to `iterations * lanes` first, then add `values[g * lanes + j]` into `acc[j]`.

</details>

## Theory

### The simple version

A cashier scanning items one at a time, versus a till that scans four items in one swipe. It is up to four times faster, but only if the items can be grouped in fours, and a last swipe with one item wastes three slots.

### Key principles

- SIMD gives up to `lanes` times the speed on **independent** element-wise work: adds, multiplies, comparisons.
- The width depends on the data type: AVX2 holds 8 float32 or 4 float64, AVX-512 twice that. Lower precision means more lanes, which is one reason `int8` and `fp16` are faster.
- Real speedups are lower: memory bandwidth, unaligned data, the tail of the loop and the horizontal sum at the end all cost time.
- NumPy, BLAS and PyTorch's CPU kernels are already vectorised; in Python, a loop over elements is **hundreds of times** slower than the vector operation. "Vectorise" often just means "replace the Python loop with a NumPy call".
- Compilers auto-vectorise simple loops (`-O3`) when they can prove the iterations are independent and the data does not alias; GPUs apply the same idea at a much larger scale (SIMT).

## Explanation

`iterations` is a ceiling division. `simd_sum` pads the input with zeros to a whole number of vectors, adds each vector into the lane accumulators, and finishes with the horizontal sum. `speedup` compares the `n` scalar steps with the vector iterations, and `padding_waste` measures the share of padded lanes in the last vector.
