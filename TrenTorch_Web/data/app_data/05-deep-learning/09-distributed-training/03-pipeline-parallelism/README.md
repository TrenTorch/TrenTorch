---
name: dist-pipeline-parallelism
title: 'Pipeline Parallelism'
tags: [distributed]
difficulty: Advanced
---

## Statement

### The problem

A pipeline schedule must say, for every stage, **in which order** it runs the forward (`F`) and backward (`B`) pass of each micro-batch. The simplest schedule, GPipe, runs all forwards and then all backwards, so a stage must keep the activations of **all** micro-batches alive. The **1F1B** ("one forward, one backward") schedule starts the backward passes early, which limits how many activations a stage holds.

For stage `s` (numbered from `0`, the first stage) of `stages` stages and `m` micro-batches, the 1F1B order is:

1. **Warm-up:** `min(stages - s - 1, m)` forward passes of micro-batches `0, 1, 2, ...`.
2. **Steady state:** repeat `m - warmup` times: the next forward, then the next backward (the backwards also go in order `0, 1, 2, ...`).
3. **Cool-down:** the remaining backward passes.

Implement two functions. The signatures are already in the editor.

- `solve(stages, microbatches)` returns a list with one entry per stage; each entry is the list of operations of that stage, as `("F", i)` or `("B", i)` for micro-batch `i`.
- `max_in_flight(ops)` returns the largest number of micro-batches whose forward pass has run but whose backward pass has not yet, at any moment of the list `ops` (that is, the peak of `#F - #B` over the prefixes).

### Example

For 3 stages and 4 micro-batches, stage 0 (warm-up of 2) and the last stage (no warm-up) are:

```
stage 0: F0 F1 F2 B0 F3 B1 B2 B3
stage 2: F0 B0 F1 B1 F2 B2 F3 B3
```

`max_in_flight` of stage 0 is `3` and of stage 2 is `1`. With GPipe every stage would hold all 4.

### Constraints

- `1 <= stages <= 64`, `1 <= microbatches <= 1000`.
- Every stage runs each `F` and each `B` exactly once, and `B(i)` comes after `F(i)` on the same stage.

### Hints

<details>
<summary>Hint 1</summary>

Keep two counters `next_f` and `next_b`. Warm-up emits forwards; the steady phase emits one forward and one backward per iteration; the cool-down emits backwards until `next_b` reaches `m`.

</details>

<details>
<summary>Hint 2</summary>

The first stage has the longest warm-up (`stages - 1`) because it must wait the longest for a gradient to come back; the last stage has none and alternates from the start.

</details>

## Theory

### The simple version

A relay that carries water in buckets: you do not wait until every bucket has been filled before you start emptying them. Once the first full bucket comes back, each worker alternates filling one and emptying one, so the number of buckets held at once stays small.

### Key principles

- A stage holds the activations of all the micro-batches in flight. With 1F1B that is at most `stages - s` (and at most `m`), instead of `m` for GPipe, which is the main benefit: **memory** goes from `O(m)` to `O(stages)`.
- The **bubble** (idle time) is the same as for GPipe, `(p - 1) / (m + p - 1)`; 1F1B does not reduce it, it reduces the memory.
- A stage can start a backward pass only after the next stage has done it, so the schedule must not **deadlock**: every stage's list must be executable in some global order.
- Interleaved 1F1B (each device holds several small stages) reduces the bubble further at the price of more communication.
- PipeDream, Megatron-LM and DeepSpeed implement variations of this schedule.

## Explanation

For each stage the solution computes the warm-up length `min(stages - s - 1, m)`, emits that many forwards, then alternates a forward and a backward for the remaining `m - warmup` micro-batches, and finally emits the backwards that are left. `max_in_flight` walks through the operations, adds one for a forward and subtracts one for a backward, and keeps the maximum.
