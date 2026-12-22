---
name: perf-cache-aware-algorithm
title: Cache-Aware Algorithm Design
tags: ['perf']
difficulty: Intermediate
---

## Statement

### The problem

Memory is read in **cache lines**: when you read one element, its whole line (for example 16 neighbouring `float32` values) is loaded, and later reads of those neighbours are free until the line is evicted. Two loops that do the same arithmetic can differ a lot in speed just because of **the order in which they touch memory**.

Model a small cache:

- The memory is a list of elements numbered `0, 1, 2, ...` (element addresses).
- A **line** holds `line_size` consecutive addresses: address `a` is in line `a // line_size`.
- The cache keeps at most `num_lines` lines and evicts the **least recently used** line when it is full (fully associative LRU).

Implement two functions. The signatures are already in the editor.

- `solve(addresses, line_size, num_lines)` returns the number of **cache misses** for reading `addresses` in order. An access is a miss if its line is not in the cache; either way the line becomes the most recently used.
- `matrix_addresses(rows, cols, order)` returns the addresses of a row-major `rows x cols` matrix (element `(r, c)` is at `r * cols + c`) in the order a loop visits them: `"row"` means for every row, for every column; `"col"` means for every column, for every row.

### Example

```python
solve([0, 1, 2, 3, 4, 5, 6, 7], line_size=4, num_lines=1)   # 2: lines 0 and 1
solve([0, 4, 0, 4], line_size=4, num_lines=1)               # 4: they evict each other
solve([0, 4, 0, 4], line_size=4, num_lines=2)               # 2: both stay
matrix_addresses(2, 3, "col")                               # [0, 3, 1, 4, 2, 5]
```

For a 64 x 64 matrix with `line_size = 16` and `num_lines = 8`, the row order has 256 misses and the column order has 4096, 16 times more.

### Constraints

- `line_size >= 1`, `num_lines >= 1`, up to `10**6` accesses.
- `order` is `"row"` or `"col"`; any other value raises `ValueError`.

### Hints

<details>
<summary>Hint 1</summary>

`collections.OrderedDict` makes the LRU simple: `move_to_end(line)` on a hit, and `popitem(last=False)` to evict the oldest one.

</details>

<details>
<summary>Hint 2</summary>

Count a miss when the line is not in the dictionary, insert it, and evict the oldest line if the dictionary now holds more than `num_lines` lines.

</details>

## Theory

### The simple version

A cook who fetches ingredients from a far-away store but always returns with the whole shelf. If the next ingredient is on the same shelf it is already in the kitchen. If the recipe jumps between shelves, the cook walks to the store all the time.

### Key principles

- **Spatial locality:** touching neighbouring addresses one after another reuses a loaded line. Walking a row-major array along its rows does that; walking down a column jumps a whole row each time.
- **Temporal locality:** reusing the same data soon after, before it is evicted. This is what loop tiling improves.
- A miss costs about 100 times a hit, so the access pattern can matter more than the arithmetic.
- Languages differ in layout: C and NumPy are row-major, Fortran and MATLAB are column-major. Iterate with the **last** index innermost in row-major code.
- Structure of arrays vs array of structures, padding, and tiling are all tools for the same goal: fewer distinct lines touched at a time.

## Explanation

`solve` keeps an `OrderedDict` of the lines in the cache, oldest first. For every address it computes the line number, counts a miss when the line is absent and inserts it (evicting the oldest if there are more than `num_lines`), and on a hit it moves the line to the end. `matrix_addresses` builds the addresses with two nested loops in the requested order.
