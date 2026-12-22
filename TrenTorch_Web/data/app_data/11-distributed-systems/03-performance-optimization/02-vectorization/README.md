---
name: perf-vectorization-detection
title: Vectorization Opportunity Detection
tags: ['perf']
difficulty: Intermediate
---

## Statement

### The problem

A **SIMD** (vector) unit does the same operation on `VL` neighbouring elements at once (for example 8 floats with AVX2). A compiler can turn a loop into vector code only if running `VL` iterations **together** gives the same answer as running them one after the other.

Take loops of this form, over `i = 0, 1, 2, ...`:

`a[i + w] = f(a[i + r1], a[i + r2], ...)`

The vector version handles `VL` iterations as one chunk: it **loads** all the inputs of the chunk first, computes, and then **stores** all the outputs.

An iteration `i` that reads `a[i + r]` gets the value written by an earlier iteration `i - d` when `d = w - r` is positive (a **flow dependence** with distance `d`). That is a problem inside a chunk if `d < VL`: the value is not stored yet when the loads happen. A distance of zero (same iteration) is fine, and so is a negative distance (the loop reads an element **before** it is overwritten later, and the vector version also loads before it stores).

Implement two functions. The signatures are already in the editor.

- `can_vectorize(write_offset, read_offsets, vl)` returns `True` if the vector version gives the same result as the scalar loop for width `vl`: no read has a distance `d = write_offset - r` with `0 < d < vl`.
- `max_vector_width(write_offset, read_offsets)` returns the largest `vl` for which `can_vectorize` is `True`, or `None` if there is no limit (no read has a positive distance).

### Example

`a[i + 4] = a[i] + 1` has `w = 4`, `r = 0`, distance 4. It can be vectorized for `vl <= 4`: `can_vectorize(4, [0], 4)` is `True`, `can_vectorize(4, [0], 8)` is `False`, and `max_vector_width(4, [0])` is `4`.

`a[i] = a[i - 1] + 1` has distance 1, so `max_vector_width(0, [-1])` is `1`: it cannot be vectorized at all.

`a[i] = a[i + 1] + 1` has distance -1: `max_vector_width(0, [1])` is `None`.

### Constraints

- `vl >= 1`; offsets are integers (may be negative); `read_offsets` is a non-empty list.
- With `vl = 1` every loop is fine.

### Hints

<details>
<summary>Hint 1</summary>

Compute `d = write_offset - r` for each read. Only distances with `d > 0` matter, and among them the **smallest** one limits the width.

</details>

<details>
<summary>Hint 2</summary>

If the smallest positive distance is `d`, then `vl = d` still works (the chunk covers iterations `i .. i + d - 1`, none of which reads another's output), but `vl = d + 1` does not.

</details>

## Theory

### The simple version

Four people painting a fence, each painting the board to the right of where the previous person stands. If every board is painted using the colour of the board before it, they must go one after the other. If a board only depends on the board four places back, four painters can work at once.

### Key principles

- A **loop-carried dependence** is a value produced in one iteration and used in a later one. Its **distance** is how many iterations apart they are.
- Distance 1 (`a[i] = a[i-1] + x`, a running sum) is inherently serial: it needs a different algorithm (a scan).
- A **reduction** (`s += a[i]`) is also a dependence, but compilers recognise it and use partial sums.
- Aliasing (two pointers that may point to the same array) makes a compiler assume the worst, which is why `restrict` and NumPy-style whole-array operations help.
- Vector units are the reason NumPy's array operations are fast: no per-element dependence at all.

## Explanation

For each read offset `r` the solution computes `d = write_offset - r`. `can_vectorize` returns `False` as soon as a distance satisfies `0 < d < vl`. `max_vector_width` collects the positive distances; when there are none the width is unlimited (`None`), otherwise it is the smallest of them.
