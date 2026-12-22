---
name: dist-all-reduce
title: 'AllReduce (NCCL)'
tags: [distributed]
difficulty: Advanced
---

## Statement

### The problem

There is more than one way to run an all-reduce, and the best one depends on the message size. With `n` workers, a message of `size` bytes, a link bandwidth `bandwidth` (bytes per second) and a per-message start-up **latency** `latency` (seconds):

- **Ring** all-reduce: `2 * (n - 1)` steps, each sends a chunk of `size / n` bytes. Time `2 * (n - 1) * (latency + size / n / bandwidth)`. It uses every link all the time, so it is **bandwidth optimal**, but it has many steps.
- **Tree** all-reduce: reduce up a binary tree and broadcast back down, `2 * ceil(log2 n)` steps, each sending the **whole** message. Time `2 * ceil(log2 n) * (latency + size / bandwidth)`. It has few steps, so it is good for **small** messages, but the links near the root are busy.

For `n = 1` both times are `0`.

Implement three functions. The signatures are already in the editor.

- `ring_time(n, size, bandwidth, latency)` and `tree_time(n, size, bandwidth, latency)` return the times above.
- `solve(n, size, bandwidth, latency)` returns `"ring"` or `"tree"`, whichever is **faster**. On a tie return `"ring"`.

### Example

With `n = 8`, `bandwidth = 10e9` (10 GB/s) and `latency = 5e-6`:

```python
solve(8, 1_000, 10e9, 5e-6)          # "tree": a 1 KB message is all latency
solve(8, 1_000_000_000, 10e9, 5e-6)  # "ring": a 1 GB message is all bandwidth
ring_time(2, 1e9, 10e9, 0.0)         # 2 * 1 * (0 + 0.5e9 / 10e9) = 0.1
```

### Constraints

- `1 <= n <= 4096`, `size >= 0`, `bandwidth > 0`, `latency >= 0`.
- Use `math.ceil(math.log2(n))` for the tree depth, or `(n - 1).bit_length()`, which is exact for every integer.

### Hints

<details>
<summary>Hint 1</summary>

`(n - 1).bit_length()` equals `ceil(log2 n)` for `n >= 1` without floating point error.

</details>

<details>
<summary>Hint 2</summary>

Ring has more steps (more latency) but a smaller bandwidth term: its data term is `2 * (n - 1) / n * size / bandwidth`, below the tree's `2 * depth * size / bandwidth`.

</details>

## Theory

### The simple version

Moving house. Many small trips with a car full of boxes use the roads evenly and move the most boxes per hour, but each trip has a fixed cost to load and unload. For a few small items, one quick trip by a different route is better.

### Key principles

- The **alpha-beta model**: time = steps * latency + bytes moved / bandwidth. Algorithms trade the number of steps against the data volume.
- Small messages (a few KB, such as scalars and counters) are latency bound, so trees or recursive doubling win; large gradients (hundreds of MB) are bandwidth bound, so rings win.
- NCCL picks between ring, tree and others automatically from the size and the topology.
- Real clusters are hierarchical (fast NVLink inside a node, slower network between nodes), so the best algorithm combines several levels.
- Large models communicate gradients in **buckets** so that each message is big enough to be bandwidth efficient while still overlapping with compute.

## Explanation

`ring_time` multiplies the number of steps `2 * (n - 1)` by the cost of one step, `latency + size / n / bandwidth`. `tree_time` multiplies `2 * depth` by `latency + size / bandwidth`, where the depth is `(n - 1).bit_length()`. `solve` returns `"ring"` when its time is not larger than the tree's time.
