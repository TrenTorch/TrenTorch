---
name: inf-prefill-decode-bottleneck
title: Prefill vs Decode Bottleneck Analysis
tags: ['inf']
difficulty: Intermediate
---

## Statement

### The problem

Generating text has two phases with opposite bottlenecks.

- **Prefill** processes the whole prompt in one pass: many tokens share one read of the weights, so it does a lot of maths per byte and is **compute bound**.
- **Decode** produces one token per step for each sequence in the batch: every step reads **all the weights** again for only a few tokens, so it is **memory bound**, until the batch is big enough.

Model a forward pass of a model with `params` parameters over `tokens` tokens: it does `2 * params * tokens` FLOPs and reads the weights once, `params * itemsize` bytes (the KV cache and activations are ignored). Its time is the slower of `flops / peak_flops` and `bytes / bandwidth`.

Implement four functions. The signatures are already in the editor.

- `step_time(params, tokens, peak_flops, bandwidth, itemsize)` returns that time in seconds.
- `bound(params, tokens, peak_flops, bandwidth, itemsize)` returns `"compute"` if the compute time is **at least** the memory time, else `"memory"`.
- `crossover_tokens(peak_flops, bandwidth, itemsize)` returns the smallest whole number of tokens per pass for which the pass is compute bound. Use `ceil(x - 1e-9)` to avoid floating point noise.
- `solve(params, prompt_tokens, batch, peak_flops, bandwidth, itemsize)` returns `{"prefill": (time, bound), "decode_step": (time, bound)}`, where prefill is one pass over `prompt_tokens` tokens and a decode step is one pass over `batch` tokens (one per sequence).

### Example

A 7 billion parameter model in fp16 on a GPU with `peak_flops = 312e12` and `bandwidth = 2e12`:

```python
solve(7e9, 1000, 1, 312e12, 2e12, 2)
# {"prefill": (0.04487, "compute"), "decode_step": (0.007, "memory")}
crossover_tokens(312e12, 2e12, 2)     # 156: from 156 sequences a decode step becomes compute bound
```

### Constraints

- All inputs are positive. Times are floats in seconds.

### Hints

<details>
<summary>Hint 1</summary>

The weights are read **once per pass**, not once per token, so the memory time does not depend on `tokens`, while the compute time grows with it.

</details>

<details>
<summary>Hint 2</summary>

Compute time is at least memory time when `2 * tokens / peak_flops >= itemsize / bandwidth`, so `tokens >= peak_flops * itemsize / (2 * bandwidth)`.

</details>

## Theory

### The simple version

A delivery van that must drive to the warehouse for every trip. With one parcel per trip the driving dominates. With a van full of parcels the loading dominates. Prefill is the full van; one-at-a-time decode is the single parcel.

### Key principles

- Decode time per step is almost **constant** until the batch reaches the crossover, so adding sequences to the batch is nearly free: this is why batching is so effective for LLM serving.
- Prefill of a long prompt can take longer than many decode steps, and when it is mixed into the same batch it stalls the other users. **Chunked prefill** and **disaggregated serving** (separate GPUs for the two phases) address this.
- The two phases want different hardware: compute for prefill, bandwidth and memory for decode.
- Time to first token is the prefill time; the time between tokens is the decode step time.

## Explanation

`step_time` computes the compute time and the memory time of one pass and returns the larger. `bound` reports which one wins. `crossover_tokens` solves `compute time = memory time` for the token count and rounds up with a small tolerance. `solve` applies the functions to the prefill pass (`prompt_tokens` tokens) and to a decode step (`batch` tokens).
