---
name: dist-mixed-precision-dist
title: 'Mixed Precision (Distributed)'
tags: [distributed]
difficulty: Advanced
---

## Statement

### The problem

With **dynamic loss scaling** each worker checks its own gradients for `inf` or `nan` (an overflow) and skips the step if it finds one. In **distributed** training this is dangerous: after the all-reduce all workers hold the **same averaged** gradient, but the overflow may have happened on **one** worker only. If that worker skips the step and the others do not, their weights **diverge** and training is silently broken.

The fix: all workers must reach the **same decision**. They exchange their overflow flags (a tiny all-reduce with a "max" or "or"), and **all** skip if **any** worker overflowed.

Implement three functions. The signatures are already in the editor. `rank_grads` is a list with one NumPy gradient array per worker (all of the same shape).

- `local_decisions(rank_grads)` returns, for every worker, `True` if it would step **by itself**, that is, if **its own** gradient is finite (no `inf`, no `nan`). This is the buggy per-worker rule.
- `global_overflow(rank_grads)` returns `True` if **any** worker has a non-finite value in its gradient.
- `solve(rank_grads)` returns `(should_step, averaged)`: if there is a global overflow then `(False, None)`. Otherwise `(True, the element-wise mean of the workers' gradients)` as a new array.

### Example

```python
good = np.array([1.0, 2.0])
bad = np.array([1.0, np.inf])
local_decisions([good, bad])        # [True, False]  -> the workers disagree
global_overflow([good, bad])        # True
solve([good, bad])                  # (False, None): everyone skips
solve([good, good * 3])             # (True, [2.0, 4.0])
```

### Constraints

- 1 to 1024 workers; gradients have up to `10**6` entries. Inputs are not modified.
- Do not stack all gradients into one huge array if you can avoid it: a running sum is enough.

### Hints

<details>
<summary>Hint 1</summary>

`np.isfinite(g).all()` is `True` when a gradient has no `inf` and no `nan`.

</details>

<details>
<summary>Hint 2</summary>

The decision must depend on **all** gradients and be the same for every worker, so compute `global_overflow` first and only then average.

</details>

## Theory

### The simple version

A group of climbers roped together. If one slips and the leader decides to stop, but the others carry on, the rope snaps. Everyone must agree whether to continue.

### Key principles

- Gradients are averaged over workers, so one `inf` on one worker poisons the **average** too: every worker would see an `inf` after the all-reduce. Frameworks therefore often check the gradients **after** the reduction, which gives everyone the same answer. Checking before the reduction needs the extra flag exchange shown here.
- The overflow flag is a single number, so its all-reduce is a latency-bound operation of a few microseconds.
- The scale itself must also stay **identical** on all workers, so it is updated from the shared decision, never from the local one.
- Mixed bugs like this do not crash: the loss just stops improving, or the replicas drift apart slowly.
- `torch.cuda.amp.GradScaler` with DDP relies on the all-reduced gradients for this reason, and ZeRO and FSDP add an explicit reduction of the flag.

## Explanation

`local_decisions` checks each worker's own gradient, which is what a naive implementation would use. `global_overflow` returns `True` if any of those checks fails. `solve` returns `(False, None)` for a global overflow, otherwise it adds the gradients one by one into a running sum (a new array) and divides by the number of workers.
