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

Think of a bus. A bigger bus carries more people per hour, but the first passenger waits until it fills up. A service-level objective (SLO) is the longest wait the service promises, so it limits how big the bus may be.

### Key principles

Model one batch of `b` requests. The time for the whole batch is a fixed cost plus a cost for each request:

$$\text{latency}(b) = \text{fixed} + \text{per\_item} \cdot b$$

Here `fixed` is the time paid once per batch, such as loading weights, starting kernels or network overhead. `per_item` is the time each request adds. The number of requests finished per second is the throughput:

$$\text{throughput}(b) = \frac{b}{\text{latency}(b)}$$

Practical rules:

- Throughput climbs steeply for small batches and then flattens. As $b$ grows, $b / (\text{fixed} + \text{per\_item} \cdot b)$ approaches $1 / \text{per\_item}$ and never goes above it.
- The latency SLO sets the largest useful batch. To find it, solve $\text{fixed} + \text{per\_item} \cdot b \le \text{slo}$ for $b$, which gives $b \le (\text{slo} - \text{fixed}) / \text{per\_item}$, then round down. Beyond that batch, the SLO is broken.
- If the fixed cost is large, batching pays off a lot. If it is small, batching adds waiting for little gain.
- Serving systems often wait a short time for more requests to join a batch. This is the same trade-off, made while the server runs.

### Worked example

Take `fixed` = 0.010 s, `per_item` = 0.002 s, an SLO of 0.050 s, and `max_batch` = 64.

- $b = 1$: latency $0.010 + 0.002 \cdot 1 = 0.012$ s. Throughput $1 / 0.012 = 83.3$ requests per second.
- $b = 8$: latency $0.010 + 0.002 \cdot 8 = 0.026$ s. Throughput $8 / 0.026 = 307.7$ requests per second.
- $b = 20$: latency $0.010 + 0.002 \cdot 20 = 0.050$ s. Throughput $20 / 0.050 = 400$ requests per second.
- Best batch: $(0.050 - 0.010) / 0.002 = 20$ exactly. A batch that lands exactly on the limit is accepted, which is what the tolerance is for.
- Batch 21 would take $0.010 + 0.002 \cdot 21 = 0.052$ s, which breaks the SLO.
- Throughput can never pass $1 / 0.002 = 500$ requests per second, however big the batch.

### Common mistakes

- Reporting throughput without the latency. A bigger batch always raises throughput, but each user waits longer.
- Using the time of one request as the latency. Every request in a batch waits for the whole batch.
- Forgetting `max_batch`. Memory can limit the batch even when the SLO allows a larger one.
- Comparing the SLO limit with a computed batch using exact equality. Floating point arithmetic can land a hair below the true value, so the solution adds a tolerance of $10^{-9}$.

### Where this shows up in real systems

The Orca paper describes serving generative models with batches that change at every step, so finished requests leave and new ones join. Many serving systems use a similar rule: wait for a short time, then run whatever batch has formed.

### Sources

- [Orca: A Distributed Serving System for Transformer-Based Generative Models](https://www.usenix.org/conference/osdi22/presentation/yu)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

`latency` and `throughput` are the formulas. `best_batch` rearranges the latency limit into `b <= (slo - fixed) / per_item`, rounds down with a tolerance, applies the `max_batch` cap and returns `0` if the result is below 1. `solve` evaluates the formulas for that batch.
