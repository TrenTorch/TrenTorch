---
name: dsa-running-median
title: 'Find Running Median'
tags: [dsa]
difficulty: Intermediate
---

## Statement

### The problem

Numbers arrive one at a time. After each arrival, report the median of everything seen so far. The median is the middle value of the sorted numbers, or the average of the two middle values when the count is even.

Implement `solve(nums)`. It receives the numbers in arrival order and returns a list with one median per arrival. The signature and docstring are already in the editor.

### Examples

`solve([1, 2, 3])` returns `[1, 1.5, 2]`:

- after `[1]` the median is `1`
- after `[1, 2]` it is `(1 + 2) / 2 = 1.5`
- after `[1, 2, 3]` it is `2`

`solve([5, 1, 3])` returns `[5, 3.0, 3]`: after `[5, 1]` the median is `3.0`, after `[5, 1, 3]` the sorted values are `[1, 3, 5]` so it is `3`.

### Constraints

- `0 <= len(nums) <= 100 000`; an empty input returns `[]`.
- Values are integers, possibly negative or repeated.
- Re-sorting the numbers after every arrival is O(n² log n) and too slow. Aim for O(log n) per number.
- A value such as `2` and `2.0` compare equal, so either is accepted for a whole-number median.

### Hints

<details>
<summary>Hint 1</summary>

Split the numbers seen so far into a lower half and an upper half. The median lives at the boundary between them, so you only need the largest of the lower half and the smallest of the upper half.

</details>

<details>
<summary>Hint 2</summary>

Use a max-heap for the lower half and a min-heap for the upper half (Python's `heapq` is a min-heap, so store negatives for the max-heap). After each insert, rebalance so the heap sizes differ by at most one, and the lower half is allowed to be the bigger one.

</details>

## Theory

### The simple version

Imagine the sorted numbers as a row. You do not care about the order inside the left half or the right half, only about the two numbers next to the middle. Two heaps give you exactly those two numbers in O(1) and let you add a new number in O(log n).

### Key principles

- Invariant 1: every number in the lower half is <= every number in the upper half.
- Invariant 2: the sizes differ by at most one.
- Insert: push into the correct heap (compare with the top of the lower half), then move one element across if the sizes drift apart.
- Median: if the heaps have the same size it is the average of the two tops, otherwise it is the top of the bigger heap.
- Total cost O(n log n) for n numbers, against O(n² log n) for re-sorting each time, and O(n) memory.

## Explanation

The solution keeps `low` (a max-heap made of negated values) and `high` (a min-heap). Each number goes to `low` first and its largest element is then moved to `high`, which guarantees every value in `low` is <= every value in `high`. If `high` ends up larger than `low`, its smallest element moves back. After that `low` has the same size as `high` or one more element, so the median is `-low[0]` for an odd count and `(-low[0] + high[0]) / 2` for an even count.
