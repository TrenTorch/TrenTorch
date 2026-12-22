---
name: lm-nf4-normalfloat
title: NF4 Quantization
tags: [quantization, nf4, qlora]
difficulty: Advanced
---

## Statement

### The problem, from first principles

Uniform 4-bit quantization spaces its 16 levels evenly, but trained weights are not spread evenly: they follow a bell curve, with most values near zero and few near the extremes. Evenly spaced levels waste resolution on the sparse tails and give too little to the crowded middle. **NF4** (NormalFloat 4) places its 16 levels at the _quantiles_ of a standard normal distribution, so each level is used about equally often. Weights are processed in blocks: each block is divided by its own absolute maximum so it lies in `[-1, 1]`, snapped to the nearest NF4 level, and stored as a 4-bit code plus one scale per block.

### From theory to code

Implement `nf4_quantize` and `nf4_dequantize`.

### Constraints

- Use the fixed 16-entry table `NF4_LEVELS` provided in the starter, sorted ascending from `-1.0` to `1.0` with an exact `0.0`.
- `nf4_quantize(w, block_size)`: `w` is a 1-D float array whose length is divisible by `block_size`. For each consecutive block compute `scale = max(|block|)`, normalize `block / scale` (use scale `1.0` for an all-zero block), and assign each value the index of the nearest NF4 level (lowest index on ties). Return `(codes, scales)` with `codes` an integer array of the same length as `w` and `scales` of length `len(w) / block_size`.
- `nf4_dequantize(codes, scales, block_size)` returns `NF4_LEVELS[codes] * scale_of_its_block`.

### Hints

<details>
<summary>Hint 1</summary>

`np.abs(x[:, None] - NF4_LEVELS[None, :]).argmin(axis=1)` finds the nearest level; `argmin` breaks ties toward the lowest index.

</details>

<details>
<summary>Hint 2</summary>

Reshape to `(num_blocks, block_size)` so the per-block maximum is one reduction.

</details>

## Theory

### The simple version

Picture a ruler for measuring people's heights. Most people are near the average. A ruler with evenly spaced marks wastes many marks on heights nobody has. Packing the marks tightly in the middle measures the same people better, with the same number of marks.

NF4 does this for model weights. Trained weights cluster near zero. A 4-bit code has 2 to the power 4 = 16 possible values, so NF4 places its 16 levels where most weights fall.

### The formula

$$
s_b = \max_{i\in b}|w_i|, \qquad q_i = \arg\min_j \big|\tfrac{w_i}{s_b} - \ell_j\big|, \qquad \hat w_i = \ell_{q_i}\, s_b
$$

Symbols: $w_i$ is one weight. $b$ is a block, a group of consecutive weights that share one scale. $s_b$ is the block's scale, the largest absolute value in the block. $\ell_j$ is the $j$-th of the 16 NF4 levels, running from $-1$ to $1$. $q_i$ is the code for weight $i$, the index (0 to 15) of the level closest to the normalized weight $w_i / s_b$. $\hat w_i$ is the weight rebuilt from its code. The levels are roughly the quantiles of a standard normal distribution (a bell curve with mean 0 and spread 1), rescaled to the range from $-1$ to $1$. The tests in this note check that NF4 beats evenly spaced 4-bit levels on bell-curve data.

### Worked example

Use one block of four weights, [0.3, -1.7, 0.2, 0.9], with block size 4.

1. Scale: the largest absolute value is 1.7, so $s_b = 1.7$.
2. Normalize: 0.3 / 1.7 = 0.17647, -1.7 / 1.7 = -1, 0.2 / 1.7 = 0.11765, 0.9 / 1.7 = 0.52941.
3. Nearest level: 0.17647 goes to 0.16093 (code 9). -1 goes to -1 (code 0). 0.11765 goes to 0.07958 (code 8). 0.52941 goes to 0.56262 (code 13).
4. Rebuild: 0.16093 * 1.7 = 0.27358, -1 * 1.7 = -1.7, 0.07958 * 1.7 = 0.13529, 0.56262 * 1.7 = 0.95645.
5. Errors: -0.02642, 0.00000, -0.06471, +0.05645.

The largest weight, -1.7, comes back exactly. It always does, because it maps to level -1.

Storage cost: each weight takes 4 bits. Each block also stores one 32-bit scale. With blocks of 64 weights, the scale adds 32 / 64 = 0.5 bits per weight, so the total is 4.5 bits per weight. That is 4.5 / 16 = 28% of the 16-bit size, or about 3.6 times smaller. With blocks of only 4 weights, the scale would add 32 / 4 = 8 bits per weight, for a total of 12 bits. Block size is a real tradeoff.

### How this is done in practice

The QLoRA paper introduced NF4 and uses blocks of 64 weights. It also quantizes the block scales, which it calls double quantization. The `bitsandbytes` library offers NF4 as a 4-bit option. Weights are stored in 4 bits and turned back into 16-bit numbers just before each matrix multiply.

### Common mistakes

- **Thinking NF4 is just int4 with a different scale.** Int4 spaces its levels evenly. NF4 spaces them by quantile, so they follow the weight distribution.
- **Forgetting the scales.** The 4-bit codes mean nothing without the scale of their block.
- **Using one scale for a whole tensor.** A single large weight would set the scale so high that most small weights round toward zero. Blocks keep that damage local.
- **Dividing by zero in an all-zero block.** The code uses scale 1.0 in that case, so the block decodes to zeros.
- **Reading the test baseline too strictly.** The uniform comparison in the test uses the integers -7 to 7 divided by 7. That is 15 evenly spaced levels, not 16.

### Where this shows up in real systems

QLoRA uses NF4 to fine-tune large language models on a single GPU. The base model stays frozen in NF4, and only small adapter matrices are trained in 16-bit.

### Sources

- [QLoRA (introduces NF4)](https://arxiv.org/abs/2305.14314)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

The function normalizes each block, snaps to the nearest table entry and keeps the scale. The test comparing NF4 with evenly spaced levels on normally distributed data is the empirical reason the format exists.
