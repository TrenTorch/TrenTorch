# Low-Bit Quantization: INT4, NF4 & FP8

## Group-wise INT4

Four bits give 16 codes, 15 of them used by the signed range $-7 \dots 7$. With so few steps, one outlier in a row of 4,096 weights sets a step so coarse that most of the row rounds to 0. The remedy is to shrink what shares a scale:

$$s_{o,g} = \frac{\max_{i \in g} |W_{oi}|}{7}, \qquad q_{oi} = \text{clip}\big(\text{round}(W_{oi}/s_{o,g}), -7, 7\big)$$

with groups $g$ of 32, 64 or 128 consecutive weights in a row. An outlier now damages only its own group.

The scales cost memory. One FP16 scale per 128 weights adds $16/128 = 0.125$ bits per weight. Per 32 weights it adds 0.5 bits, so "INT4 with groups of 32" is really 4.5 bits.

::viz quantizer | Set 4 bits, push the outlier, then shrink the group

GPTQ and AWQ are methods for **choosing** the low-bit weights well, using calibration data, on top of this same storage format. GPTQ corrects the not-yet-quantised weights to offset each rounding error. AWQ rescales the channels that large activations make important before rounding. Plain round-to-nearest at 4 bits, as in the exercise, is noticeably worse than either.

_Practice:_ [Group-Wise INT4 Weight Quantization](problem:inf-quant-int4-groupwise)

## NormalFloat4

A uniform grid spends its levels evenly across $[-1, 1]$. Pretrained weights are not spread evenly: after block scaling they look roughly Gaussian, dense near zero and sparse at the ends.

**NF4** (from QLoRA) uses 16 fixed, unevenly spaced levels derived from quantiles of a normal distribution, with 0 among them:

::figure nf4-levels | NF4 puts its resolution where the weights are.

$$s = \max_{i \in b} |w_i|, \qquad c_i = \arg\min_j \Big|\frac{w_i}{s} - \ell_j\Big|, \qquad \hat w_i = s\, \ell_{c_i}$$

Only the 4-bit codes and one scale per block are stored. The table $\ell$ is a constant shared by everything, so it costs nothing per weight.

Dividing by the block maximum maps the extremes exactly onto $\pm 1$. NF4 was designed for QLoRA fine-tuning, where the frozen base model is stored in 4 bits and dequantised to 16 bits inside each matmul.

_Practice:_ [NF4 Quantization](problem:lm-nf4-normalfloat)

## Block-wise FP8

FP8 **E4M3** is a floating-point format: 1 sign bit, 4 exponent bits, 3 mantissa bits, largest finite value 448.

::figure fp8-bits | The exponent gives range, the mantissa gives precision.

Integer formats have a constant **absolute** step. Floating point has a roughly constant **relative** step: near 400 neighbouring values are 32 apart, near 1 they are 0.125 apart. A small value beside a large one keeps about the same number of significant digits, down to the subnormal range below $2^{-6}$.

A tile-wise scale maps the block maximum onto 448 so the whole format is used:

$$s = \frac{\max |W_{\text{block}}|}{448}, \qquad \hat W = \text{fp8}(W_{\text{block}}/s)\cdot s$$

DeepSeek-V3 trains with scales over tiles of 1×128 for activations and 128×128 for weights.

The exercise **simulates** FP8 by rounding the mantissa returned by `np.frexp`, which lies in $[0.5, 1)$, to steps of $2^{-3}$. That keeps one bit less than hardware E4M3, which has an implicit leading bit plus 3 stored bits. Use it to learn the structure of tile scaling, not to measure FP8 error.

_Practice:_ [Block-Wise FP8 (E4M3-style) Quantization](problem:inf-quant-fp8-blockwise)

## Choosing a format

| Format         | Bytes per weight | Speeds up decode | Speeds up prefill               |
| -------------- | ---------------- | ---------------- | ------------------------------- |
| FP16 / BF16    | 2                | baseline         | baseline                        |
| FP8            | 1                | yes              | yes, with FP8 tensor cores      |
| INT4 (grouped) | about 0.5        | most             | usually not: expands to 16 bits |

On an H100, FP8 tensor cores have twice the FP16 peak. That is the difference between a format that only saves bytes and one the arithmetic units consume directly. Whatever you choose, evaluate on your own task: an average benchmark can hide a large loss on long context or code.

## The error budget

Model rounding error as uniform on $[-s/2, s/2]$ and independent across weights. Its variance is $s^2/12$. For one output $y = \sum_j x_j w_j$, the error $\sum_j x_j e_j$ has standard deviation

$$\sigma_y = \frac{s}{\sqrt{12}}\, \lVert x \rVert_2$$

Three things follow:

- Error scales linearly with the step $s$, so anything that lowers the block maximum lowers error in proportion.
- With a fixed range, each extra bit roughly halves $s$, which is about 6 dB of signal-to-noise ratio. Going from 8 to 4 bits multiplies the step by $127/7 \approx 18$.
- Large activation channels dominate $\lVert x \rVert$. Weights multiplying them matter most, which is the observation AWQ exploits.

The independence assumption is what calibration methods break on purpose. Rounding error is not noise you must accept: since the goal is a small $\lVert X W - X \hat W \rVert$ on real activations $X$, choosing some weights to round the "wrong" way can cancel the error made by others. That is a lattice problem, hard to solve exactly, and GPTQ solves it greedily, one column at a time, using second-order information from $X^\top X$.

## A worked example: fitting a 70B model on one GPU

A 70-billion-parameter model in FP16 is 70 × 10⁹ × 2 B = **140 GB**, which does not fit on one 80 GB GPU. Quantised to INT4 with groups of 128 (one FP16 scale per group), each weight costs 4 + 16/128 = 4.125 bits, so the weights take 70 × 10⁹ × 4.125 / 8 ≈ **36 GB**. That fits, with about 40 GB left for the KV cache. Reading 36 GB per token at 3.35 TB/s takes about 10.8 ms instead of 41.8 ms, so a single user can get close to 4× the tokens per second, while prefill stays about as slow as before.

## Common mistakes

- **Counting only the 4 bits** and forgetting the scales. Small groups can add half a bit per weight.
- **Expecting a prefill speed-up** from weight-only INT4.
- **Comparing formats on one benchmark.** Long-context and code tasks can degrade more than the average suggests.
- **Quantising activations like weights.** Activations have large outlier channels and need different treatment (scaling, or keeping some channels in higher precision).
- **Using plain FP8 without a scale.** Values beyond 448 saturate or overflow.

## In real systems

GPTQ and AWQ checkpoints are standard on model hubs and load in vLLM, TensorRT-LLM and llama.cpp (which has its own 4-bit block formats). NF4 is the default in the bitsandbytes library used for QLoRA fine-tuning. FP8 is used for both training and serving on H100 and newer GPUs: DeepSeek-V3 trained with block-scaled FP8, and serving engines offer FP8 weights and FP8 KV caches.

## Check yourself

1. What is the effective bits per weight for INT4 with one FP16 scale per 64 weights?
2. Why does NF4 reduce error on bell-shaped weights but not on uniformly spread ones?
3. What stays roughly constant in floating-point rounding, the absolute or relative error?
4. Why might INT4 weights leave prefill speed unchanged?
5. Why can rounding a weight away from its nearest level reduce output error?

<details class="answers">
<summary>Show answers</summary>

1. $4 + 16/64 = 4.25$.
2. Its levels are dense near zero. Uniform data would be better served by uniform spacing.
3. The relative error.
4. Prefill is compute-bound, and the weights are dequantised to 16 bits before multiplying.
5. What matters is the error of the weighted sum on real activations, and a deliberate error in one weight can offset errors in correlated weights.

</details>
