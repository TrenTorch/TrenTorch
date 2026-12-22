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

Think of a taxi. The fare is the hourly cost of the car and driver, shared among the passengers actually carried. An empty seat still costs money, so a car that is half empty doubles the price per passenger. A GPU works the same way. You pay for every hour, whether the GPU is busy or idle.

### Key principles

Three quantities set the price of a token:

- `gpu_hourly` is the price of the GPU in dollars per hour.
- `tokens_per_sec` is how many tokens the GPU produces each second.
- `utilization` is the fraction of time the GPU is busy, a number between 0 and 1.

The tokens made in an hour, and the cost of a million of them, are

$$\text{tokens per hour} = \text{tokens per sec} \cdot 3600 \cdot \text{utilization}$$

$$\text{cost per million tokens} = \frac{\text{gpu hourly}}{\text{tokens per hour}} \cdot 10^{6}$$

Idle time still costs money, so utilization divides the speed.

A request has two phases with different speeds. Prefill reads the input at `prefill_tps` tokens per second. Decode writes the output at `decode_tps` tokens per second. The GPU time for one request is

$$t = \frac{\text{input tokens}}{\text{prefill\_tps}} + \frac{\text{output tokens}}{\text{decode\_tps}}$$

Its cost is $t / \text{utilization}$ seconds at the price of $\text{gpu hourly} / 3600$ dollars per second.

Practical rules:

- Output tokens usually cost more than input tokens. Decode is slow and memory bound, while prefill is fast. That is why many API price lists show input and output prices separately.
- Batching many requests during decode is the main lever. The GPU time is shared, so the cost per token falls roughly with the batch size.
- Utilization matters as much as speed. A GPU that is half idle doubles the price per token.
- Other levers include quantization, speculative decoding, prefix caching (skipping repeated prompts), and cheaper hardware for small models.

### Worked example

Take a GPU that costs 3.60 dollars per hour, which is 0.001 dollars per second. It runs prefill at 10,000 tokens per second and decode at 50 tokens per second. One request has 1000 input tokens and 500 output tokens.

- Prefill time: $1000 / 10000 = 0.1$ s.
- Decode time: $500 / 50 = 10$ s.
- Total GPU time: $0.1 + 10 = 10.1$ s.
- Cost at full utilization: $10.1 \cdot 3.60 / 3600 = 0.0101$ dollars.
- Decode is 10 of the 10.1 seconds, about 99% of the time.
- Cost at utilization 0.5: $10.1 / 0.5 \cdot 3.60 / 3600 = 0.0202$ dollars.
- Cost per million tokens for a GPU making 1000 tokens per second with no idle time: $3.60 / (1000 \cdot 3600) \cdot 10^{6} = 1.00$ dollar.

### Common mistakes

- Multiplying by utilization instead of dividing. Idle time is paid for, so the cost goes up when utilization goes down.
- Using one average speed for the whole request. Prefill and decode run at very different speeds, and the two phases must be timed separately.
- Judging the price of a request run alone on the GPU. Batching changes the tokens per second, and so the price.

### Where this shows up in real systems

Serving providers set their prices from the cost per token of their own hardware. Any saving on tokens per second, such as batching or a smaller model, lowers that cost directly.

### Sources

- [Efficiently Scaling Transformer Inference](https://arxiv.org/abs/2211.05102)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

`tokens_per_hour` converts the rate to an hourly amount. `cost_per_million` divides the hourly price by the tokens in an hour and scales to a million. `solve` adds the prefill and decode seconds, divides by the utilization to include idle time, and multiplies by the price per second.
