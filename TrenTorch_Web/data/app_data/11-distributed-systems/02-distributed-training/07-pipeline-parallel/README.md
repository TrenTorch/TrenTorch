---
name: dist-pipeline-parallelism
title: Pipeline Parallelism
tags: ['dist']
difficulty: Advanced
---

## Statement

### The problem

In pipeline parallelism the model is cut into `p` stages, one per device (see the layer-splitting question). If a whole batch goes through stage 0, then stage 1, and so on, only one device works at a time. The fix is to cut the batch into `m` **micro-batches** and let them flow through the stages like cars on an assembly line: while stage 1 works on micro-batch 0, stage 0 already starts micro-batch 1.

Take the forward pass only. Every stage needs exactly **one time step** for one micro-batch, and stage `s` can start micro-batch `b` only after stage `s - 1` has finished it **and** after stage `s` has finished micro-batch `b - 1`. So stage `s` handles micro-batch `b` at time step `s + b`.

Implement three functions. The signatures are already in the editor.

- `schedule(stages, microbatches)` returns a list with one entry per time step `t = 0, 1, ...`. Each entry is the list of `(stage, microbatch)` pairs that run at that step, sorted by stage.
- `solve(stages, microbatches)` returns the total number of time steps the schedule needs.
- `bubble_fraction(stages, microbatches)` returns the fraction of the `stages * total_steps` device-slots that are **idle** (the "bubble"), as a float.

### Example

For 3 stages and 2 micro-batches there are 4 time steps:

```
t=0: [(0, 0)]
t=1: [(0, 1), (1, 0)]
t=2: [(1, 1), (2, 0)]
t=3: [(2, 1)]
```

`solve(3, 2)` is `4`, and 6 of the `3 * 4 = 12` slots are busy, so `bubble_fraction(3, 2)` is `0.5`.

### Constraints

- `1 <= stages <= 64`, `1 <= microbatches <= 1000`.
- Return plain lists and tuples.

### Hints

<details>
<summary>Hint 1</summary>

The last micro-batch `m - 1` enters stage `p - 1` at time `(p - 1) + (m - 1)`, so the total time is `p + m - 1`.

</details>

<details>
<summary>Hint 2</summary>

Busy slots are `p * m` (every stage does every micro-batch once), so the idle fraction is `1 - p*m / (p * (p + m - 1))` which simplifies to `(p - 1) / (p + m - 1)`.

</details>

## Theory

### The simple version

A laundry with a washer, a dryer and a folding table. If you do one load at a time, two of the three machines are always idle. With many small loads, each machine works almost all the time; only at the start and the end some machines wait.

### Key principles

- The **bubble** is the idle time at the start (the pipeline fills) and at the end (it drains). It is `(p - 1) / (m + p - 1)` of the total: more micro-batches shrink it.
- With `m >> p` the bubble is small, but a large `m` means small micro-batches (less efficient kernels) and, in training, more activations to store.
- GPipe runs all forwards, then all backwards. **1F1B** (one forward, one backward) schedules start the backward passes early to bound the memory. Interleaved schedules cut the bubble further by giving each device several small stages.
- Pipeline parallelism is often combined with tensor parallelism inside a node and data parallelism across nodes (3D parallelism).
- The stage costs must be balanced: the slowest stage sets the pace of the whole line.

## Explanation

`schedule` creates `p + m - 1` empty time steps and, for every stage `s` and micro-batch `b`, appends `(s, b)` to step `s + b`; iterating over stages first keeps each step sorted by stage. `solve` is the length of the schedule, and `bubble_fraction` is the idle slot count over the total slot count: `1 - (p * m) / (p * total)`.
