---
name: dsa-merge-intervals
title: 'Merge Intervals'
tags: [dsa]
difficulty: Intermediate
---

## Statement

### The problem

A calendar holds a list of busy periods, each written as `[start, end]`. Some overlap. Merge every group of overlapping periods into one, and return the merged periods sorted by start.

Two intervals **overlap** when they share at least one point, so `[1, 4]` and `[4, 5]` (touching at 4) are merged into `[1, 5]`. Implement `solve(intervals)`. The signature and docstring are already in the editor.

### Examples

`solve([[1, 3], [2, 6], [8, 10], [15, 18]])` returns `[[1, 6], [8, 10], [15, 18]]`.

`solve([[1, 4], [4, 5]])` returns `[[1, 5]]`.

`solve([[8, 10], [1, 3], [2, 6]])` returns `[[1, 6], [8, 10]]`: the input is not sorted.

`solve([[1, 10], [2, 3], [4, 5]])` returns `[[1, 10]]`: smaller intervals inside a big one disappear.

### Constraints

- `0 <= len(intervals) <= 100 000`; an empty input returns `[]`.
- Every interval is `[start, end]` with integers `start <= end`, possibly negative.
- The input is in any order and may contain duplicates.
- Aim for O(n log n) time.

### Hints

<details>
<summary>Hint 1</summary>

If the intervals are sorted by start, then an interval can only overlap with the one just before it in the merged result, never with an earlier one.

</details>

<details>
<summary>Hint 2</summary>

Keep a result list. For each interval in sorted order: if its start is <= the end of the last result interval, extend that last end to `max(last_end, end)`; otherwise append it as a new interval.

</details>

## Theory

### The simple version

Meetings on a day planner. Sort them by start time and sweep from left to right. Each meeting either starts before the current block ends (extend the block) or after it (start a new block).

### Key principles

- Sorting by start turns a two-dimensional problem into a single sweep.
- The condition to merge is `start <= current_end`. Using `<` instead would leave touching intervals unmerged.
- When merging, the new end is `max(current_end, end)`, because the next interval may be completely inside the block.
- Cost: O(n log n) for the sort plus O(n) for the sweep, O(n) extra space for the result.

## Explanation

The solution sorts a copy of the intervals by start, so the caller's list is not changed. It then walks through them while keeping the merged list: if the merged list is empty or the interval starts after the last merged end, it is appended as a new `[start, end]` pair; otherwise the last merged end is raised to `max(last_end, end)`. Each interval is looked at once after the sort.
