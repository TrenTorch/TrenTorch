---
name: inf-quant-per-channel
title: 'Per-Channel Weight Quantization for Linear Layers'
tags: [inference, quantization, int8, per-channel]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

`[01-symmetric-int8-quantization]`'s single global scale for an entire weight matrix is dominated by whichever row happens to have the largest values; every OTHER row is then quantized far more coarsely than it needs to be, wasting precision. Implement per-channel (per-output-row) symmetric INT8 quantization for a weight matrix: instead of one global scale for the whole matrix, compute an independent scale for each output channel (row).

### From theory to code

```
scale[o] = max(|W[o, :]|) / 127     for each output channel o
Q[o, :] = clip(round(W[o, :] / scale[o]), -127, 127)
```

### Constraints

- One independent scale per output row (axis=0 of the weight matrix), computed exactly as in symmetric per-tensor quantization but restricted to that row.
- Rows with all-zero weights get scale 0 and an all-zero quantized row.
- Return the quantized integer matrix, the per-row scale vector, and the dequantized reconstruction.

### Hints

<details>
<summary>Hint: Vectorize over rows, don't loop</summary>

Compute `np.max(np.abs(W), axis=1)` to get one max-abs value per row in a single vectorized call. Broadcast each row's scale over its own row when quantizing: `W / scale[:, None]`, not `W / scale`.

</details>

## Theory

### The simple version

Picture a class where one curve is set by the hardest question on the exam. Every other question then gets graded on a curve that is too loose, and the grades stop reflecting what students know. A fairer rule is to grade each question on its own range of answers.

A weight matrix works the same way. Each row is one output channel. One scale for the whole matrix is set by the row with the largest values. Every other row then gets rounded much more coarsely than it needs. Per-channel quantization gives each row its own scale, so each row uses the full set of 255 INT8 levels that fit its own values.

### The formula

Here $W_{o,:}$ is row $o$ of the weight matrix, which holds the weights for output channel $o$. The $\operatorname{clip}$ and $\operatorname{round}$ functions work as before: keep values in range and round to whole numbers.

$$
\text{scale}_o = \frac{\max(|W_{o,:}|)}{127} \qquad Q_{o,:} = \operatorname{clip}\big(\operatorname{round}(W_{o,:} / \text{scale}_o),\ -127,\ 127\big)
$$

A linear layer computes $y_o = \sum_i W_{o,i}\, x_i$, where $x$ is the input. Each output $y_o$ uses only row $o$. If the row has its own scale, the scale can be pulled out of the sum: $y_o \approx \text{scale}_o \cdot \sum_i Q_{o,i}\, x_i$. So the only extra work at inference is one multiply per output channel after the integer matmul.

### Worked example

Weight matrix with two rows: $W = \begin{bmatrix} 10.0 & -10.0 \\ 0.1 & -0.15 \end{bmatrix}$.

Per-tensor (one scale for the whole matrix): $\text{scale} = 10.0 / 127 = 0.078740$.
- Row 1: $0.1 / 0.078740 = 1.27$, which rounds to $1$. $-0.15 / 0.078740 = -1.905$, which rounds to $-2$.
- Dequantized row 1: $[0.078740, -0.157480]$. Errors: $0.021260$ and $0.007480$. The first value is off by about 21 percent.

Per-channel (one scale per row): row 1 gets $\text{scale}_1 = 0.15 / 127 = 0.001181$.
- $0.1 / 0.001181 = 84.67$, which rounds to $85$. $-0.15 / 0.001181 = -127$.
- Dequantized row 1: $85 \times 0.001181 = 0.100394$ and $-0.15$. Errors: $0.000394$ and $0$.

Row 0 keeps its own scale $10.0 / 127$, so its values are exact: $[10.0, -10.0]$. The small row is now stored accurately, and the big row is unaffected.

### How PyTorch actually implements this

```python
def solve(W):
    import torch
    max_abs = W.abs().max(dim=1).values
    scale = torch.where(max_abs > 0, max_abs / 127.0, torch.zeros_like(max_abs))
    safe_scale = torch.where(scale == 0, torch.ones_like(scale), scale)
    Q = torch.clamp(torch.round(W / safe_scale[:, None]), -127, 127)
    Q = torch.where((scale == 0)[:, None], torch.zeros_like(Q), Q).to(torch.int32)
    return Q, scale, Q.float() * scale[:, None]
```

Per-channel scales are a common choice for weights. The cost is one float per row, which is small next to the matrix itself. The gain is lower error than one scale for the whole matrix.

### Common mistakes

- Using one scale for the whole matrix when the rows differ a lot in size.
- Reducing over the wrong axis. `max(abs(W), axis=0)` gives one value per column, which is not per output channel. Reduce over the columns of each row.
- Dividing by `scale` instead of `scale[:, None]`. That divides by the wrong thing when the shapes do not line up, and it does not give each row its own scale.
- Forgetting zero rows. A row of zeros has a scale of 0, so it needs a guard.

### Where this shows up in real systems

Per-channel scales are a standard choice for INT8 weight quantization of linear layers. GPTQ and AWQ use finer scales, as the next lesson covers. LLM.int8() and SmoothQuant are useful background reading on int8 inference.

### Sources

- [LLM.int8()](https://arxiv.org/abs/2208.07339)
- [GPTQ](https://arxiv.org/abs/2210.17323)
- [SmoothQuant](https://arxiv.org/abs/2211.10438)

## Explanation

Broadcasting `scale[:, None]` applies exactly one scalar per row across that row's `in_features` columns, which is mathematically identical to running the single-tensor symmetric quantization routine independently on each row, but expressed as one vectorized operation instead of a Python loop over rows. This is why per-channel quantization is "free" at inference: since each output channel's dequantization is just multiplying that channel's raw INT8 accumulator by its own scale, the extra cost versus per-tensor quantization is a single elementwise multiply after the matmul, not a fundamentally more expensive operation.
