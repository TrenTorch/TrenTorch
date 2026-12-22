---
name: inf-price-latency-under-slo
title: Cost under SLA Constraints
tags: ['inf']
difficulty: Advanced
---

## Statement

### The problem

You must serve `rps` requests per second and answer within `slo` seconds. Several GPU types are on offer. For each type the time of a batch of `b` requests is `fixed + per_item * b` seconds, the biggest batch it can hold is `max_batch`, and it costs `hourly` dollars per hour. Pick the **cheapest** way to serve the load.

For one GPU type:

1. The **batch size** is the largest `b` in `1 .. max_batch` with `fixed + per_item * b <= slo` (tolerance `1e-9`). If there is none, the type cannot meet the SLO and is not an option.
2. One GPU then serves `b / (fixed + per_item * b)` requests per second.
3. The number of GPUs is the smallest whole number with enough throughput for `rps`: `ceil(rps / throughput - 1e-9)`, at least 1.
4. The total cost is `gpus * hourly` dollars per hour.

Implement `solve(options, rps, slo)`. `options` is a dict `name -> (hourly, fixed, per_item, max_batch)`. It returns `(name, batch, gpus, cost)` for the cheapest feasible type; on a tie in cost, the name that comes first alphabetically. If no type can meet the SLO it returns `None`.

### Example

```python
options = {"small": (1.0, 0.01, 0.002, 32), "big": (4.0, 0.01, 0.0005, 128)}
solve(options, 1000, 0.05)    # ("small", 20, 3, 3.0)   small: batch 20, 400 req/s per GPU -> 3 GPUs
solve(options, 3000, 0.05)    # ("big", 80, 2, 8.0)     tie at $8: small needs 8 GPUs, big needs 2
solve(options, 1000, 0.005)   # None: no GPU answers a single request within 5 ms
```

### Constraints

- At least one option is given; all numbers are positive, `fixed >= 0`. Up to 100 options.
- Return `cost` as a float and `batch`, `gpus` as ints.

### Hints

<details>
<summary>Hint 1</summary>

Write a helper that returns the batch size for one type (or 0), then loop over the types and keep the best `(cost, name)` tuple.

</details>

<details>
<summary>Hint 2</summary>

A bigger, pricier GPU can be cheaper overall because it needs fewer cards; a small GPU can win at low load because one card is enough. Compare the totals, not the hourly prices.

</details>

## Theory

### The simple version

Choosing a van or a truck for a delivery round with a deadline. The deadline limits how long you may wait to fill it; the truck carries more per trip but costs more per hour. The cheapest fleet depends on how many parcels there are.

### Key principles

- The SLO limits the batch size, and through it the throughput of each GPU, so a tight SLO makes serving more expensive.
- Cost per request is `hourly / throughput`: compare the GPUs by it, but remember GPUs come in whole units, so the total can favour another type.
- Real systems add **headroom** for traffic peaks and failures, and use autoscaling so that the fleet follows the load through the day.
- Relaxing the SLO, using a faster model or a quantized one, and batching smartly are usually cheaper than adding GPUs.

## Explanation

For each type the solution computes the largest batch that fits the SLO and skips the type if there is none. It then computes the throughput of one GPU, the number of GPUs needed for `rps` (rounded up with a tolerance), and the cost. Among the feasible types it returns the one with the lowest `(cost, name)`.
