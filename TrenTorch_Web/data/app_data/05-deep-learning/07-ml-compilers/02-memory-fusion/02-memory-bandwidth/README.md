---
name: compiler-memory-bandwidth
title: 'Memory Bandwidth'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

A processor has a **memory hierarchy**: a small, very fast level (registers, L1), bigger and slower levels (L2, L3), and finally a large, slow main memory. Data that fits in a small level is served at that level's speed. Data that does not fit has to come from the next one.

A level is a tuple `(name, capacity_bytes, bandwidth_bytes_per_s)`. The `levels` list is ordered from the smallest and fastest to the largest and slowest.

Implement three functions. The signatures are already in the editor.

- `level_for(working_set, levels)` returns the **name** of the first level whose capacity is at least `working_set` bytes. If none is big enough, return the name of the last level.
- `solve(bytes_to_move, working_set, levels)` returns the time in seconds to stream `bytes_to_move` bytes when the data's working set is `working_set`: `bytes_to_move` divided by the bandwidth of the level chosen by `level_for`.
- `max_tile(cache_bytes, itemsize, arrays=3)` returns the largest integer `t` such that `arrays` square tiles of `t x t` elements, each element `itemsize` bytes, fit in `cache_bytes` together: `arrays * t * t * itemsize <= cache_bytes`. Use `0` if not even `t = 1` fits.

### Example

```python
levels = [("L1", 32_768, 3e12), ("L2", 1_048_576, 1e12), ("DRAM", 64 * 2**30, 1e11)]
level_for(10_000, levels)             # "L1"
level_for(500_000, levels)            # "L2"
level_for(10**12, levels)             # "DRAM": too big for any level, so the last
solve(1e9, 500_000, levels)           # 1e9 / 1e12 = 0.001 s
max_tile(32_768, 4)                   # 52: 3 * 52 * 52 * 4 = 32448 <= 32768
```

### Constraints

- `levels` has 1 to 8 entries with growing capacities. Sizes are non-negative integers.
- Use integer arithmetic for `max_tile` (`math.isqrt`), not floating point.

### Hints

<details>
<summary>Hint 1</summary>

A tile of side `t` needs `arrays * t * t * itemsize` bytes, so `t * t <= cache_bytes // (arrays * itemsize)`, and `t` is the integer square root of the right-hand side.

</details>

<details>
<summary>Hint 2</summary>

`next((l for l in levels if l[1] >= working_set), levels[-1])` finds the level in one line.

</details>

## Theory

### The simple version

A cook's workspace: the counter holds a few ingredients and is instant to reach, the fridge holds more but takes a walk, and the warehouse holds everything but is a drive away. A recipe whose ingredients all fit on the counter is fast.

### Key principles

- Each level is about 3 to 10 times bigger and 3 to 10 times slower than the one above it. Keeping the **working set** in a fast level is the main optimisation in performance code.
- Blocking (tiling) cuts a big problem into tiles that fit in a fast level, so each tile is loaded once and used many times.
- The `arrays` tiles in a matrix multiply are the tiles of `A`, `B` and `C`. Real code leaves some room for other data, so it uses a part of the cache, for example half.
- A working set only slightly above a level's capacity often performs like the next level (the data is evicted before it is reused).
- GPUs have the same idea with registers, shared memory, L2 and HBM, and the programmer chooses the tile in shared memory.

## Explanation

`level_for` returns the first level that is big enough, or the last one as the fallback. `solve` divides the number of bytes by that level's bandwidth. `max_tile` computes `cache_bytes // (arrays * itemsize)` and takes its integer square root, which is the largest `t` with `t * t` not above it.
