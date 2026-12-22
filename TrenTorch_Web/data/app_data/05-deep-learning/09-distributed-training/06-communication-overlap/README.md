---
name: dist-communication-overlap
title: 'Communication Overlap'
tags: [distributed]
difficulty: Advanced
---

## Statement

### The problem

During the backward pass the gradient of each layer is ready one after another, starting with the last layer. The gradient all-reduce of a layer does not have to wait for the others: it can run **at the same time as** the backward computation of the remaining layers. This is called **overlapping** communication with computation, and it hides most of the network time.

Model it like this. Layers are listed in the order their backward pass runs. Layer `i` has a backward compute time `compute[i]` and an all-reduce time `comm[i]`.

- The backward computations run **one after another** on the GPU, with no gaps: layer `i` finishes at `compute[0] + ... + compute[i]`.
- Communication runs on **one channel**, one all-reduce at a time. The all-reduce of layer `i` starts when its gradient is ready **and** the channel is free: `start = max(compute_end[i], comm_end[i - 1])`, and takes `comm[i]`.
- Without overlap, communication only starts after all of the backward pass has finished.

Implement two functions. The signatures are already in the editor.

- `solve(compute, comm, overlap=True)` returns the total time until the last all-reduce has finished. With `overlap=False` it is `sum(compute) + sum(comm)`. For no layers it is `0.0`.
- `exposed_comm(compute, comm)` returns the part of the communication that is **not hidden** by compute with overlap: `solve(compute, comm, True) - sum(compute)`.

### Example

```python
compute = [4, 4, 4]
comm = [3, 3, 3]
solve(compute, comm, overlap=False)   # 12 + 9 = 21
solve(compute, comm, overlap=True)    # 15: the last all-reduce starts at 12 and ends at 15
exposed_comm(compute, comm)           # 3: only the last layer's communication is exposed
```

### Constraints

- `compute` and `comm` have the same length (0 to `10**5`), all times are non-negative.
- Return floats.

### Hints

<details>
<summary>Hint 1</summary>

Keep two running values: `compute_end` (the sum of the compute times so far) and `comm_end` (when the channel becomes free). For layer `i`: `compute_end += compute[i]`, then `comm_end = max(compute_end, comm_end) + comm[i]`.

</details>

<details>
<summary>Hint 2</summary>

If the communication of a layer is longer than the compute of the next layers, the channel is the bottleneck and the later all-reduces queue up behind it.

</details>

## Theory

### The simple version

A baker who puts each finished tray in a delivery van and starts the next tray right away, instead of waiting until all trays are done. The van trips overlap with the baking, and only the last tray's delivery is on top of the baking time.

### Key principles

- Communication can only overlap with compute that comes **after** the gradient is ready. The last layer's all-reduce can never be hidden, since nothing runs after it.
- PyTorch DDP groups gradients into **buckets** (about 25 MB) and launches a bucket's all-reduce as soon as all its gradients are ready.
- If total communication is shorter than the compute, nearly all of it is hidden; if it is longer, the network is the bottleneck and the exposed part grows.
- Bucket size is a trade-off: tiny buckets have high start-up latency, huge ones become ready late and cannot overlap.
- The same idea (prefetch the next layer's weights while computing the current one) is used by ZeRO stage 3 / FSDP.

## Explanation

The solution walks through the layers with two clocks. `compute_end` advances by each layer's compute time; `comm_end` advances to `max(compute_end, comm_end) + comm[i]`. The answer with overlap is the final `comm_end` (or `compute_end` if there is no layer). Without overlap it is simply the sum of both lists. `exposed_comm` subtracts the total compute from the overlapped total.
