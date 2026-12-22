---
name: inf-quant-int8-symmetric
title: 'Symmetric INT8 Quantization'
tags: [inference, quantization, int8]
difficulty: Beginner
---

## Statement

### The problem, from first principles

Storing and computing with 32-bit floats is expensive at inference time, most of that precision is unnecessary for a model that's already trained. Implement symmetric (zero-point-free) INT8 quantization and dequantization for a single tensor: find a scale that maps the tensor's largest-magnitude value to the INT8 range, quantize, and reconstruct an approximation.

### From theory to code

```
scale = max(|x|) / 127
q = clip(round(x / scale), -127, 127)
x_hat = q * scale
```

### Constraints

- `scale = max(abs(x)) / 127`, with `scale = 0` handled explicitly when the tensor is all zeros.
- Quantized values are clipped to the inclusive range `[-127, 127]` as integers.
- Dequantized reconstruction is `q * scale`.
- Return the quantized integer tensor, the scale used, and the dequantized reconstruction.

### Hints

<details>
<summary>Hint: All-zero tensors and rounding order</summary>

Guard against an all-zero tensor: if `max|x|` is 0, scale should be treated as 0 and every quantized value is 0, avoiding a division by zero. Round-then-clip, in that order, clipping before rounding can shift a borderline value across the boundary incorrectly.

</details>

## Theory

### The simple version

A float32 number takes 4 bytes. An INT8 number takes 1 byte and can only be a whole number from -128 to 127. Quantization is the rule that maps each float to one of those whole-number levels, so the model takes less memory.

Think of compressing a photo's colors down to 255 shades. You pick the brightest pixel as the reference. Each pixel's brightness is written as a fraction of that reference, and rounded to the nearest shade. Symmetric INT8 works the same way. The largest absolute value in the tensor is the reference. Every value is divided by a scale so that the reference lands at 127. Each result is rounded to a whole number. To get the values back, multiply by the scale again. The result is close to the original, but not exact.

### The formula

Here $\max(|x|)$ is the largest absolute value in the tensor, so the sign is ignored. The $\operatorname{round}$ function rounds to the nearest whole number. The $\operatorname{clip}$ function keeps values inside $[-127, 127]$. The result $\hat{x}$ (read "x hat") is the approximate value we get back.

$$
\text{scale} = \frac{\max(|x|)}{127} \qquad q = \operatorname{clip}\big(\operatorname{round}(x / \text{scale}),\ -127,\ 127\big) \qquad \hat{x} = q \cdot \text{scale}
$$

The range is -127 to 127, not -128 to 127. Dropping -128 keeps the range symmetric around 0, so positive and negative values get the same number of levels. Because there is no zero-point offset, `0.0` always maps to exactly `0` in INT8.

The error is $x - \hat{x}$. Because the largest value maps to exactly 127, no value is clipped. Each value is rounded to the nearest level, so the error is at most half a step: $|x - \hat{x}| \le \text{scale}/2$. The error therefore depends on the tensor's own range. A tensor with small values gets a small scale and a small error. A tensor with one large outlier gets a large scale, and all its other values lose precision.

### Worked example

Tensor $x = [0.5, -2.0, 0.3]$.

- $\max(|x|) = 2.0$, so $\text{scale} = 2.0 / 127 = 0.015748$.
- $0.5 / 0.015748 = 31.75$, which rounds to $32$. Dequantized: $32 \times 0.015748 = 0.503937$. Error: $0.003937$.
- $-2.0 / 0.015748 = -127.0$, which is exactly $-127$. Dequantized: $-2.0$. Error: $0$.
- $0.3 / 0.015748 = 19.05$, which rounds to $19$. Dequantized: $19 \times 0.015748 = 0.299213$. Error: $0.000787$.

So $q = [32, -127, 19]$ and $\hat{x} = [0.503937, -2.0, 0.299213]$. The largest error is $0.003937$, which is below $\text{scale}/2 = 0.007874$, as the formula says.

### How PyTorch actually implements this

```python
def solve(x):
    import torch
    max_abs = x.abs().max().item() if x.numel() > 0 else 0.0
    scale = max_abs / 127.0 if max_abs > 0 else 0.0
    q = torch.zeros_like(x, dtype=torch.int32) if scale == 0 else torch.clamp(torch.round(x / scale), -127, 127).to(torch.int32)
    return q, scale, q.float() * scale
```

`torch.quantize_per_tensor` is PyTorch's built-in quantization function. It uses a related affine scheme, which also has a zero point. The symmetric scheme here has no zero point, so it is simpler.

### Common mistakes

- Dividing by zero for an all-zero tensor. Guard the case where the largest value is 0.
- Using 128 as the top level. That makes the range lopsided, since -128 has no positive partner.
- Forgetting to keep the scale. Without it, the integers cannot be turned back into floats.
- Clipping before rounding. Round first, then clip, as the formula does.

### Where this shows up in real systems

Weight-only INT8 quantization of linear layers is a common use. LLM.int8() keeps a few outlier features in higher precision, because a single scale for a whole tensor can be spoiled by those outliers. SmoothQuant moves some of the difficulty from activations to weights before quantizing.

### Sources

- [LLM.int8()](https://arxiv.org/abs/2208.07339)
- [SmoothQuant](https://arxiv.org/abs/2211.10438)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

Dividing by `scale = max(|x|)/127` maps the largest-magnitude value in `x` to exactly ±127 (the edge of the INT8 range) and every other value proportionally inside it, so rounding to the nearest integer introduces an error no larger than half of one quantization step (`scale/2`) anywhere in the tensor. This is why symmetric quantization's error scales with the tensor's OWN dynamic range rather than a fixed constant: a tensor with small values gets a small `scale` and correspondingly small absolute error, while a tensor with one huge outlier gets a large `scale`, which is exactly the failure mode `[02-per-channel-weight-quantization]` addresses by giving each row its own scale instead of sharing one across a whole matrix.
