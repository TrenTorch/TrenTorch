---
name: dist-fault-tolerance
title: 'Fault Tolerance'
tags: [distributed]
difficulty: Advanced
---

## Statement

### The problem

A training job on thousands of GPUs will be interrupted: some component fails every few hours. To limit the lost work the job saves a **checkpoint** every so often, and after a failure it **restarts from the last checkpoint**. Checkpoints cost time, so you must not save too often, but saving too rarely loses a lot of work per failure.

Implement three functions. The signatures are already in the editor.

- `young_daly(ckpt_cost, mtbf)` returns the best checkpoint **interval** (in seconds of work between checkpoints) by the Young-Daly formula `sqrt(2 * ckpt_cost * mtbf)`, where `ckpt_cost` is the time one checkpoint takes and `mtbf` the mean time between failures, both in seconds.
- `overhead(interval, ckpt_cost, mtbf)` returns the **fraction of time wasted**, approximately `ckpt_cost / interval + interval / (2 * mtbf)`: the first term is the time spent saving, the second is the average lost work (half an interval) per failure.
- `solve(total_steps, ckpt_every, fail_after)` simulates a run and returns how many training steps were **executed** in total, including the repeated ones. The rules:
  - The job needs `total_steps` steps of progress. Each step executed increases the progress by one and the executed counter by one.
  - After every step, if the progress is a multiple of `ckpt_every`, a checkpoint is saved at that progress (the initial state, progress `0`, is also a checkpoint).
  - `fail_after` is a list of **executed-step counts**: when the executed counter reaches such a number (and it is the first time), a failure happens right after that step (and after the checkpoint of that step, if any) and the progress goes back to the last checkpoint. Each failure happens only once.

### Example

```python
young_daly(60, 6 * 3600)                   # sqrt(2 * 60 * 21600) = 1609.97 seconds
solve(10, 4, [])                           # 10: no failures
solve(10, 4, [6])                          # 12: step 6 fails, progress goes back from 6 to 4, 2 steps are repeated
solve(10, 4, [6, 7])                       # 13: the second failure hits the first repeated step
```

### Constraints

- `1 <= total_steps <= 10**5`, `ckpt_every >= 1`, up to 1000 failures, each a positive integer.
- The simulation must stop: if no checkpoint is ever made, a failure sends the progress back to `0`.

### Hints

<details>
<summary>Hint 1</summary>

Keep `executed`, `progress` and `last_ckpt` (starting at `0`). Loop while `progress < total_steps`, and use a set of the failure counts that have not yet happened.

</details>

<details>
<summary>Hint 2</summary>

Order inside one step: execute the step, update the checkpoint if `progress % ckpt_every == 0`, then check the failure. A failure at a checkpoint step loses nothing.

</details>

## Theory

### The simple version

Saving a video game. Saving after every move wastes your time, but saving only at the end of a level means a long replay when you die. The best frequency depends on how long a save takes and how often you die.

### Key principles

- Checkpoint overhead is `C / T` (saving time over the interval) and lost work per failure is on average `T / 2`, so the cost per unit time is about `C / T + T / (2 * MTBF)`. Its minimum is at `T = sqrt(2 * C * MTBF)` (Young, 1974; Daly, 2006).
- The cluster's MTBF falls as it grows: with `N` machines it is about `MTBF_machine / N`, so big jobs must checkpoint more often.
- Asynchronous checkpoints (copy to host memory, then write to disk in the background) make `C` small, and so allow shorter intervals.
- Besides restart, other techniques are elastic training (continue with fewer workers), hot spares, and detecting stragglers early.
- Failures that corrupt data silently (a bad GPU computing wrong numbers) are harder than crashes, and need loss spike detection and rollback.

## Explanation

`young_daly` is the square root formula. `overhead` adds the two terms. `solve` loops until the progress reaches `total_steps`: each pass executes one step, saves a checkpoint when the progress is a multiple of `ckpt_every`, and when the executed count is in the set of pending failures it removes it from the set and resets the progress to the last checkpoint. The executed counter at the end is the answer.
