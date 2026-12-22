---
name: inf-batch-throughput-latency-tradeoff
title: Batch Size vs Latency
tags: ['inf']
difficulty: Intermediate
---

## Statement

### The problem

A larger batch gives a GPU more work per launch, so the **throughput** (requests per second) rises, but each request has to wait for the whole batch, so the **latency** rises too. Model the time of one batch of `b` requests as a fixed cost plus a cost per request:

`latency(b) = fixed + per_item * b`

and the throughput as `b / latency(b)`.

Implement four functions. The signatures are already in the editor. Times are in seconds.

- `latency(b, fixed, per_item)` and `throughput(b, fixed, per_item)` as above.
- `best_batch(fixed, per_item, slo, max_batch)` returns the **largest** batch size `b` in `1 .. max_batch` whose latency is `<= slo`, or `0` if even `b = 1` is too slow. Use a tolerance of `1e-9` so that `b` with exactly `latency == slo` is accepted.
- `solve(fixed, per_item, slo, max_batch)` returns `{"batch": b, "latency": latency(b), "throughput": throughput(b)}` for the best batch, or `{"batch": 0, "latency": None, "throughput": 0.0}` if none is feasible.

### Example

```python
latency(8, 0.01, 0.002)               # 0.026
throughput(8, 0.01, 0.002)            # 8 / 0.026 = 307.7
best_batch(0.01, 0.002, 0.05, 64)     # 20: 0.01 + 0.002 * 20 = 0.05
solve(0.01, 0.002, 0.05, 16)          # batch 16 (capped by max_batch): latency 0.042, throughput 380.95
best_batch(0.01, 0.002, 0.011, 64)    # 0: a batch of 1 already needs 0.012
```

### Constraints

- `fixed >= 0`, `per_item > 0`, `slo > 0`, `max_batch >= 1`. Return plain numbers.

### Hints

<details>
<summary>Hint 1</summary>

Solve `fixed + per_item * b <= slo` for `b`: `b <= (slo - fixed) / per_item`. Round down with a `1e-9` tolerance, then cap at `max_batch`.

</details>

<details>
<summary>Hint 2</summary>

Throughput always increases with `b` (the fixed cost is shared by more requests), so the largest batch that meets the latency limit is also the best throughput.

</details>

## Theory

### The simple version

A bus: a bigger bus carries more people per hour, but the first passenger waits for it to fill. A service-level objective says how long a passenger may wait, and so how big the bus can be.

### Key principles

- Throughput climbs steeply for small batches and flattens as the per-item cost takes over: it approaches `1 / per_item`, never more.
- The latency SLO sets the largest useful batch. Beyond it you trade user experience for throughput.
- If the fixed cost is large (weight loading, kernel launches, network), batching pays off a lot; if it is small, batching adds latency for little gain.
- Dynamic batching servers (Triton, vLLM) wait up to a short time for requests to join, which is the same trade-off made at run time.

## Explanation

`latency` and `throughput` are the formulas. `best_batch` rearranges the latency limit into `b <= (slo - fixed) / per_item`, rounds down with a tolerance, applies the `max_batch` cap and returns `0` if the result is below 1. `solve` evaluates the formulas for that batch.
