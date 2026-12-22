---
name: mlc-map-cuda-grid-dimensions
title: Map Loop Axes to CUDA Grid
tags: ['mlc']
difficulty: Beginner
---

## Statement

### The problem

A GPU kernel replaces loops with **threads**. To run a computation over a data shape such as `(nx, ny)`, the compiler launches a **grid** of **blocks**, and each block holds a fixed number of **threads**. Every dimension needs enough threads to cover the data, which usually means launching a few extra threads that have nothing to do.

Implement three functions. The signatures are already in the editor. Axes are listed **x first**, as CUDA does: `shape = (nx, ny, nz)` and `block = (bx, by, bz)`, with 1 to 3 axes. (For a row-major `rows x cols` array, `x` is the fast axis, so use `shape = (cols, rows)`.)

- `solve(shape, block)` returns a dict with `"grid"` (a tuple: how many blocks along each axis, enough to cover the shape), `"threads"` (the total number of threads launched) and `"idle"` (how many of them are outside the shape).
- `thread_index(block_idx, thread_idx, block)` returns the global index of one thread: along each axis `block_idx * block + thread_idx`.
- `in_bounds(index, shape)` returns `True` if every coordinate is `0 <= i < n`.

### Examples

`solve((100, 50), (32, 8))` returns `{"grid": (4, 7), "threads": 7168, "idle": 2168}`. Along x, `ceil(100 / 32) = 4` blocks; along y, `ceil(50 / 8) = 7`; `4*32 * 7*8 = 7168` threads for `100 * 50 = 5000` elements.

`thread_index((2, 1), (5, 3), (32, 8))` returns `(69, 11)`.

`in_bounds((99, 49), (100, 50))` is `True`; `in_bounds((100, 0), (100, 50))` is `False`.

### Constraints

- `shape` and `block` have the same length (1 to 3), and all numbers are positive integers.
- Do not use floating point division for the grid size: round up with integer arithmetic.

### Hints

<details>
<summary>Hint 1</summary>

`ceil(n / b)` for positive integers is `(n + b - 1) // b`, or `-(-n // b)`. It avoids float rounding for large `n`.

</details>

<details>
<summary>Hint 2</summary>

Total threads is the product over the axes of `grid[i] * block[i]`. The idle threads are that number minus the product of the shape, which is the number of useful threads.

</details>

## Theory

### The simple version

Tiling a floor with square tiles of a fixed size. You may need to buy a few tiles more than the area, and the extra ones are cut off at the wall. The extra threads in a GPU launch are those wasted tiles.

### Key principles

- A launch is described by `grid x block`. The total thread count per axis is `grid * block`, always a multiple of the block size.
- Each thread computes its global index (`blockIdx * blockDim + threadIdx`) and must **check it against the shape** before touching memory; threads past the edge do nothing.
- The `x` axis is the one whose neighbouring threads (a **warp** of 32) run together, so it should be the axis along which memory is contiguous. That gives coalesced memory access.
- Blocks have a limit (1024 threads in total), and sizes that are multiples of 32 avoid half-empty warps.
- Idle threads cost little, but a bad block shape (for example a block much larger than the data) can waste most of the launch.

## Explanation

`solve` computes `grid[i] = (shape[i] + block[i] - 1) // block[i]` along every axis, multiplies `grid[i] * block[i]` over the axes for the thread total, and subtracts the product of the shape for the idle count. `thread_index` applies the CUDA rule `blockIdx * blockDim + threadIdx` per axis. `in_bounds` is the guard every kernel starts with.
