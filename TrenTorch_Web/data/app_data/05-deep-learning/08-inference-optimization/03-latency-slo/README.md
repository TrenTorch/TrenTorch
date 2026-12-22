---
name: inference-latency-slo
title: 'Latency SLO Compliance'
tags: [inference]
difficulty: Advanced
---

## Statement

### The problem

A **service level objective (SLO)** for an inference service is usually about **tail latency**: for example "99 % of requests finish in under 200 ms". The average hides the slow requests that users actually complain about, so the SLO is stated with a **percentile**.

Implement three functions. The signatures are already in the editor. `latencies` is a non-empty list of numbers.

- `percentile(latencies, p)` returns the **nearest-rank** percentile: sort the values, take the rank `r = ceil(p / 100 * n)` (at least 1) and return the value at that rank (1-based). So `p = 100` is the maximum and a tiny `p` is the minimum.
- `compliance(latencies, slo)` returns the fraction of requests with latency `<= slo`.
- `solve(latencies, slo, p=99)` returns a dict with `"percentile"` (the value at `p`), `"compliance"`, and `"met"`: `True` if the percentile is `<= slo`.

### Example

```python
lat = [10, 12, 11, 13, 200, 12, 11, 10, 12, 14]
percentile(lat, 50)         # 12
percentile(lat, 90)         # 14
percentile(lat, 99)         # 200
compliance(lat, 15)         # 0.9
solve(lat, 100, p=90)       # {"percentile": 14, "compliance": 0.9, "met": True}
```

### Constraints

- Up to `10**6` latencies, `0 < p <= 100`. Do not change the input list.
- Use integer arithmetic for the rank, which avoids a float error such as `0.07 * 100 = 7.000000000000001`: write the rank as `-(-p * n // 100)` when `p` is an integer, or add a tiny tolerance for floats (`ceil(p / 100 * n - 1e-9)`).

### Hints

<details>
<summary>Hint 1</summary>

`sorted(latencies)[rank - 1]` gives the nearest-rank value. With `p = 100` the rank is `n`, and the rank is never below 1.

</details>

<details>
<summary>Hint 2</summary>

`compliance` counts values `<= slo`, and `met` is a comparison of the percentile with the SLO, which is **not** the same as `compliance == 1`.

</details>

## Theory

### The simple version

A restaurant that promises "your food in 15 minutes". The average wait of 8 minutes is fine, but if one customer in a hundred waits an hour, the promise is broken for them. A percentile counts those customers.

### Key principles

- Latency distributions have a **long tail** (garbage collection, cold caches, batching, noisy neighbours), so the mean can look good while p99 is terrible.
- The **p50** is the typical experience, **p95/p99** the bad days, and **p99.9** matters at scale: a page that makes 100 calls hits the p99 of at least one of them most of the time.
- The percentile must be computed over the **raw** samples. Averaging per-minute p99s, or per-server p99s, is wrong.
- An SLO comes with an **error budget**: the fraction of requests that may miss it. The compliance number is how much of the budget is spent.
- Tail latency is attacked with fewer batches waiting, request hedging, shorter queues and more capacity.

## Explanation

`percentile` sorts the data, computes the 1-based nearest rank `ceil(p/100 * n)` (never below 1), and returns the value there. `compliance` is the share of values not above the SLO. `solve` combines them: it reports the percentile, the compliance, and `met = percentile <= slo`.
