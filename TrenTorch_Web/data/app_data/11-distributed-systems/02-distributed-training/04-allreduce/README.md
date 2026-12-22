---
name: dist-allreduce-communication
title: All-Reduce Communication Pattern
tags: ['dist']
difficulty: Intermediate
---

## Statement

### The problem

After every worker has a gradient vector, all of them need the **sum** of all the vectors (**all-reduce**). Sending everything to one machine and back overloads that machine's network link. The **ring all-reduce** uses every link equally: the workers form a ring, and each worker only talks to its next neighbour.

Implement `solve(vectors)`. It simulates the ring all-reduce for `n = len(vectors)` workers, where `vectors[r]` is the list of numbers on worker `r`. Every vector has the same length, a **multiple of `n`**; cut each into `n` equal **chunks** (chunk `c` is the slice `c * k : (c + 1) * k` for `k = len / n`). Raise `ValueError` if the length is not a multiple of `n`.

The algorithm has two phases of `n - 1` steps each. In every step, all workers send **at the same time** (each one sends what it had at the start of the step):

1. **Reduce-scatter.** In step `s = 0 .. n-2`, worker `r` sends chunk `(r - s) mod n` to worker `(r + 1) mod n`, and the receiver **adds** it to its own copy of that chunk. After this phase worker `r` holds the fully summed chunk `(r + 1) mod n`.
2. **All-gather.** In step `s = 0 .. n-2`, worker `r` sends chunk `(r + 1 - s) mod n` to worker `(r + 1) mod n`, and the receiver **overwrites** its copy with it.

`solve` returns `(result, log)`:

- `result[r]` is worker `r`'s final vector (a list). Every worker should hold the same sum.
- `log` is the list of all messages `(phase, step, source, destination, chunk)` in the order phase (`"reduce-scatter"` before `"all-gather"`), then step, then source. That is `2 * n * (n - 1)` messages. For `n = 1` the result is a copy of the input and the log is empty.

### Example

For `vectors = [[1, 2], [10, 20]]` (two workers, chunks of 1 number each):
reduce-scatter step 0: worker 0 sends chunk 0 (`1`) to worker 1, and worker 1 sends chunk 1 (`20`) to worker 0, so worker 0 has `[1, 22]` and worker 1 has `[11, 20]`. All-gather step 0: worker 0 sends chunk 1 (`22`) and worker 1 sends chunk 0 (`11`). The result is `[[11, 22], [11, 22]]`.

### Constraints

- `1 <= n <= 64`. The numbers are integers or floats. Do not change the input.
- Do not use `sum` over the workers: the point is the communication pattern.

### Hints

<details>
<summary>Hint 1</summary>

Because all workers send at once, first collect the messages of a step (copy the chunk being sent), and only then apply them. Otherwise a worker could send something it just received in the same step.

</details>

<details>
<summary>Hint 2</summary>

Each worker keeps `n` chunks as a list of lists. Adding a chunk is an element by element sum. Flatten the chunks at the end.

</details>

## Theory

### The simple version

A circle of friends, each with a pile of coins in `n` labelled jars. In round one everyone passes one jar to the friend on the left, who empties it into the matching jar of their own. After `n - 1` rounds, each friend owns one jar that holds the total for that label. In `n - 1` more rounds they pass the finished jars around so everybody has all of them.

### Key principles

- Every worker sends and receives `2 * (n - 1) / n` times the vector size in total. For many workers this approaches **2 x the data size, independent of `n`**. A naive "everyone sends to everyone" costs `n` times more per worker.
- All links are used at once, so the time is limited by the **bandwidth** of a single link, not by one busy node. This is why NCCL and Horovod use rings (and trees, for latency).
- The price is latency: `2 * (n - 1)` sequential steps, which is why very large clusters also use tree or hierarchical variants.
- The two phases are reduce-scatter and all-gather, and they are useful by themselves (ZeRO and FSDP use them directly).
- The result is the same on every worker, so all replicas can apply the same weight update.

## Explanation

The solution splits every vector into `n` chunks. For each step it builds the list of messages `(source, destination, chunk, data copy)` from the current state, appends them to the log, and then applies them: adding in the reduce-scatter phase and overwriting in the all-gather phase. Because messages are collected before they are applied, every worker sends what it held at the beginning of the step. Finally the chunks of every worker are joined back into one vector.
