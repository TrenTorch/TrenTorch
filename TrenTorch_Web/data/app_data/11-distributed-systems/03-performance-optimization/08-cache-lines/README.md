---
name: perf-cache-line-optimization
title: Cache Line Alignment
tags: ['perf']
difficulty: Intermediate
---

## Statement

### The problem

The CPU reads memory in **cache lines** of 64 bytes. An access of `size` bytes that happens to cross a line boundary needs **two** lines instead of one, so unaligned data is slower. Worse, when two threads write to **different variables that share a line**, the line bounces between their cores (**false sharing**) and both slow down.

Implement three functions. The signatures are already in the editor. Addresses are byte addresses, and the line number of address `a` is `a // line_size`.

- `solve(address, size, line_size=64)` returns how many cache lines are touched by an access of `size` bytes starting at `address` (the bytes `address` to `address + size - 1`). `size >= 1`.
- `align_up(address, alignment)` returns the smallest address `>= address` that is a multiple of `alignment`.
- `shares_line(address_a, address_b, size, line_size=64)` returns `True` if an access of `size` bytes at `address_a` and one at `address_b` touch **at least one common line**.

### Example

`solve(0, 64)` is `1` (exactly one line), `solve(60, 8)` is `2` (bytes 60 to 67 cross the boundary at 64), and `solve(10, 200)` is `4` (lines 0 to 3).

`align_up(100, 64)` is `128`, and `align_up(128, 64)` is `128`.

Two 8-byte counters at addresses `0` and `8` share a line (`shares_line(0, 8, 8)` is `True`); at `0` and `64` they do not. That is why per-thread counters are padded to 64 bytes.

### Constraints

- `address >= 0`, `size >= 1`, `alignment >= 1`, `line_size >= 1`. `line_size` need not be a power of two for `solve` and `shares_line`.
- Use integer arithmetic.

### Hints

<details>
<summary>Hint 1</summary>

The first line is `address // line_size` and the last is `(address + size - 1) // line_size`. The count is their difference plus one.

</details>

<details>
<summary>Hint 2</summary>

Two accesses share a line when their ranges of line numbers overlap: `first_a <= last_b` and `first_b <= last_a`.

</details>

## Theory

### The simple version

Books on library shelves where you can only borrow a whole shelf at once. A thick book that sits across two shelves forces you to borrow both. And if two readers each want a different book from the same shelf, they keep passing the shelf back and forth.

### Key principles

- A single aligned access touches one line. An unaligned one that straddles a boundary touches two, and the CPU may split it into two loads.
- Allocators and `malloc` return addresses aligned to 16 bytes, not 64. SIMD loads often need 16, 32 or 64 byte alignment, and a large array should be aligned to the line size.
- **False sharing:** independent variables in the same line, written by different cores, make the cores fight for the line. The fix is **padding** so that each thread's data starts on its own line (`alignas(64)` in C++).
- **True sharing** (the same variable) needs synchronization; false sharing is an invisible performance bug that has no data race.
- Struct layout matters too: ordering fields by size and keeping hot fields together puts them in one line.

## Explanation

`solve` is `(address + size - 1) // line_size - address // line_size + 1`. `align_up` rounds with `-(-address // alignment) * alignment`, which works for any positive alignment (not just powers of two). `shares_line` computes the first and last line of each access and tests whether the two ranges overlap.
