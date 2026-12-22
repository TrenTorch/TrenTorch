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

Think of choosing a van or a truck for a delivery round with a deadline. The deadline limits how long you can wait to fill the vehicle. A truck carries more per trip but costs more per hour. The cheapest fleet depends on how many parcels there are, and on the deadline.

### Key principles

For one GPU type, with price `hourly`, batch time `fixed + per_item * b`, and cap `max_batch`, the calculation has four steps:

1. The batch size is the largest $b \le \text{max\_batch}$ with $\text{fixed} + \text{per\_item} \cdot b \le \text{slo}$. If there is none, this GPU type cannot meet the SLO and is not an option. An SLO is a promise about how long each answer may take.
2. One GPU then serves $\text{per\_gpu} = b / (\text{fixed} + \text{per\_item} \cdot b)$ requests per second.
3. The number of GPUs is $\text{gpus} = \lceil \text{rps} / \text{per\_gpu} \rceil$, at least 1. Here `rps` is the load in requests per second, and the ceiling rounds up to whole GPUs.
4. The total cost is $\text{gpus} \cdot \text{hourly}$ dollars per hour.

Practical rules:

- A tight SLO limits the batch, so each GPU serves fewer requests per second. Serving then costs more.
- Compare GPU types by their total cost, not their hourly price. Cost per request is roughly $\text{hourly} / \text{per\_gpu}$, but GPUs come in whole units, so the total can favour a different type.
- Real systems keep **headroom** for traffic peaks and failures. Autoscaling lets the fleet follow the load through the day.
- Relaxing the SLO, or using a smaller or quantized model, can lower the cost. Check the numbers for your case.

### Worked example

Two GPU types, both with an SLO of 0.050 s:

- Small: $1$ dollar per hour, `fixed` = 0.010 s, `per_item` = 0.002 s, `max_batch` = 32.
- Big: $4$ dollars per hour, `fixed` = 0.010 s, `per_item` = 0.0005 s, `max_batch` = 128.

Batch sizes and throughput per GPU:

- Small: $b = \min(32, \lfloor 0.040 / 0.002 \rfloor) = 20$. Latency $0.050$ s. Per GPU: $20 / 0.050 = 400$ requests per second.
- Big: $b = \min(128, \lfloor 0.040 / 0.0005 \rfloor) = 80$. Latency $0.010 + 0.0005 \cdot 80 = 0.050$ s. Per GPU: $80 / 0.050 = 1600$ requests per second.

Load of 1000 requests per second:

- Small: $\lceil 1000 / 400 \rceil = 3$ GPUs, costing $3 \cdot 1 = 3$ dollars per hour.
- Big: $\lceil 1000 / 1600 \rceil = 1$ GPU, costing $1 \cdot 4 = 4$ dollars per hour. Small is cheaper.

Load of 3000 requests per second:

- Small: $\lceil 3000 / 400 \rceil = 8$ GPUs, costing $8 \cdot 1 = 8$ dollars per hour.
- Big: $\lceil 3000 / 1600 \rceil = 2$ GPUs, costing $2 \cdot 4 = 8$ dollars per hour.
- The two tie at 8 dollars per hour, so the tie goes to the name that sorts first, "big".

### Common mistakes

- Choosing a GPU by its hourly price alone. The example shows the cheaper-looking option can cost more at 3000 requests per second.
- Forgetting that GPUs come in whole units. Needing 2.5 GPUs means buying 3.
- Planning for the average load with no headroom. Peaks and failures then break the SLO.
- Using a batch size you would like rather than the one the SLO allows.

### Where this shows up in real systems

Tail latency, the slow end of the response-time spread, is what SLOs usually measure. The Tail at Scale paper explains why a few slow requests can matter so much in large systems. Cloud fleets are sized with headroom and autoscaling for the same reason.

### Sources

- [The Tail at Scale](https://research.google/pubs/the-tail-at-scale/)
- [Efficiently Scaling Transformer Inference](https://arxiv.org/abs/2211.05102)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

For each type the solution computes the largest batch that fits the SLO and skips the type if there is none. It then computes the throughput of one GPU, the number of GPUs needed for `rps` (rounded up with a tolerance), and the cost. Among the feasible types it returns the one with the lowest `(cost, name)`.
