---
name: compiler-cache-oblivious
title: 'Cache-Oblivious Algorithms'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

Loop tiling needs a tile size tuned to the cache. A **cache-oblivious** algorithm gets good cache behaviour for **every** cache size without knowing it, by **recursively halving** the problem: at some depth the pieces fit in whatever cache the machine has.

Take the transpose of a `rows x cols` matrix. Visit the cells with this recursion on a `rows x cols` region:

- A `1 x 1` region: visit its cell.
- Otherwise, if `rows >= cols`, split the **rows** in two: the top part gets `rows // 2` rows and the bottom part the rest. If `rows < cols`, split the **columns** in the same way: the left part gets `cols // 2` columns. Visit the first part completely, then the second.

Implement two functions. The signatures are already in the editor.

- `visit_order(rows, cols)` returns the list of cells `(i, j)` in the order this recursion visits them. Use an explicit stack: do not rely on Python recursion.
- `solve(matrix)` returns the transpose of `matrix` (a list of rows, all of the same length) as a new list of rows, writing the cells in the order of `visit_order`. An empty matrix gives `[]`.

### Example

`visit_order(2, 2)` is `[(0, 0), (0, 1), (1, 0), (1, 1)]`.

`visit_order(4, 4)` starts `(0,0) (0,1) (1,0) (1,1)` (a 2 x 2 block), then `(0,2) (0,3) (1,2) (1,3)`, then the same two blocks for rows 2 and 3.

`solve([[1, 2, 3], [4, 5, 6]])` is `[[1, 4], [2, 5], [3, 6]]`.

### Constraints

- `1 <= rows, cols <= 512`. Every cell is visited exactly once.

### Hints

<details>
<summary>Hint 1</summary>

An explicit stack holds regions `(row0, col0, rows, cols)`. Pop one; if it is `1 x 1` record it, otherwise push the **second** half first and the first half last, so the first half is popped next.

</details>

<details>
<summary>Hint 2</summary>

`result[j][i] = matrix[i][j]` for each visited `(i, j)`, so build the result as `cols` rows of `rows` empty slots first.

</details>

## Theory

### The simple version

Folding a big map by halves again and again. Whatever size of table you are given to unfold it on, at some point the folded piece fits on the table and you can work on it without reaching for the rest.

### Key principles

- A cache-oblivious algorithm has no cache parameter, yet it uses any cache level well: when a sub-problem fits in a level, everything inside it is done without more misses at that level.
- The recursive transpose touches `O(n^2 / B)` cache lines for line size `B`, as good as a tuned tiling, while a plain row-by-row transpose writes down columns and misses almost every time.
- The visiting order is a **space-filling curve** (like a Z-order): cells close in the order are close in the matrix.
- Recursion overhead is real: practical versions stop the recursion at a base size (such as 16 x 16) and use a simple loop there.
- The same recursive idea gives cache-oblivious matrix multiply, FFT and sorting.

## Explanation

`visit_order` keeps a stack of regions. For each popped region it either records the single cell or splits along the longer side (rows when `rows >= cols`), pushing the second part and then the first, so the first part is processed first. `solve` allocates a `cols x rows` result and for each cell in that order copies `matrix[i][j]` to `result[j][i]`.
