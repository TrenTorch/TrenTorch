---
name: perf-gpu-utilization
title: 'GPU Utilization'
tags: [performance]
difficulty: Advanced
---

## Statement

### The problem

A GPU runs **thread blocks** on its **streaming multiprocessors** (SMs). How many blocks can sit on one SM at the same time is limited by several resources, and the smallest limit wins. The ratio of resident threads to the maximum is the **occupancy**. Higher occupancy gives the SM more work to switch to while some threads wait for memory.

For one SM you are given the hardware limits:

`limits = {"max_threads": int, "max_blocks": int, "registers": int, "shared": int}`

and for the kernel `threads` per block, `regs_per_thread` and `shared_per_block` (bytes).

Implement three functions. The signatures are already in the editor.

- `blocks_per_sm(limits, threads, regs_per_thread, shared_per_block)` returns the number of blocks that fit on one SM: the minimum of
  - `max_threads // threads`,
  - `max_blocks`,
  - `registers // (regs_per_thread * threads)` (no limit if `regs_per_thread` is 0),
  - `shared // shared_per_block` (no limit if `shared_per_block` is 0).
    It returns `0` if the kernel cannot fit even once (for instance `threads > max_threads`).
- `occupancy(limits, threads, regs_per_thread, shared_per_block)` returns `blocks_per_sm * threads / max_threads`.
- `limiter(limits, threads, regs_per_thread, shared_per_block)` returns the name of the resource that gives the smallest limit: `"threads"`, `"blocks"`, `"registers"` or `"shared"`. On a tie, the first in that order.

### Example

```python
limits = {"max_threads": 2048, "max_blocks": 32, "registers": 65536, "shared": 102400}
blocks_per_sm(limits, 256, 32, 0)        # min(8, 32, 8) = 8
occupancy(limits, 256, 32, 0)            # 8 * 256 / 2048 = 1.0
occupancy(limits, 256, 64, 0)            # registers: 65536 // 16384 = 4 -> 0.5
limiter(limits, 256, 64, 0)              # "registers"
```

### Constraints

- All numbers are non-negative integers, `threads >= 1`. Return an `int` for the block count and a `float` for the occupancy.

### Hints

<details>
<summary>Hint 1</summary>

Build a dict `{"threads": ..., "blocks": ..., "registers": ..., "shared": ...}` of the four limits, with a very large number for the "no limit" cases, and use `min` over it.

</details>

<details>
<summary>Hint 2</summary>

`min(d, key=d.get)` returns the first key with the smallest value in the dict's order, which gives the required tie rule when the dict is built in the order threads, blocks, registers, shared.

</details>

## Theory

### The simple version

A restaurant with a fixed number of tables, waiters, plates and kitchen space. How many parties you can seat is decided by whichever of these runs out first.

### Key principles

- While one warp waits hundreds of cycles for memory, the SM runs another. More resident warps hide more latency.
- Using many registers per thread makes each thread faster (fewer spills to memory) but lowers occupancy; shared memory per block has the same effect.
- **Higher occupancy is not always faster.** A kernel with a lot of instruction level parallelism or one that is limited by memory bandwidth can be at its best with 50 % occupancy. It is a tool for finding problems, not a goal in itself.
- `nvcc --ptxas-options=-v` shows the registers per thread; `__launch_bounds__` and `-maxrregcount` can cap them; the CUDA Occupancy Calculator and Nsight Compute do the arithmetic shown here (plus allocation granularity, which this exercise ignores).
- Block sizes that are multiples of the warp size (32) avoid wasting lanes.

## Explanation

`blocks_per_sm` computes the four limits, treating a zero register or shared requirement as unlimited, and returns the smallest. `occupancy` converts the block count into the share of resident threads. `limiter` returns the name of the key of the smallest limit, in the stated tie-break order.
