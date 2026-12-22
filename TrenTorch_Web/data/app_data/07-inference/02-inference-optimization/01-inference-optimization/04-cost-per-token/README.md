---
name: inf-cost-per-token-analysis
title: Cost per Token Analysis
tags: ['inf']
difficulty: Intermediate
---

## Statement

### The problem

LLM serving is priced per **token**. To know what a token costs you need the price of the GPU, how many tokens per second it really produces, and how busy it is. A request has two phases with very different speeds: **prefill** (reading the prompt, fast, thousands of tokens per second) and **decode** (writing the answer, slow, tens of tokens per second per request).

Implement three functions. The signatures are already in the editor.

- `tokens_per_hour(tokens_per_sec, utilization=1.0)` returns `tokens_per_sec * 3600 * utilization`.
- `cost_per_million(gpu_hourly, tokens_per_sec, utilization=1.0)` returns the dollar cost of one million tokens: `gpu_hourly / tokens_per_hour * 1_000_000`.
- `solve(gpu_hourly, prefill_tps, decode_tps, input_tokens, output_tokens, utilization=1.0)` returns the dollar cost of **one request** served alone on the GPU. The GPU time is `input_tokens / prefill_tps + output_tokens / decode_tps` seconds, and because the GPU is only `utilization` busy on average you pay for `time / utilization` seconds at `gpu_hourly / 3600` dollars per second.

### Example

For a GPU that costs `$3.60` an hour (that is `$0.001` per second):

```python
cost_per_million(3.6, 1000)                  # 1000 tokens/s = 3.6M tokens/hour -> $1.00
cost_per_million(3.6, 1000, 0.5)             # half idle -> $2.00
solve(3.6, 10000, 50, 1000, 500)             # 0.1 s + 10 s = 10.1 s -> $0.0101
solve(3.6, 10000, 50, 1000, 500, 0.5)        # $0.0202
```

### Constraints

- All inputs are positive floats, `0 < utilization <= 1`. Return plain floats.

### Hints

<details>
<summary>Hint 1</summary>

Idle time is paid for: divide by `utilization`, do not multiply.

</details>

<details>
<summary>Hint 2</summary>

Decode dominates the cost of a request: 500 output tokens at 50 tokens/s take 100 times longer than 1000 prompt tokens at 10 000 tokens/s.

</details>

## Theory

### The simple version

A taxi: the fare depends on the hourly cost of the car and driver, divided by the passengers actually carried. An empty car still costs money, so the price per passenger doubles if the car is half empty.

### Key principles

- Output tokens are more expensive than input tokens, because decode is memory bound and slow, while prefill is compute bound and fast. That is why API prices list input and output separately.
- **Batching** many requests in decode is the main lever: the GPU time is shared, so the cost per token falls by almost the batch size.
- Utilization matters as much as speed: a GPU that is half idle doubles the price per token.
- Other levers: quantization, speculative decoding, prefix caching (skip repeated prompts), and cheaper hardware for small models.

## Explanation

`tokens_per_hour` converts the rate to an hourly amount. `cost_per_million` divides the hourly price by the tokens in an hour and scales to a million. `solve` adds the prefill and decode seconds, divides by the utilization to include idle time, and multiplies by the price per second.
