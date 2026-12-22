---
name: mlc-loop-tiling-interchange
title: Loop Tiling & Interchange
tags: ['mlc']
difficulty: Intermediate
---

## Statement

### The problem

A loop nest that walks a big 2-D array visits every cell, but in what **order** it does so decides how well it uses the cache. Two classic loop transformations change that order without changing the result:

- **Interchange** swaps which loop is outermost (rows first, or columns first).
- **Tiling** (blocking) cuts the iteration space into small `tile_i x tile_j` blocks and finishes one block before starting the next, so the data of a block stays in the cache.

Implement three functions. The signatures are already in the editor.

- `solve(n, m, tile_i, tile_j, order="ij")` returns the list of visited cells `(i, j)` for the **tiled** nest. The loops are, from outermost to innermost: the tile loop of the first axis in `order`, the tile loop of the second axis, then the point loops over the cells of the tile in the same axis order. Edge tiles are cut short at `n` and `m`. `order` is `"ij"` or `"ji"`.
- `tile_count(n, m, tile_i, tile_j)` returns the number of tiles, including partial ones.
- `row_changes(visits)` counts how many times consecutive visits are in different rows (`visits[k][0] != visits[k+1][0]`). It is a rough measure of how much a nest jumps around.

### Examples

For a 3 x 4 array with 2 x 2 tiles in `"ij"` order, the visits are

`(0,0) (0,1) (1,0) (1,1) | (0,2) (0,3) (1,2) (1,3) | (2,0) (2,1) | (2,2) (2,3)`

(The `|` marks only show the tiles: the result is one flat list.) With `order="ji"` the tile loop over `j` is the outer one, and inside a tile `j` is the outer point loop too:

`(0,0) (1,0) (0,1) (1,1) | (2,0) (2,1) | (0,2) (1,2) (0,3) (1,3) | (2,2) (2,3)`

`tile_count(3, 4, 2, 2)` is `4`.

### Constraints

- `1 <= n, m <= 200`, `1 <= tile_i, tile_j`. A tile larger than the array is fine.
- Every cell must be visited exactly once.

### Hints

<details>
<summary>Hint 1</summary>

Write the plain four-loop version for `"ij"` first: two loops over tile starts with a step of the tile size, and two loops over the cells inside with `min(start + tile, size)` as the end.

</details>

<details>
<summary>Hint 2</summary>

For `"ji"`, the same four loops with the roles of the axes swapped. You can generate the pairs `(j, i)` the same way and flip them when you store them.

</details>

## Theory

### The simple version

Painting a big wall. If you paint one thin strip across the whole wall, you walk back and forth all day. If you finish a 1-metre square at a time, you stay in one place. The wall (the result) is the same; the walking is not.

### Key principles

- The CPU loads memory in **cache lines** (64 bytes). Touching neighbours in memory together is cheap; jumping a whole row ahead is not.
- **Interchange** is legal only if the loop iterations do not depend on each other in a way that the new order would break. Matrix operations with independent cells can be interchanged freely.
- **Tiling** helps when data is reused: in a matrix multiply, a tile of `A` and `B` is used many times, so a block that fits in the cache saves memory trips.
- The best tile size depends on the cache size: too small adds loop overhead, too big no longer fits.
- Tiling is the first thing GEMM, convolution and attention kernels do. Compilers (TVM, Halide, MLIR) express it as a schedule, separate from the maths.

## Explanation

The solution builds the visits with four nested loops. In `"ij"` order the outer loops step `i0` over `range(0, n, tile_i)` and `j0` over `range(0, m, tile_j)`, and the inner loops run `i` from `i0` to `min(i0 + tile_i, n)` and `j` from `j0` to `min(j0 + tile_j, m)`. For `"ji"` the loops over `j` are the outer ones in both the tile level and the point level. `tile_count` is the product of two ceilings and `row_changes` compares neighbours.
