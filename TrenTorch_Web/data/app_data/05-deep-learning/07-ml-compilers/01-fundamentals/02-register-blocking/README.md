---
name: mlc-register-blocking-intensity
title: Register Blocking & Intensity
tags: ['mlc']
difficulty: Beginner
---

## Statement

### The problem

The inner loop of a fast matrix multiply (a **micro-kernel**) keeps a small block of the output `C` in CPU or GPU **registers** while it streams through `k`. A block of `mr` rows by `nr` columns needs registers for three things:

- `mr * nr` accumulators, one for each element of the `C` block,
- `mr` registers holding one column of `A` for the current `k`, and
- `nr` registers holding one row of `B` for the current `k`.

For one step of `k` the kernel loads `mr + nr` values and does `mr * nr` multiply-adds, which is `2 * mr * nr` floating-point operations. The ratio

`intensity = 2 * mr * nr / (mr + nr)`

is the number of operations done per value loaded: higher means less memory traffic for the same work.

Implement two functions. The signatures are already in the editor.

- `solve(mr, nr, num_registers)` returns a dict with `"registers"` (the count needed), `"intensity"` (a float) and `"fits"` (`True` if `registers <= num_registers`).
- `best_block(num_registers)` returns the pair `(mr, nr)` with `mr >= 1` and `nr >= 1` that **fits** and has the highest intensity. Break ties by fewer registers, then by the smaller `mr`. If not even `(1, 1)` fits, return `None`.

### Examples

`solve(4, 4, 32)` returns `{"registers": 24, "intensity": 4.0, "fits": True}`: `16 + 4 + 4 = 24` registers, `2 * 16 / 8 = 4.0`.

`solve(8, 8, 32)` returns `{"registers": 80, "intensity": 8.0, "fits": False}`: the block is better but does not fit.

`best_block(16)` returns `(3, 3)`: `9 + 3 + 3 = 15` registers, intensity `3.0`. The pair `(2, 4)` needs 14 registers and gives only `2.67`.

### Constraints

- `1 <= mr, nr <= 64` and `1 <= num_registers <= 1024`.
- `best_block` must try the pairs that can fit; `mr * nr + mr + nr <= num_registers` bounds both sizes.

### Hints

<details>
<summary>Hint 1</summary>

`registers = mr * nr + mr + nr`. Note it is symmetric in `mr` and `nr`, and so is the intensity, so a square-ish block usually wins.

</details>

<details>
<summary>Hint 2</summary>

For `best_block`, loop over every `(mr, nr)` that fits and keep the one with the largest `(intensity, -registers, -mr)`. Python compares tuples element by element, so `max` with that key does the tie-breaks for you.

</details>

## Theory

### The simple version

A chef with a small countertop. Every ingredient fetched from the pantry costs a trip. A bigger block of dishes prepared at once reuses each fetched ingredient more often, but the counter only holds so much.

### Key principles

- Registers are the fastest storage, and there are few of them (for example 16 to 32 vector registers on a CPU, up to 255 per thread on a GPU).
- A bigger block means more reuse: each loaded `A` value is used `nr` times and each `B` value `mr` times. Intensity grows with the block, roughly like `min(mr, nr)`.
- If the block needs more registers than exist, the compiler **spills** some to memory, which wipes out the benefit.
- For a fixed register budget the best shape is close to square, because for a fixed `mr * nr` the sum `mr + nr` is smallest when they are equal.
- This is why GEMM libraries have hand-tuned micro-kernels such as `6x16` or `8x6`, chosen per architecture.

## Explanation

`solve` computes `mr * nr + mr + nr` registers and the intensity `2 * mr * nr / (mr + nr)` and compares the registers with the budget. `best_block` tries every pair up to the budget (a pair can fit only if `mr + nr + 1 <= num_registers`), skips the pairs that do not fit, and keeps the maximum of `(intensity, -registers, -mr)`, which applies the tie-break rules in order.
