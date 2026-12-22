---
name: perf-profiling
title: 'Profiling Tools'
tags: [performance]
difficulty: Advanced
---

## Statement

### The problem

A profiler records **events**: a name, a start time and an end time. Events can be **nested**: a `forward` event contains `matmul` and `relu` events inside it. The **total** time of an event includes its children, but to find where time is really spent you need the **self time**: the total minus the time covered by the events directly inside it.

Implement three functions. The signatures are already in the editor. An event is a tuple `(name, start, end)`. Events are properly nested or disjoint (never partly overlapping), and are given in any order.

- `self_times(events)` returns a list with the self time of every event, in the input order. The self time is `end - start` minus the total duration of the event's **direct children** (events inside it that are not inside another event inside it).
- `by_name(events)` returns a dict `name -> total self time` summed over all events with that name.
- `solve(events, k)` returns the `k` names with the largest total self time, as `[(name, time), ...]` sorted by time descending, ties by name ascending.

### Example

```python
events = [("forward", 0, 10), ("matmul", 1, 6), ("relu", 6, 8), ("matmul", 12, 14)]
self_times(events)   # [3, 5, 2, 2]: forward = 10 - 5 - 2
by_name(events)      # {"forward": 3, "matmul": 7, "relu": 2}
solve(events, 2)     # [("matmul", 7), ("forward", 3)]
```

### Constraints

- Up to 10 000 events. `start <= end`. Two events with the **same** start and end are treated as nested, in the order given (the earlier one in the list is the outer one).
- Do not change the input list.

### Hints

<details>
<summary>Hint 1</summary>

Sort by `(start, -end)`, with the original index as a final tie-break, so that an outer event comes before the events inside it. Then keep a **stack** of open events: pop while the top ends before the current event starts; the top is the parent.

</details>

<details>
<summary>Hint 2</summary>

Subtract each child's total duration from its **direct** parent only: the grandchildren are already inside the child's duration.

</details>

## Theory

### The simple version

A bill for a building project: the "construction" line includes the cost of the plumbing and the electrics. To see what the builders themselves cost you subtract the sub-contractors that are listed inside it.

### Key principles

- Without self time the **outermost** events always look the most expensive and the profile tells you nothing: `forward` contains everything.
- A flame graph is exactly this nesting drawn on a time axis. The widest bars with nothing above them (the widest _self_ time) are the places to optimise.
- Profile first: most of the time is spent in a few places (Amdahl's law), so a 10 x speedup of a 2 % function gains nothing.
- PyTorch Profiler, Nsight Systems and `perf` produce this kind of event list. GPU kernels run asynchronously, so also compare CPU and GPU timelines to find gaps where the GPU is idle.
- Profiling changes the program a little (overhead), so profile realistic input sizes, after warm-up.

## Explanation

The solution sorts the event indices so that outer events come first, then walks through them keeping a stack of the events that are still open. The parent of an event is the top of the stack after popping the events that ended. Each event's duration is subtracted from its parent's self time. `by_name` sums the self times per name, and `solve` sorts by time and name and takes `k`.
