---
name: inf-quant-int4-groupwise
title: 'Group-Wise INT4 Weight Quantization (GPTQ/AWQ-style)'
tags: [inference, quantization, int4, group-wise]
difficulty: Advanced
---

## Statement

### The problem, from first principles

INT4 has only 16 representable levels (`-7..7` signed, using symmetric quantization), so a single scale per row (`[02-per-channel-weight-quantization]`'s approach) is often too coarse: any local variation in magnitude within a row gets quantized very lossily. Implement group-wise ("group quantization") INT4 weight quantization: split each row of a weight matrix into fixed-size contiguous groups along the input dimension, and quantize each group with its own independent scale; the scheme used by popular INT4 weight-only quantization methods (GPTQ, AWQ) in production LLM serving.

### From theory to code

```
scale[o, g] = max(|W[o, g*group_size:(g+1)*group_size]|) / 7
Q[o, i] = clip(round(W[o, i] / scale[o, i // group_size]), -7, 7)
```

### Constraints

- `in_features` must be divisible by `group_size`.
- Each contiguous group of `group_size` input features (per row) gets its own scale, computed the same way as symmetric quantization restricted to that group.
- INT4 signed symmetric range is `[-7, 7]`.
- Return the quantized matrix, the `(out_features, n_groups)` scale matrix, and the dequantized reconstruction.

### Hints

<details>
<summary>Hint: Reshape, don't loop over groups</summary>

Reshape each row's `in_features` values into `(n_groups, group_size)` to compute all group scales with one `np.max(np.abs(...), axis=-1)` call instead of a nested Python loop. Assume `in_features` already divides evenly by `group_size`; no ragged final group in this simplified scheme.

</details>

## Theory

### The simple version

Per-channel quantization (`[02-per-channel-weight-quantization]`) gives each row of a weight matrix its own scale. Group-wise quantization goes one step further. It cuts each row into small groups of consecutive input features, and gives each group its own scale. Even inside one row, weight sizes can change a lot from one stretch of inputs to the next.

INT4 makes this matter more. An INT4 value holds only a few levels. The code uses -7 to 7, which is 15 levels. The value -8 is left out so the range stays symmetric around 0. With so few levels, one scale for a whole row often spends the levels on a few large values. Small values then round to 0. Smaller groups let each stretch of the row use its own levels.

### The formula

Let `gs` be the group size. Group `g` covers input columns `g * gs` up to `(g + 1) * gs - 1`. The scale of group `g` in row `o` is the largest absolute value in that group, divided by 7. The $\lfloor i / \text{gs} \rfloor$ term gives the group number that contains column $i$.

$$
\text{scale}_{o,g} = \frac{\max\big(|W_{o,\ g \cdot \text{gs}\,:\,(g+1)\cdot \text{gs}}|\big)}{7} \qquad Q_{o,i} = \operatorname{clip}\!\left(\operatorname{round}\!\left(\frac{W_{o,i}}{\text{scale}_{o,\ \lfloor i / \text{gs} \rfloor}}\right),\ -7,\ 7\right)
$$

The cost is extra metadata. A row now stores `in_features / group_size` scales instead of one. `group_size` is a trade-off. Smaller groups give lower error but more scales to store. As an example, if each scale takes 16 bits and a group holds 128 weights, the scales add $16 / 128 = 0.125$ bits per weight.

### Worked example

One row: $W = [1.0,\ 1.5,\ -12.0,\ -20.0]$, with `group_size = 2`.

Option A, one scale for the whole row: $\text{scale} = 20 / 7 = 2.857143$.
- $1.0 / 2.857 = 0.35$, which rounds to $0$. $1.5 / 2.857 = 0.525$, which rounds to $1$.
- $-12.0 / 2.857 = -4.2$, which rounds to $-4$. $-20.0$ gives $-7$.
- Dequantized: $[0,\ 2.857143,\ -11.428571,\ -20.0]$. The first two values are off by $1.0$ and $1.357$.

Option B, two groups of two:
- Group 0, $[1.0, 1.5]$: $\text{scale} = 1.5 / 7 = 0.214286$. $1.0 / 0.214286 = 4.67$, which rounds to $5$. $1.5$ gives $7$. Dequantized: $[1.071429,\ 1.5]$. Largest error: $0.071429$, which is below $\text{scale}/2 = 0.107143$.
- Group 1, $[-12.0, -20.0]$: $\text{scale} = 20 / 7 = 2.857143$. $-12.0 / 2.857 = -4.2$, which rounds to $-4$. $-20.0$ gives $-7$. Dequantized: $[-11.428571,\ -20.0]$. Largest error: $0.571429$.

### How PyTorch actually implements this

```python
def solve(W, group_size):
    import torch
    out_features, in_features = W.shape
    n_groups = in_features // group_size
    Wg = W.view(out_features, n_groups, group_size)
    max_abs = Wg.abs().amax(dim=-1)
    scale = torch.where(max_abs > 0, max_abs / 7.0, torch.zeros_like(max_abs))
    safe_scale = torch.where(scale == 0, torch.ones_like(scale), scale)
    Qg = torch.clamp(torch.round(Wg / safe_scale[:, :, None]), -7, 7)
    Qg = torch.where((scale == 0)[:, :, None], torch.zeros_like(Qg), Qg).to(torch.int32)
    W_hat = (Qg.float() * scale[:, :, None]).view(out_features, in_features)
    return Qg.view(out_features, in_features), scale, W_hat
```

The reshape to `(out_features, n_groups, group_size)` lets one call compute every group's scale. Real INT4 weight methods, such as GPTQ and AWQ, use this same kind of grouping. A group size of 128 is a common default in those methods. The code above stores the INT4 values as int32 for simplicity. Real kernels pack two 4-bit values into one byte.

### Common mistakes

- Grouping along the wrong axis. Groups run along the input features, which are the columns of each row.
- Forgetting the divisibility rule. `in_features` must divide evenly by `group_size`, because this lesson has no short last group.
- Leaving out the scale metadata when counting bits per weight. The scales cost storage too.

### Where this shows up in real systems

4-bit weight-only LLM serving commonly uses group-wise scales. GPTQ and AWQ are the two methods named in this lesson.

### Sources

- [GPTQ](https://arxiv.org/abs/2210.17323)
- [AWQ](https://arxiv.org/abs/2306.00978)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

Reshaping `in_features` into `(n_groups, group_size)` turns "quantize each contiguous group independently" into a single axis-wise reduction (`max(abs(.), axis=-1)`) plus a broadcasted division, mathematically the same as looping over groups and quantizing each one separately, just vectorized. This reshape-then-reduce pattern is the same trick used throughout this track (per-channel quantization reduces over columns, block-wise FP8 quantization in `[04-blockwise-fp8-quantization]` reduces over 2D tiles); the granularity of quantization is entirely a question of which axis (or axes) the max-reduction happens over before broadcasting the resulting scale back out.
