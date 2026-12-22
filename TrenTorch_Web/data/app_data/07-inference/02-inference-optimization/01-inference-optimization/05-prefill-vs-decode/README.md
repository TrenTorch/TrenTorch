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

Think of a delivery van that must drive to the warehouse for every trip. With one parcel per trip, the driving takes all the time. With a van full of parcels, the loading takes the time. Prefill is the full van: the whole prompt goes through the model in one pass. Decode with a small batch is the single parcel: each pass makes one new token per sequence.

### Key principles

The model is a forward pass over `tokens` tokens, for a model with `params` parameters, stored with `itemsize` bytes per number. The pass does

$$\text{flops} = 2 \cdot \text{params} \cdot \text{tokens}$$

FLOPs. It reads all the weights once, which is $\text{params} \cdot \text{itemsize}$ bytes, no matter how many tokens there are. The time of the pass is the slower of its compute time and its memory time:

$$t_{\text{compute}} = \frac{2 \cdot \text{params} \cdot \text{tokens}}{\text{peak\_flops}} \qquad t_{\text{memory}} = \frac{\text{params} \cdot \text{itemsize}}{\text{bandwidth}}$$

$$t = \max\left(t_{\text{compute}},\ t_{\text{memory}}\right)$$

The compute time grows with the tokens, but the memory time does not. So there is a **crossover**, the token count where the two times are equal:

$$\text{tokens}_{\text{cross}} = \frac{\text{peak\_flops} \cdot \text{itemsize}}{2 \cdot \text{bandwidth}}$$

Prefill is one pass over `prompt_tokens` tokens. A decode step is one pass over `batch` tokens, one per sequence. A long prompt sits above the crossover, so prefill is compute bound. A decode step with a small batch sits below it, so decode is memory bound.

Practical rules:

- Decode time per step is almost **constant** until the batch reaches the crossover. Adding sequences to the batch then costs almost nothing extra. This is why batching works so well for LLM serving.
- A long prefill can take longer than many decode steps. If it is mixed into the same batch, it stalls the other users. **Chunked prefill** and **disaggregated serving** (separate GPUs for the two phases) address this.
- The two phases want different hardware: compute for prefill, bandwidth for decode.
- In this simple model, time to first token is the prefill time, and the time between tokens is the decode step time.

### Worked example

A 7-billion-parameter model in fp16 (`itemsize` = 2), on a chip with `peak_flops` = $312 \times 10^{12}$ and `bandwidth` = $2 \times 10^{12}$. The crossover is $312 \times 10^{12} \cdot 2 / (2 \cdot 2 \times 10^{12}) = 156$ tokens.

- Prefill, 1000 tokens. Compute: $2 \cdot 7 \times 10^{9} \cdot 1000 / (312 \times 10^{12}) = 0.04487$ s. Memory: $7 \times 10^{9} \cdot 2 / (2 \times 10^{12}) = 0.007$ s. Compute bound, so the pass takes 0.04487 s.
- Decode, batch 1. Compute: $2 \cdot 7 \times 10^{9} \cdot 1 / (312 \times 10^{12}) = 0.0000449$ s. Memory: 0.007 s. Memory bound, so the step takes 0.007 s. This gives one token.
- Decode, batch 512. Compute: $2 \cdot 7 \times 10^{9} \cdot 512 / (312 \times 10^{12}) = 0.02297$ s. Memory: 0.007 s. Compute bound, so the step takes 0.02297 s. This gives 512 tokens.

### Common mistakes

- Thinking decode is slow because of its maths. It is slow because it reads all the weights to make only a few tokens.
- Assuming the memory time shrinks as the batch grows. It does not. The weights are read once per step, whatever the batch size.
- Forgetting what the model leaves out. The KV cache and the activations are ignored here, so real decode steps take longer than this model predicts.
- Reading a step time as a speed. A batch of 512 takes longer per step than a batch of 1, but it makes 512 tokens instead of one.

### Where this shows up in real systems

Serving systems split long prompts into chunks, so that decode steps of other users can run in between. Some systems run the two phases on separate GPUs, so that each phase can use hardware suited to it.

### Sources

- [SARATHI: Efficient LLM Inference by Piggybacking Decodes with Chunked Prefills](https://arxiv.org/abs/2308.16369)
- [DistServe: Disaggregating Prefill and Decoding](https://arxiv.org/abs/2401.09670)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

`step_time` computes the compute time and the memory time of one pass and returns the larger. `bound` reports which one wins. `crossover_tokens` solves `compute time = memory time` for the token count and rounds up with a small tolerance. `solve` applies the functions to the prefill pass (`prompt_tokens` tokens) and to a decode step (`batch` tokens).
