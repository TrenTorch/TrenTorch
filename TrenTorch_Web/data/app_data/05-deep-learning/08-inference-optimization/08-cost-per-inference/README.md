---
name: inference-cost-per-inference
title: 'Cost per Inference'
tags: [inference]
difficulty: Advanced
---

## Statement

### The problem

Inference is a recurring bill. To control it you need to know what one prediction costs, how many GPUs a traffic level needs, and which GPU type is the cheapest for it. All prices are in dollars.

Implement three functions. The signatures are already in the editor.

- `cost_per_1k(gpu_hourly, rps, utilization=1.0)` returns the dollar cost of **1000 inferences** on one GPU that costs `gpu_hourly` per hour and can serve `rps` requests per second at full load, when it is on average only `utilization` busy (a number in `(0, 1]`): `gpu_hourly / (rps * utilization * 3600) * 1000`.
- `min_gpus(rps_needed, per_gpu_rps, headroom=0.0)` returns the smallest whole number of GPUs that can serve `rps_needed * (1 + headroom)` requests per second, never less than 1. Allow `1e-9` of tolerance for floating point (so exactly `3.0000000001` GPUs-worth of load needs 3, not 4).
- `cheapest(options, rps_needed, headroom=0.0)` takes a dict `name -> (gpu_hourly, per_gpu_rps)` and returns `(name, gpus, hourly_total)` for the option with the lowest total hourly cost `gpus * gpu_hourly` for the load. On a tie, choose the name that comes first alphabetically.

### Example

```python
cost_per_1k(2.0, 100, 1.0)             # 2 / (100 * 3600) * 1000 = 0.00556
cost_per_1k(2.0, 100, 0.5)             # twice as much when half idle: 0.0111
min_gpus(250, 100)                     # 3
min_gpus(250, 100, headroom=0.2)       # 300 / 100 = 3
cheapest({"a10": (1.0, 40), "a100": (3.0, 200)}, 250)
# ("a100", 2, 6.0): a10 would need 7 GPUs and cost 7.0
```

### Constraints

- All inputs are positive (`headroom >= 0`). Return plain Python numbers.
- Do not use floating point division to round: use the tolerance rule above for `min_gpus`.

### Hints

<details>
<summary>Hint 1</summary>

`math.ceil(rps_needed * (1 + headroom) / per_gpu_rps - 1e-9)`, then `max(1, ...)`.

</details>

<details>
<summary>Hint 2</summary>

For `cheapest`, compute the tuple `(hourly_total, name)` for each option and take the `min`: Python compares the cost first and the name second.

</details>

## Theory

### The simple version

Choosing between a small van and a large truck for a delivery job. The truck costs more per hour but carries so much that fewer are needed. The cheapest choice depends on the size of the job, and a van or truck that is half empty costs twice as much per parcel.

### Key principles

- The cost of one inference is the price of the machine divided by the work it **actually** does. Utilization is a multiplier: an idle GPU is still billed.
- Capacity needs **headroom** above the average load for traffic peaks, restarts and failures, so you do not size for the mean.
- A bigger GPU is not always cheaper: it is a bigger chunk. At low load, one small GPU can win; at high load, the best price per request wins.
- Levers to cut the cost: batching, quantization, smaller or distilled models, caching repeated requests, spot instances, and scaling down at night.
- LLM serving is usually priced per token; the same formula works with tokens per second in place of requests.

## Explanation

`cost_per_1k` divides the hourly price by the requests served in an hour and scales to a thousand. `min_gpus` converts the load with headroom into GPU-equivalents and rounds up with a small tolerance. `cheapest` computes the number of GPUs and the hourly cost for every option and returns the minimum by `(cost, name)`.
