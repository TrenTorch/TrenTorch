---
name: inf-quant-fp8-blockwise
title: 'Block-Wise FP8 (E4M3-style) Quantization'
tags: [inference, quantization, fp8, block-wise]
difficulty: Advanced
---

## Statement

### The problem, from first principles

`[03-groupwise-int4-quantization]`'s INT4 uses a fixed absolute step size within each group, so small values within a group still lose relative precision compared to the group's largest value. FP8 (E4M3: 1 sign bit, 4 exponent bits, 3 mantissa bits) keeps a floating-point-style exponent instead, so its relative precision stays roughly constant across magnitudes. Implement a simplified block-wise FP8 quantization scheme: split a weight matrix into fixed-size 2D blocks, compute one scale per block, and quantize each block's values into a simulated 8-bit floating-point format with 4 exponent bits and 3 mantissa bits.

### From theory to code

```
scale[block] = max(|W[block]|) / 448          -- FP8 E4M3 max representable magnitude
x_scaled = W[block] / scale[block]
x_fp8 = round_to_3_mantissa_bits(x_scaled)     -- simulated via frexp/ldexp
x_hat = x_fp8 * scale[block]
```

### Constraints

- Rows and columns must each be evenly divisible by `block_rows`/`block_cols` respectively.
- One independent scale per 2D block, from that block's max absolute value divided by 448 (E4M3's max magnitude).
- Simulate 3-mantissa-bit rounding on the scaled values using frexp/ldexp (round the frexp mantissa to the nearest 1/16 step, because frexp halves the 1.fff significand).
- Return the simulated-FP8 quantized values (still floats, since FP8 isn't a native NumPy dtype), the per-block scale matrix, and the dequantized reconstruction.

### Hints

<details>
<summary>Hint: Simulating FP8 rounding</summary>

`np.frexp` splits a float into a mantissa in `[0.5, 1)` and an integer exponent, round the mantissa to `2**-3` granularity, then reconstruct with `np.ldexp`. Compute one scale per 2D tile using nested reshaping similar to group-wise quantization, but over 2 axes instead of 1.

</details>

## Theory

### The simple version

An INT8 or INT4 format has evenly spaced levels. Its step size is the same for every value. A value near the top of the range is stored well, but a value near zero can lose almost all its precision.

FP8 works like a floating-point number. It keeps a few bits for the exponent (how big the number is) and a few bits for the mantissa (the digits of the number). The E4M3 layout has 1 sign bit, 4 exponent bits, and 3 mantissa bits. Its levels are close together for small values and farther apart for large ones. So a small value keeps about as many useful digits as a large one, which is the point of using FP8.

### The formula

The block scale maps the largest value in each 2D block to 448, which is the largest number E4M3 can hold. Then each scaled value is rounded. The rounding keeps only a few mantissa bits.

$$
\text{scale}_{\text{block}} = \frac{\max(|W_{\text{block}}|)}{448} \qquad x_{\text{fp8}} = \operatorname{round\_to\_3\_mantissa\_bits}\!\left(\frac{W_{\text{block}}}{\text{scale}_{\text{block}}}\right) \qquad \hat{x} = x_{\text{fp8}} \cdot \text{scale}_{\text{block}}
$$

The rounding works like this. NumPy's `frexp` splits a number into $m \cdot 2^e$, where $m$ lies in $[0.5, 1)$. The stored value of E4M3 is $1.fff \cdot 2^{e-1}$ with 3 fraction bits $fff$, so $m$ is that significand divided by 2. That means the grid for $m$ is a multiple of $1/16$ (8 levels per power of two). The code rounds $m$ to the nearest multiple of $1/16$ and rebuilds the number with `ldexp`.

Scaling each small 2D block on its own keeps an outlier local. A single large value only changes the scale of its own block. One global scale would make the whole matrix coarser.

### Worked example

One block: $W = \begin{bmatrix} 100 & 1 \\ 0.01 & -50 \end{bmatrix}$, with a single 2 by 2 block.

- $\text{scale} = 100 / 448 = 0.223214$.
- Scaled values: $100 \to 448.0$, $1 \to 4.48$, $0.01 \to 0.0448$, $-50 \to -224.0$.

Rounding each scaled value:
- $448.0 = 0.875 \cdot 2^9$. The mantissa 0.875 is already a multiple of $1/16$, so the value stays $448.0$. Dequantized: $100.0$.
- $4.48 = 0.56 \cdot 2^3$. $0.56 / 0.0625 = 8.96$, which rounds to $9$. So the rounded mantissa is $0.5625$, and the value is $0.5625 \cdot 2^3 = 4.5$. Dequantized: $4.5 \times 0.223214 = 1.004464$. Error: $0.004464$, about 0.45 percent of $1.0$.
- $0.0448 = 0.7168 \cdot 2^{-4}$. $0.7168 / 0.0625 = 11.47$, which rounds to $11$. The rounded mantissa is $0.6875$, and the value is $0.6875 \cdot 2^{-4} = 0.04296875$. Dequantized: $0.04296875 \times 0.223214 = 0.009591$. Error: about 4.1 percent of $0.01$.
- $-224.0 = -0.875 \cdot 2^8$, which stays exact. Dequantized: $-50.0$.

For comparison, an INT8 grid with the same block maximum has a step of $100 / 127 = 0.787$. The value $0.01$ would round to $0$. The FP8 version keeps it as $0.0096$.

### How PyTorch actually implements this

This lesson does the rounding by hand with NumPy, so the values are only simulated. NumPy has no FP8 dtype, and the simulated values are stored as floats. PyTorch has a real float8 dtype, `torch.float8_e4m3fn`, which performs this cast for you where the library supports it.

### Common mistakes

- Using INT-style fixed steps and expecting FP8 behavior. FP8 keeps relative precision, not absolute precision.
- Scaling to 127 instead of 448. The FP8 scale must map the block maximum to 448.
- Using a block size that does not divide the matrix. The lesson asserts this.
- Assuming the simulated values are real FP8 storage. They are floats, so no memory is saved in this lesson.
- Rounding the `frexp` mantissa to steps of $1/8$. `frexp` returns the significand divided by 2, so 3 fraction bits need steps of $1/16$. Steps of $1/8$ give only 4 levels per power of two, half of what E4M3 has.
- Treating this as the full format. The simulation does not model E4M3's smallest exponent, subnormal numbers or the exact top of the range, so use it to see how rounding behaves, not to reproduce exact FP8 bits.

### Where this shows up in real systems

FP8 is used in recent accelerators for training and serving large models. Some of these systems scale small 2D blocks of the weights, as this lesson does, so that one outlier does not affect the whole matrix.
### Sources

- [FP8 Formats for Deep Learning](https://arxiv.org/abs/2209.05433)
- [LLM.int8()](https://arxiv.org/abs/2208.07339)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

`np.frexp` decomposes any nonzero float into `mantissa * 2**exponent` with the mantissa confined to `[0.5, 1)`; rounding that mantissa to the nearest multiple of `2**-bits` and reconstructing with `np.ldexp` is precisely what a 3-mantissa-bit floating-point format does; the RELATIVE rounding error stays roughly constant regardless of the exponent, unlike INT quantization's constant ABSOLUTE step size. This is the fundamental difference from `[01-symmetric-int8-quantization]` and `[03-groupwise-int4-quantization]`: those formats have a fixed number of representable VALUES spread linearly across a range, while FP8 has a fixed number of representable SIGNIFICANT DIGITS, spread logarithmically, which is exactly why small values inside a block (e.g. `0.01` next to a block max of `100`) are NOT crushed to zero the way they would be under INT8's linear spacing.
