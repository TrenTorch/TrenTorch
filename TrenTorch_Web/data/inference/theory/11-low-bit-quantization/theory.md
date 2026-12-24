# Low-Bit Quantization: INT4, NF4 & FP8

## Group-wise INT4

Four bits give 16 codes, 15 of them used by the signed range $-7 \dots 7$. With so few steps, one outlier in a row of 4,096 weights sets a step so coarse that most of the row rounds to 0. The remedy is to shrink what shares a scale:

$$s_{o,g} = \frac{\max_{i \in g} |W_{oi}|}{7}, \qquad q_{oi} = \text{clip}\big(\text{round}(W_{oi}/s_{o,g}), -7, 7\big)$$

with groups $g$ of 32, 64 or 128 consecutive weights in a row. An outlier now damages only its own group.

The scales cost memory. One FP16 scale per 128 weights adds $16/128 = 0.125$ bits per weight. Per 32 weights it adds 0.5 bits, so "INT4 with groups of 32" is really 4.5 bits.

::figure quantizer-groups | Four-bit quantization of the same eight values with a 12.7 outlier. One scale for all eight gives an RMS error of 0.469, groups of 4 give 0.412 and groups of 2 give 0.259, because the coarse step of 1.81 now applies only to the group that holds the outlier.

GPTQ and AWQ are methods for **choosing** the low-bit weights well, using calibration data, on top of this same storage format. GPTQ corrects the not-yet-quantised weights to offset each rounding error. AWQ rescales the channels that large activations make important before rounding. Plain round-to-nearest at 4 bits, as in the exercise, is noticeably worse than either. Both have their own section below.

### Where the step comes from

Take a signed $b$-bit integer code. Its largest magnitude is $2^{b-1} - 1$, which is 7 for $b = 4$ and 127 for $b = 8$. We want the largest weight in the group to land exactly on the largest code, so $s = \max|w| / (2^{b-1} - 1)$. Rounding then moves each weight by at most $s/2$.

If the leftover error $e$ is spread evenly over $[-s/2, s/2]$, its variance is

$$\int_{-s/2}^{s/2} e^2 \, \frac{de}{s} = \frac{s^2}{12}$$

so the RMS error is $s/\sqrt{12} \approx 0.29\,s$. The error budget below builds on this number. Check it against the figure: for the eight values with the 12.7 outlier, one group gives 0.469, groups of 4 give 0.412 and groups of 2 give 0.259. The coarse step is $12.7/7 = 1.81$.

### Zero points

A symmetric scheme wastes codes when a group is lopsided. An **asymmetric** scheme stores a scale and a **zero point** $z$, an integer code that stands for 0.0, and uses all 16 codes from 0 to 15: $s = (\max - \min)/15$, $q = \text{round}(w/s) + z$. For the weights $-0.1, 0.4, 0.9, 1.5$ the symmetric step is $1.5/7 = 0.214$ and $-0.1$ comes back as 0. The asymmetric step is $1.6/15 = 0.107$ with $z = 1$, and the RMS error over the four values falls from 0.056 to 0.027. The price is one more number per group: with a 4-bit zero point and an FP16 scale per 128 weights, $4 + 20/128 = 4.156$ bits per weight.

### Packing

Two 4-bit codes share one byte. Add 8 to each signed code so it fits in 1 to 15, then put one code in the low nibble and the next in the high nibble. Six codes `-7, 0, 3, 7, -1, 5` become the three bytes `129, 251, 215`.
A GPU kernel reverses this with a mask and a shift, then multiplies by the scale, before the multiply-add.

_Practice:_ [Group-Wise INT4 Weight Quantization](problem:inf-quant-int4-groupwise)

## NormalFloat4

A uniform grid spends its levels evenly across $[-1, 1]$. Pretrained weights are not spread evenly: after block scaling they look roughly Gaussian, dense near zero and sparse at the ends.

**NF4** (from QLoRA) uses 16 fixed, unevenly spaced levels derived from quantiles of a normal distribution, with 0 among them:

::figure nf4-levels | NF4 puts its resolution where the weights are.

$$s = \max_{i \in b} |w_i|, \qquad c_i = \arg\min_j \Big|\frac{w_i}{s} - \ell_j\Big|, \qquad \hat w_i = s\, \ell_{c_i}$$

Only the 4-bit codes and one scale per block are stored. The table $\ell$ is a constant shared by everything, so it costs nothing per weight.

Dividing by the block maximum maps the extremes exactly onto $\pm 1$. NF4 was designed for QLoRA fine-tuning, where the frozen base model is stored in 4 bits and dequantised inside each matmul.

### Where the 16 levels come from

Equal-probability levels are quantiles of the normal curve. A 4-bit code has 16 slots and zero must be exact, so the table uses 8 positive levels, 7 negative levels and 0. This script rebuilds the exercise table from the normal quantile function (an offset of 0.9677 makes it match):

```python
import numpy as np
from statistics import NormalDist

ppf = NormalDist().inv_cdf
off = 0.9677083
pos = [ppf(p) for p in np.linspace(off, 0.5, 9)[:-1]]     # 8 positive levels
neg = [-ppf(p) for p in np.linspace(off, 0.5, 8)[:-1]]    # 7 negative levels
levels = np.array(sorted(pos + [0.0] + neg))
levels /= np.abs(levels).max()
print(np.round(levels, 4))
```

The output starts `-1, -0.6962, -0.5251, ...` and ends `0.5626, 0.723, 1`. It matches the exercise table to within $10^{-7}$, which is float32 rounding.

### Does it help?

Draw standard normal numbers in rows of 4,096 and measure the RMS error as a fraction of the data's standard deviation. With blocks of 64, INT4 gives 0.107 and NF4 gives 0.092, about 15 percent lower. On weights spread uniformly instead, INT4 wins (0.070 against 0.091), because the uniform grid then matches the data. NF4 is a bet that your weights are bell-shaped.

_Practice:_ [NF4 Quantization](problem:lm-nf4-normalfloat)

## Block-wise FP8

FP8 **E4M3** is a floating-point format: 1 sign bit, 4 exponent bits, 3 mantissa bits, largest finite value 448.

::figure fp8-bits | The exponent gives range, the mantissa gives precision.

Integer formats have a constant **absolute** step. Floating point has a roughly constant **relative** step: near 400 neighbouring values are 32 apart, near 1 they are 0.125 apart. A small value beside a large one keeps about the same number of significant digits, down to the subnormal range below $2^{-6}$.

A tile-wise scale maps the block maximum onto 448 so the whole format is used:

$$s = \frac{\max |W_{\text{block}}|}{448}, \qquad \hat W = \text{fp8}(W_{\text{block}}/s)\cdot s$$

DeepSeek-V3 trains with scales over tiles of 1×128 for activations and 128×128 for weights.

The exercise **simulates** FP8 by rounding the mantissa returned by `np.frexp`, which lies in $[0.5, 1)$, to steps of $2^{-3}$. That keeps one bit less than hardware E4M3, which has an implicit leading bit plus 3 stored bits. Use it to learn the structure of tile scaling, not to measure FP8 error.

### Counting the E4M3 and E5M2 values

A normal E4M3 number is $(1 + m/8)\,2^{e-7}$ with exponent field $e$ from 1 to 15 and mantissa field $m$ from 0 to 7. When $e = 0$ the number is subnormal: $(m/8)\,2^{-6}$. The all-ones pattern is NaN and there is no infinity, which is how the top reaches 448 instead of 240. E5M2 follows the IEEE convention (bias 15, with infinity and NaN), so it has more range and one bit less precision. This script lists every value:

```python
import numpy as np

def values(ebits, mbits, bias, kind):
    out = []
    for e in range(2 ** ebits):
        for m in range(2 ** mbits):
            if kind == "e4m3" and e == 2 ** ebits - 1 and m == 2 ** mbits - 1:
                continue                      # NaN
            if kind == "e5m2" and e == 2 ** ebits - 1:
                continue                      # infinity or NaN
            out.append((m / 2 ** mbits) * 2.0 ** (1 - bias) if e == 0
                       else (1 + m / 2 ** mbits) * 2.0 ** (e - bias))
    return np.array(sorted(out))

a, b = values(4, 3, 7, "e4m3"), values(5, 2, 15, "e5m2")
print(a.max(), a[1], b.max(), b[1])
i = np.searchsorted(a, 400)
print(a[i - 1], a[i])
```

It prints `448.0 0.001953125 57344.0 1.52587890625e-05` and then `384.0 416.0`. So E4M3 spans $2^{-9}$ (the smallest subnormal) to 448, E5M2 spans $2^{-16}$ to 57,344, and the gap near 400 is 32. The usual split is E4M3 for weights and activations and E5M2 for gradients.

A scale is not optional. Take weights with standard deviation $10^{-4}$ and round them to E4M3 with no scale: every one becomes 0, because half the smallest subnormal (0.001) is larger than almost all of them. With the block maximum scaled to 448, the relative RMS error is a few percent (2.6 percent in a Gaussian test with standard deviation 0.02).

_Practice:_ [Block-Wise FP8 (E4M3-style) Quantization](problem:inf-quant-fp8-blockwise)

## Choosing a format

| Format         | Bytes per weight | Speeds up decode | Speeds up prefill               |
| -------------- | ---------------- | ---------------- | ------------------------------- |
| FP16 / BF16    | 2                | baseline         | baseline                        |
| FP8            | 1                | yes              | yes, with FP8 tensor cores      |
| INT4 (grouped) | about 0.5        | most             | usually not: expands to 16 bits |

On an H100, FP8 tensor cores have twice the FP16 peak. That is the difference between a format that only saves bytes and one the arithmetic units consume directly. Whatever you choose, evaluate on your own task: an average benchmark can hide a large loss on long context or code.

**Weight-only** quantization keeps activations in 16 bits: it shrinks memory and decode traffic and multiplies after dequantising. **Weights and activations** (W8A8, for example FP8 on both sides) lets the matmul itself run in the narrow format, which is what speeds up prefill. It is harder, because activations have outliers.

## The error budget

Model rounding error as uniform on $[-s/2, s/2]$ and independent across weights. Its variance is $s^2/12$. For one output $y = \sum_j x_j w_j$, the error $\sum_j x_j e_j$ has standard deviation

$$\sigma_y = \frac{s}{\sqrt{12}}\, \lVert x \rVert_2$$

Three things follow:

- Error scales linearly with the step $s$, so anything that lowers the block maximum lowers error in proportion.
- With a fixed range, each extra bit roughly halves $s$, which is about 6 dB of signal-to-noise ratio. Going from 8 to 4 bits multiplies the step by $127/7 \approx 18$.
- Large activation channels dominate $\lVert x \rVert$. Weights multiplying them matter most, which is the observation AWQ exploits.

For example, with $s = 0.01$ and $\lVert x \rVert_2 = 64$, $\sigma_y = 0.01/3.464 \times 64 = 0.185$. You can test the formula on random data:

```python
import numpy as np

rng = np.random.default_rng(0)
x = rng.standard_normal(4096)                       # ||x|| is about 64
W = rng.standard_normal((200, 4096)) * 0.027        # 200 rows
g = W.reshape(200, -1, 128)                         # groups of 128
s = np.abs(g).max(2, keepdims=True) / 7             # one step per group
Wq = (np.clip(np.round(g / s), -7, 7) * s).reshape(200, -1)
print(round(((Wq - W) @ x).std(), 3))               # measured output error
step = np.repeat(s[:, :, 0], 128, axis=1)
print(round(np.sqrt((step**2 / 12 * x**2).sum(1)).mean(), 3))   # formula
```

It prints `0.197` and then `0.203`. The formula, using each group's own step, is within about 3 percent of the measured error.

The independence assumption is what calibration methods break on purpose. The goal is a small $\lVert X W - X \hat W \rVert$ on real activations $X$, so choosing some weights to round the "wrong" way can cancel the error made by others. That is hard to solve exactly, and GPTQ solves it greedily, one column at a time, using second-order information from $X^\top X$.

## Inside the GPU: why fewer bytes means faster decode

In decode, each weight is used once per token per sequence. For a batch of $B$ sequences, a linear layer with $N$ weights does $2BN$ floating-point operations and must read $N \cdot b$ bytes, where $b$ is bytes per weight. The ratio, called **arithmetic intensity**, is $2B/b$ FLOP per byte. The GPU can sustain a ratio of its peak compute to its bandwidth. For an H100 that is $989 \times 10^{12} / 3.35 \times 10^{12} = 295$ FLOP per byte. Below that the step is limited by memory, above it by compute. In BF16 ($b = 2$) the break point is $B = 295$. In INT4 with groups of 128 ($b = 0.516$) and 16-bit math it is $B \approx 76$.

::figure int4-step-time | Decode step time for Llama 3 8B on an H100. INT4 with groups of 128 floors at 1.24 ms and BF16 at 4.79 ms, so INT4 is 3.9 times faster at batch 64 and 2.3 times at batch 128. From batch 295 both lines are the compute line.

For Llama 3 8B ($N = 8.03 \times 10^9$) the memory time is 4.79 ms in BF16 and 1.24 ms in INT4. The compute time is $2BN/989 \times 10^{12}$, which is 0.26 ms at $B = 16$, 1.04 ms at $B = 64$, 2.08 ms at $B = 128$ and 4.16 ms at $B = 256$. So at batch 64 INT4 still gets its full 3.9 times. At batch 128 the step is compute-bound at 2.08 ms, 2.3 times faster than BF16. By batch 512 both formats take 8.3 ms and INT4 gains nothing. Real crossover points come earlier, since this ignores attention and unpacking.

Three consequences:

- Weight-only INT4 is mostly a **latency** tool for small batches. A server at large batch gains less.
- The dequantise step must happen inside the matmul kernel, in registers, as each tile is loaded. If a kernel first wrote a 16-bit copy of the weights to memory, it would move more bytes than the BF16 model, not fewer. A slow INT4 kernel can lose to BF16.
- Scales live next to the codes, so a kernel reads them in the same pass. Smaller groups mean more scale traffic. llama.cpp's Q4_0 block shows the layout: one FP16 scale followed by 16 bytes holding 32 four-bit codes, 18 bytes per 32 weights, which is 4.5 bits per weight. Its Q8_0 block is one FP16 scale and 32 signed bytes, 34 bytes per 32 weights, or 8.5 bits.

::figure q4-0-block | One block of llama.cpp's 4-bit format: a 2-byte FP16 scale, then 16 bytes that each hold two 4-bit codes. That is 18 bytes for 32 weights, or 4.5 bits per weight.

## Calibration: how GPTQ and AWQ choose the weights

**The target.** For one layer with calibration inputs $X$ (real tokens) the aim is to pick a low-bit $\hat W$ that minimises $\lVert XW^\top - X\hat W^\top \rVert_F^2$. For one row $w$ the loss is $(w - \hat w)\, H\, (w - \hat w)^\top$ with $H = X^\top X$. If $H$ were diagonal, rounding each weight to its nearest level would be optimal. It is not, because input channels are correlated.

**GPTQ.** It quantises one column at a time. After rounding column $j$, it moves the error onto the columns not yet rounded, using the inverse of $H$, so that the layer output changes as little as possible. With $U$ the upper Cholesky factor of $H^{-1}$, the update is $w_{j:} \leftarrow w_{j:} - \frac{w_j - q_j}{U_{jj}} U_{j,:}$. The paper processes columns in blocks for speed. This toy (correlated random inputs, 4-bit, one scale per row) is a complete version of the idea:

```python
import numpy as np

rng = np.random.default_rng(0)
n, d_in, d_out = 2048, 64, 32
A = rng.standard_normal((d_in, d_in)) / np.sqrt(d_in)
X = rng.standard_normal((n, d_in)) @ A + 0.3 * rng.standard_normal((n, 1))
W = rng.standard_normal((d_out, d_in)) * 0.1

s = np.abs(W).max(1, keepdims=True) / 7
rtn = np.clip(np.round(W / s), -7, 7) * s

H = X.T @ X + 0.01 * np.mean(np.diag(X.T @ X)) * np.eye(d_in)   # damped
U = np.linalg.cholesky(np.linalg.inv(H)).T
Wq, Wk = W.copy(), np.zeros_like(W)
for j in range(d_in):
    q = np.clip(np.round(Wq[:, j] / s[:, 0]), -7, 7) * s[:, 0]
    err = (Wq[:, j] - q) / U[j, j]
    Wq[:, j:] -= np.outer(err, U[j, j:])
    Wk[:, j] = q

rel = lambda Wh: np.linalg.norm(X @ W.T - X @ Wh.T) / np.linalg.norm(X @ W.T)
print(round(np.sqrt(np.mean((W - rtn) ** 2)), 5), round(np.sqrt(np.mean((W - Wk) ** 2)), 5))
print(round(rel(rtn), 4), round(rel(Wk), 4))
```

The first line prints `0.01059 0.01708`: the weights moved **further** from the originals. The second prints `0.1078 0.0781`: the layer's output error is about 27 percent lower. Distance in weight space is not what matters.

**AWQ.** The AWQ paper finds that protecting about 1 percent of the weight channels, chosen by looking at the **activations** and not the weights, removes much of the error. It scales the chosen input channels of $W$ up and the matching activations down, an exact rewrite of the layer, so rounding hurts the important weights less.

Both need a small calibration set. If it is unlike your traffic (plain English when you serve code, say), quality on your task can differ from published numbers.

## Worked examples and a back-of-envelope recipe

**Example 1: fitting a 70B model on one GPU.** A 70-billion-parameter model in FP16 is 70 × 10⁹ × 2 B = **140 GB**, which does not fit on one 80 GB GPU. Quantised to INT4 with groups of 128 (one FP16 scale per group), each weight costs 4 + 16/128 = 4.125 bits, so the weights take 70 × 10⁹ × 4.125 / 8 ≈ **36 GB**. Reading 36 GB per token at 3.35 TB/s takes about 10.8 ms instead of 41.8 ms, so one user can get close to 4× the tokens per second. Prefill stays about as slow.

Now the cache. With the real parameter count (70.55 billion) and 90 percent of 80 GB usable, INT4 everywhere leaves 35.6 GB, which at 320 KiB per token holds about 108,700 tokens, or 13 sequences of 8,192. Real checkpoints usually keep the embedding and output matrices in 16 bits. Llama 3 70B has $2 \times 128256 \times 8192 = 2.1$ billion of those. Then the weights are 39.5 GB and the cache holds about 99,200 tokens, 12 sequences. FP8 weights (70.55 GB) leave 1.4 GB, only about 4,400 tokens, so FP8 needs two GPUs. On two H100s at 90 percent use, $144 - 70.55 = 73.45$ GB leaves room for about 224,000 tokens.

**Example 2: decode speed for Llama 3 8B.** Count the parameters from the shape. Per layer, attention is 41.9 million weights and the feed-forward block $3 \times 4096 \times 14336 = 176.2$ million, so 32 layers hold 6.98 billion. The input embedding and output matrix add $2 \times 128256 \times 4096 = 1.05$ billion, for 8.03 billion in all. With INT4 groups of 128 on all of it, the weights are 4.14 GB, the step is 1.24 ms, and the ceiling is 809 tokens per second against 208 for BF16, a 3.9× gain. Leave the 1.05 billion embedding and output weights in BF16 and the weights are 5.70 GB, the step is 1.70 ms, and the gain is 2.8×.

**The recipe.**

1. Weight bytes = parameters × (bits + scale bits per weight) / 8, plus 2 bytes per parameter left in 16 bits.
2. Memory left for the cache = usable fraction × GPU memory − weight bytes. Divide by the bytes per token to get cached tokens.
3. Decode ceiling per sequence = bandwidth / (weight bytes + cache bytes read). This holds up to the batch size where $2B/b$ passes the compute-to-bandwidth ratio.
4. Keep a margin for activations and workspace.

## In real systems

GPTQ and AWQ checkpoints are standard on model hubs and load in vLLM, TensorRT-LLM and llama.cpp. FP8 is used for training and serving on H100 and newer GPUs.

- **Hugging Face Transformers with bitsandbytes.** `BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_compute_dtype=torch.bfloat16, bnb_4bit_use_double_quant=True)`, passed as `quantization_config` to `from_pretrained`. The last option quantises the scales again and, per the docs, saves about 0.4 bits per parameter. `bnb_4bit_compute_dtype` is the type used inside the matmul. The default is float32, and bfloat16 is faster.
- **llama.cpp.** Weights live in GGUF files in block formats (Q4_0, Q8_0 above). The "K" formats such as Q4_K use super-blocks of 256 values with 6-bit scales inside, and also come to 4.5 bits per weight.
- **vLLM.** The `--quantization` flag (or `quantization=` in Python) picks the method, such as `awq`, `gptq` or an FP8 mode, and many checkpoints carry their method in their config. The vLLM docs say FP8 compute is supported on Ada and Hopper GPUs (compute capability 8.9 and up), and that Ampere GPUs run FP8 models weight-only through Marlin kernels. `--kv-cache-dtype fp8` stores the cache in FP8. Option names change between versions, so read the docs for the version you run.

## Limits and failure modes, and how to measure

- **Activation outliers.** In large transformers a few hidden-state channels are far larger than the rest. LLM.int8() keeps those channels in 16 bits and the other 99.9 percent of values in 8 bits, with a default threshold of 6. SmoothQuant moves part of the outlier scale from activations into weights with an exact rescaling, so W8A8 works.
- **No hardware path.** FP8 matmul needs Ada, Hopper or newer. An A100 can hold FP8 weights but cannot multiply in FP8.
- **The cache is separate.** Quantising weights does not shrink the KV cache. For long contexts the cache can dominate, and `--kv-cache-dtype fp8` is a second, independent decision.
- **Low-bit loss is real.** An empirical study of Llama 3 (pretrained on over 15 trillion tokens) found noticeable accuracy loss at low bit widths. Treat any quality claim as specific to one model and one method.

**How to measure it yourself.** Check three things on your hardware, in this order:

1. **Memory.** Compare the engine's reported cache capacity in tokens with your recipe. If it is far lower, something stayed in 16 bits or the margin is too large.
2. **Speed at two batch sizes.** Record tokens per second at batch 1 and at your real batch (say 64). Healthy: a large gain at batch 1 that shrinks at large batch. Unhealthy: slower than BF16 at batch 1, which usually means a kernel that dequantises to memory first.
3. **Quality.** Run BF16 and the quantised model on the same held-out text, compare perplexity, then run your real task set. Choose the acceptable loss before you look.

## Common mistakes

- **Counting only the 4 bits.** Scales and zero points add 0.125 to 0.5 bits or more per weight. Fix: add $16/g$ (or $20/g$ with a zero point) to the bit count.
- **Expecting a prefill speed-up from weight-only INT4.** Fix: use FP8 weights and activations if prefill is the bottleneck.
- **Assuming the speed gain stays at large batch.** Once the step is compute-bound, INT4 gives nothing. Fix: compute the break-point batch $B \approx (\text{peak FLOP/s} / \text{bandwidth}) \cdot b / 2$ for your GPU.
- **Forgetting the embedding and output matrix.** Left in BF16 they cost 2.1 GB in Llama 3 8B and cut the gain from 3.9× to 2.8×. Fix: include them in your byte count.
- **Comparing formats on one benchmark.** Fix: run your own task set, including code and long context.
- **Using plain FP8 without a scale.** Values beyond 448 saturate, and small ones underflow to zero: weights of size $10^{-4}$ all became 0 in the test above. Fix: scale each block so its maximum maps to 448.
- **Judging a calibrated method by weight error.** The GPTQ-style rounding had a larger weight error than round-to-nearest and a smaller output error. Fix: measure the layer output or the end metric.

## Check yourself

1. What is the effective bits per weight for INT4 with one FP16 scale per 64 weights?
2. Why does NF4 reduce error on bell-shaped weights but not on uniformly spread ones?
3. What stays roughly constant in floating-point rounding, the absolute or relative error?
4. Why might INT4 weights leave prefill speed unchanged?
5. Why can rounding a weight away from its nearest level reduce output error?
6. llama.cpp's Q8_0 stores 32 weights in 34 bytes. How many GB do the 8.03 billion parameters of Llama 3 8B take if all are Q8_0?
7. Llama 3 70B in FP8 (70.55 GB) runs on two 80 GB H100s with 90 percent of memory usable. How many 320 KiB tokens fit in the cache, and how many sequences of 8,192 tokens is that?
8. On an A100 (312 TFLOP/s, 2.0 TB/s), at what batch size does a BF16 decode matmul stop being memory-bound? And INT4 with groups of 128 and 16-bit math?
9. One INT4 group of 128 weights has maximum magnitude 0.6. What is the step, the largest rounding error, and the stored value for a weight of 0.2?
10. A layer has $s = 0.01$ and an input with $\lVert x \rVert_2 = 64$. What is the standard deviation of the output error from rounding?

<details class="answers">
<summary>Show answers</summary>

1. $4 + 16/64 = 4.25$.
2. Its levels are dense near zero. Uniform data would be better served by uniform spacing.
3. The relative error.
4. Prefill is compute-bound, and the weights are dequantised to 16 bits before multiplying.
5. What matters is the error of the weighted sum on real activations, and a deliberate error in one weight can offset errors in correlated weights.
6. $8.03 \times 10^9 \times 34/32 = 8.53 \times 10^9$ bytes, 8.53 GB, against 16.06 GB in BF16.
7. Free memory is $2 \times 0.9 \times 80 - 70.55 = 73.45$ GB. Divided by $327{,}680$ bytes this is about 224,100 tokens, or 27.4 sequences of 8,192, so 27.
8. The ratio is $312 \times 10^{12} / (2.0 \times 10^{12}) = 156$ FLOP per byte. BF16 has intensity $B$, so $B = 156$. INT4 has $2B/0.516 = 3.88B$, so $B = 156 \times 0.516/2 = 40$.
9. Step $0.6/7 = 0.0857$, largest error $0.0429$. $0.2/0.0857 = 2.33$, which rounds to code 2, stored as $2 \times 0.0857 = 0.171$ (error 0.029).
10. $0.01/\sqrt{12} \times 64 = 0.185$.

</details>

## Going deeper

- **Frantar et al., GPTQ (2022).** The column-by-column rounding with Hessian updates and the Cholesky trick. Extends the Calibration section.
- **Lin et al., AWQ (2023).** Why about 1 percent of channels matter and how activation-aware scaling protects them. Extends the Calibration and error budget sections.
- **Dettmers et al., QLoRA (2023).** The NF4 data type, double quantization and the fine-tuning setup. Extends the NormalFloat4 section.
- **Micikevicius et al., FP8 Formats for Deep Learning (2022).** The E4M3 and E5M2 definitions and why they split roles. Extends the FP8 counting section.
- **Dettmers et al., LLM.int8() (2022).** Where activation outliers appear and the mixed-precision fix. Extends the Limits section.
- **Xiao et al., SmoothQuant (2022).** Moving outlier difficulty from activations into weights so W8A8 works. Extends the Choosing a format and Limits sections.
- **Hugging Face documentation, bitsandbytes.** The exact options for 4-bit loading, NF4 and nested quantization. Extends the In real systems section.
- **vLLM documentation, Quantization.** Which methods run on which GPUs, and the FP8 and KV cache options. Extends the In real systems and Inside the GPU sections.
