# Quantization in Practice: Calibration, KV Cache and Evaluation

## Why a format is not a decision

Chapters B6 and C2 explained what INT8, INT4, NF4 and FP8 are and why fewer bytes speed up decode. They did not say what to do with a real model, GPU and traffic mix: how much calibration data, which scale granularity, whether activation outliers break an 8-bit multiply, whether to quantize the KV cache, which layers stay in 16 bits, how to know the result is good enough, and whether your GPU has a kernel for it. A quantized model that loads and writes fluent text can still be worse on your task, because fluent text is the last thing to break. The experiments here are small simulations, and the engine facts come from the documentation named in the sources.

## Calibration: what it fixes and what it costs

**Calibration** means running representative inputs through the model once to measure something: activation ranges (for static scales), the layer-input matrix $H = X^\top X$ (for GPTQ, chapter C2), or per-channel activation sizes (for AWQ and SmoothQuant). Some recipes need none: round-to-nearest weights with **dynamic** activation scales, measured per token at run time. The vLLM documentation describes its `FP8_DYNAMIC` recipe that way: weights per channel, activations per token at run time, and no calibration data. Dynamic scales cost a max-reduction per token and never clip. Static scales skip that pass but only work if measured on data like production.

### Static scales and how many tokens they need

A toy: 1,024 channels of heavy-tailed activations (Student t, 5 degrees of freedom, unit variance). Production is 20,000 tokens, with a largest value of 33.3 standard deviations. Take the scale as the maximum over $n$ calibration tokens, repeat 20 times, and report medians:

| Calibration tokens | Production max divided by calibration max | Runs that clipped production values |
| ------------------ | ----------------------------------------- | ----------------------------------- |
| 16                 | 2.79                                      | 100%                                |
| 128                | 2.09                                      | 100%                                |
| 1,024              | 1.31                                      | 85%                                 |
| 8,192              | 0.87                                      | 35%                                 |

With 128 tokens the scale is half of what production needs, and even 8,192 tokens clipped something in a third of the runs: the maximum of a heavy-tailed sample keeps growing with sample size.

The maximum is not the best scale anyway. A finer step helps every value, and clipping costs only the few that exceed it. A search for the clip that minimises mean squared error on 2 million samples gives about 3.9 standard deviations for 8-bit Gaussian data (the largest of 2 million samples is about 5) and about 2.5 for 4-bit. For heavy-tailed data at 4 bits the best clip is about 3.6 against a maximum of about 22, and scaling to the maximum has about 15 times the error. So calibration tools search for a percentile or a minimum-error threshold. But MSE treats every value as equally important, and in real models some huge activations carry meaning, so judge a clip by the layer output or the end metric.

### Calibrating weights: GPTQ and the rank of $H$

$H$ has $d_{\text{in}} \times d_{\text{in}}$ entries but is built from $n$ tokens, so its rank is at most $n$. Llama 3 8B has inputs of width 4,096 (attention, gate, up) and 14,336 (`down_proj`). With fewer tokens than the width, the damping term $\lambda I$ does the work, not your data. The `down_proj` matrix takes $14336^2 \times 4$ bytes $= 0.82$ GB in FP32.

A toy shows the sample-size and shift effects. It runs the GPTQ code of chapter C2 on a layer with 64 inputs and 4-bit weights, calibrates on $n$ tokens, and measures relative output error on 4,096 fresh inputs from the real distribution. The inputs are generated as in chapter C2 (a random mixing matrix $A$ plus a shared offset). "Shift" calibrates on inputs from the blend $(1-\text{shift})A + \text{shift}\,B$, with $B$ an unrelated matrix: 0 is the same distribution, 1 an unrelated one. Means of 20 seeds:

| Calibration tokens | Round to nearest | GPTQ, shift 0 | GPTQ, shift 0.3 | GPTQ, shift 1 |
| ------------------ | ---------------- | ------------- | --------------- | ------------- |
| 16                 | 0.108            | 0.139         | 0.140           | 0.156         |
| 64                 | 0.109            | 0.100         | 0.113           | 0.170         |
| 256                | 0.109            | 0.081         | 0.097           | 0.158         |
| 2,048              | 0.107            | 0.077         | 0.094           | 0.159         |

- With 16 tokens for 64 inputs GPTQ is **worse** than doing nothing: it fitted noise.
- At four times the input width (256) it has nearly all its gain.
- More data cannot fix the wrong data. With an unrelated calibration set GPTQ stays about 49 percent worse than round to nearest. A mild shift keeps less than half the advantage.

Real shifts are milder than a different random matrix, but they exist: English chat calibration and code traffic, another language, or 100k-token documents. The vLLM documentation for llm-compressor suggests starting at 512 samples of up to 2,048 tokens (at most 1,048,576 tokens, 73 times the widest input here), with the model's chat template and a high variety of samples.

The llama.cpp perplexity README gives a real figure on Llama 3 8B: an importance matrix built from Wikitext lowers the perplexity increase of `q4_K_S` from 4.3 to 2.8 percent over FP16. Calibration and test text are both Wikitext, so this is the same-distribution case.

## Granularity in numbers

Chapter B6 showed why a per-tensor scale loses to per-channel, and that groups cost $16/g$ bits per weight. Here is the whole trade on one matrix: 2,048 by 4,096, Gaussian with standard deviation 0.02, rows scaled by a log-normal factor (log-scale spread 0.5), and 0.1 percent of weights made 8 times larger. Those are assumptions that mimic row differences and rare large weights, so trust the shape and not the digits. Error is RMS rounding error divided by RMS weight:

| Scale shared by    | INT8 bits | INT8 error | INT4 bits | INT4 error |
| ------------------ | --------- | ---------- | --------- | ---------- |
| Whole tensor       | 8         | 0.140      | 4         | 0.948      |
| One output channel | 8         | 0.027      | 4         | 0.480      |
| 256 weights        | 8.06      | 0.0106     | 4.06      | 0.191      |
| 128 weights        | 8.13      | 0.0086     | 4.13      | 0.155      |
| 64 weights         | 8.25      | 0.0071     | 4.25      | 0.128      |
| 32 weights         | 8.5       | 0.0060     | 4.5       | 0.108      |

At 4 bits a per-tensor scale leaves an error of 0.95, almost the size of the signal. Per-channel halves it and it is still 0.48. Each halving of the group buys less. From 256 to 128 weights, error falls 19 percent for 1.5 percent more bytes. From 64 to 32, it falls 16 percent for 5.9 percent more. At 8 bits per-channel is already at 0.027, which is why 8-bit weights are nearly always per channel. Smaller groups also cost more scale loads per tile, which the byte count hides, so treat group 128 as the default.

**Where scales may live.** In an integer product $y_o = \sum_j x_j w_{oj}$ a scale can be applied after the sum only if it is constant over $j$. A scale per token (row of $X$) or per output channel (row of $W$) is, so the integer accumulation runs unchanged. A scale per input channel, or per group along $j$, is not. That is why INT4 group kernels expand each group to 16 bits before multiplying, and why activations use per-tensor or per-token scales and never per-input-channel ones.

## Activation outliers and SmoothQuant at the arithmetic level

SmoothQuant (chapter B6) rewrites $Y = (X\,\text{diag}(s)^{-1})(\text{diag}(s)\,W)$ with $s_j = \max|X_j|^{\alpha} / \max|W_j|^{1-\alpha}$. After the rewrite the largest values in channel $j$ are

$$\max|X'_j| = (\max|X_j|\max|W_j|)^{1-\alpha}, \qquad \max|W'_j| = (\max|X_j|\max|W_j|)^{\alpha}$$

At $\alpha = 0.5$ both equal $\sqrt{\max|X_j|\max|W_j|}$. An outlier channel with activation maximum 480.3 and weight maximum 0.0652 becomes 5.60 on both sides. A normal channel with 4.48 and 0.0758 becomes 0.58. The activation spread between the two falls from 107 to 9.6 while the weight spread rises from about 1 to 9.6. The difficulty is split evenly and not removed, a good trade because weights have per-channel scales.

This code builds 1,024 tokens with six outlier channels of 60 times normal size, runs INT8 on both sides, and sweeps $\alpha$:

```python
import numpy as np

rng = np.random.default_rng(1)
T = d = 1024
X = rng.standard_normal((T, d)) * np.exp(0.4 * rng.standard_normal((T, 1)))
X[:, rng.choice(d, 6, replace=False)] *= 60          # six outlier channels
W = rng.standard_normal((d, d)) * 0.02
Y = X @ W

def q8(A, axis=None):
    s = np.abs(A).max(axis, keepdims=axis is not None) / 127
    return np.clip(np.round(A / s), -127, 127) * s

err = lambda Z: np.linalg.norm(Z - Y) / np.linalg.norm(Y)
print("weights only", round(err(X @ q8(W, 0)), 4))
print("no smoothing", round(err(q8(X) @ q8(W, 0)), 4), round(err(q8(X, 1) @ q8(W, 0)), 4))
for a in (0.25, 0.5, 0.75, 0.9):
    s = np.abs(X).max(0) ** a / np.abs(W).max(1) ** (1 - a)
    Xs, Ws = X / s, W * s[:, None]
    print(a, round(err(q8(Xs) @ q8(Ws, 0)), 4), round(err(q8(Xs, 1) @ q8(Ws, 0)), 4))
```

It prints `weights only 0.0079` and `no smoothing 0.1638 0.0512`, then one line per $\alpha$. Output error with per-tensor and with per-token activation scales:

| $\alpha$     | Per-tensor | Per-token |
| ------------ | ---------- | --------- |
| No smoothing | 0.164      | 0.051     |
| 0.25         | 0.072      | 0.019     |
| 0.5          | 0.028      | 0.011     |
| 0.75         | 0.026      | 0.021     |
| 0.9          | 0.041      | 0.039     |

Weights alone cost only 0.008, so almost all the error is the activations. Per-token scales cut it 3.2 times, and smoothing at $\alpha = 0.5$ cuts it another 4.8 times. The curve is U-shaped. At $\alpha = 0.9$ the weights of an outlier channel are multiplied by about 340, the largest weight grows from 0.099 to 25.6, and that one channel sets a coarse scale for every output row. The best $\alpha$ depends on the model and granularity, so it is tuned on calibration data.

The paper says the division can be fused offline into the parameters of the previous layer, so no extra scaling step runs at inference. In the official code for Llama-style models it is folded into the RMSNorm weight that feeds the query, key and value projections, and into the norm that feeds the gate and up projections. The attention output projection and `down_proj` are not smoothed there: their inputs come from attention and from a gated product, with no norm in front to absorb a scale. The paper uses $\alpha = 0.5$ for OPT and BLOOM, higher values for models with harder activations (0.75 for GLM-130B), and picks it by grid search on calibration data. llm-compressor exposes the method as `SmoothQuantModifier`, whose `smoothing_strength` defaults to 0.5.

## KV cache quantization: what it buys

Weights are read once per step. The cache is read once per step **per sequence**, so with batch and context it takes over the bytes (chapter C4, the ratio $W/k$). Llama 3 8B at batch 32 with 8,192 tokens each has $32 \times 8192 \times 131{,}072 = 34.4$ GB of cache, 2.1 times its 16.06 GB of weights. Per token the cache is 131,072 bytes in BF16, 65,536 in FP8 with one tensor-wide scale, and 50,176 for **K8V4** (keys 8 bits, values 4 bits, one 16-bit scale per 128-value vector). Bandwidth-only decode on an H100:

| Weights           | Cache | Step     | Tokens/s per user | Cache tokens in 72 GB |
| ----------------- | ----- | -------- | ----------------- | --------------------- |
| BF16              | BF16  | 15.05 ms | 66                | 426,788               |
| BF16              | FP8   | 9.92 ms  | 101               | 853,576               |
| INT4 g128, linear | FP8   | 6.83 ms  | 146               | 1,011,657             |
| INT4 g128, linear | K8V4  | 5.63 ms  | 178               | 1,321,348             |

("INT4 linear" keeps the embedding and output matrices in BF16, 5.70 GB in all, as in chapter C2.) At this load the FP8 cache alone makes the step 1.5 times shorter, more than INT4 weights alone (1.26 times). Together they give 2.2 times, and with K8V4 in place of FP8, 2.7 times. As chapter C4 said, once the cache is the larger term, shrinking it pays more than shrinking weights. Chapter D3 covers cache quantization for long contexts, next to eviction of tokens; this chapter looks at how the error behaves and which engine settings to check.

::figure bytes-per-step-by-format | Bytes read in one decode step for Llama 3 8B at batch 32 and 8,192 tokens each. The red cache is the larger part of the BF16 bar (34.4 GB against 16.1 GB), so halving it to FP8 cuts the step from 15.05 to 9.92 ms, more than INT4 weights alone would.

## KV cache error against context length

Take the values first. The attention output is $o = \sum_i p_i v_i$ with $\sum p_i = 1$. Rounding adds independent errors $e_i$ with per-element RMS $\varepsilon$, so the output error has RMS $\varepsilon\sqrt{\sum p_i^2}$. If the values are unrelated to each other, the signal has RMS $\sigma_v\sqrt{\sum p_i^2}$, with the same factor. Therefore

$$\frac{\text{error}}{\text{signal}} = \frac{\varepsilon}{\sigma_v}$$

for any context length and any spread of attention. With $N_{\text{eff}} = 1/\sum p_i^2$ as the effective number of tokens attended to, averaging shrinks the noise by $\sqrt{N_{\text{eff}}}$ and the signal by the same amount. A check with 8,192 random INT4 value vectors gave a relative output error of 0.111 for a diffuse head ($N_{\text{eff}} = 3{,}158$), 0.133 for a middling one ($N_{\text{eff}} = 39$) and 0.118 for a sharp one ($N_{\text{eff}} = 1.6$), against 0.117 for one rounded vector. The spread between them is sampling noise, which is larger when $N_{\text{eff}}$ is small.

Now the full attention with keys too: one query, head dimension 128, random keys and values, two key channels made 10 times larger (the factor is my assumption; the KIVI paper reports a few fixed key channels with very large magnitudes), and the query not rescaled, so the logits are spread out. Median relative output error over 20 trials (6 at 128k). In the "needle" case one planted key takes 90 percent of the weight:

| Cache format                            | Diffuse 1k | Diffuse 128k | Needle 1k | Needle 128k |
| --------------------------------------- | ---------- | ------------ | --------- | ----------- |
| FP8 E4M3, one tensor scale              | 0.052      | 0.083        | 0.026     | 0.027       |
| INT4 per token                          | 0.642      | 0.736        | 0.107     | 0.113       |
| INT4 keys per channel, values per token | 0.209      | 0.358        | 0.107     | 0.115       |

In the diffuse case $N_{\text{eff}}$ is about 150 at 1k, 1,200 at 8k and 7,300 at 128k. "Per channel" here is one scale per key channel over the whole cache, coarser than KIVI's groups of 32 tokens.

1. **Values do not care about length, keys do a little.** Values alone cost 0.11 to 0.12 at every length. With keys rounded as well, the diffuse rows rise with length: at 8k they are 0.066 (FP8) and 0.255 (per-channel keys), at 128k 0.083 and 0.358, about 1.6 to 1.7 times the 1k error. The toy does not isolate the cause. Needle rows do not move.
2. **Key outliers ruin per-token INT4 keys.** The two large channels set the step and the other 126 collapse. Per-channel key scales cut 0.64 to 0.21 at 1k (keys alone: 0.63 to 0.18). This is KIVI's design: keys per channel, values per token. A per-channel scale needs a group of tokens, so KIVI keeps the newest tokens (128 in its setup) in 16 bits and quantizes keys in groups of 32 as they age out.
3. **A sharp head carries one token's error in full.** In the needle case 4-bit values alone cost 0.106 to 0.113 and keys alone 0.01 to 0.02.
4. **A confident retrieval survives key rounding.** The needle's weight changed by about 2 percent or less (0.010 to 0.023) with 4-bit keys at every length. Trouble starts when the margin between the right token and its rivals is small, which the toy does not model.

The toy leaves out what makes long contexts risky: the same rounded entry is read at every later step, so its error is a fixed bias and not fresh noise, real caches have structure that random data lacks, and finding one fact in 100,000 tokens depends on a few tokens being right. Do not extrapolate from a short test.

## Mixed precision recipes

A recipe is a list of tensors with a format each. Llama 3 8B has 8,030,261,248 parameters: 6.98 billion in the layer linears (1.88 billion of them `down_proj`), 1.05 billion in the embedding and output matrices, and 0.27 million in norms. Decode floors at batch 1 on an H100:

| Recipe                                                    | Weights  | Bits per parameter | Step floor | Tokens/s |
| --------------------------------------------------------- | -------- | ------------------ | ---------- | -------- |
| BF16 everywhere                                           | 16.06 GB | 16.0               | 4.79 ms    | 208      |
| INT4 g128 linear, BF16 embed and head                     | 5.70 GB  | 5.68               | 1.70 ms    | 588      |
| INT4 g128 linear, `down_proj` INT8 g128, BF16 embed, head | 6.64 GB  | 6.62               | 1.98 ms    | 505      |
| INT4 g128 everything                                      | 4.14 GB  | 4.12               | 1.24 ms    | 809      |

Protecting `down_proj` with 8-bit groups of 128 costs 0.94 GB and a 16 percent longer step. Whether that buys enough quality is empirical, and a **sensitivity sweep** answers it:

1. Quantize one group of tensors at a time (all `down_proj`, the first four layers, the last layer, the embedding) and leave the rest in 16 bits.
2. Measure the loss change on held-out text, ideally KL divergence from the 16-bit model.
3. Rank groups by quality cost per byte saved, and keep the worst offenders in 8 or 16 bits until you meet the byte budget.

Good first candidates for the sweep are the embedding, the output matrix, the first and last layers and the feed-forward down-projection. That is a rule of thumb, not a measured result for your model, so let the sweep decide. Tools let you list modules to skip (the vLLM llm-compressor examples ignore `lm_head`), and vLLM's `--kv-cache-dtype-skip-layers` keeps chosen layers' caches in the model's native type.

## Evaluating a quantized model

You are asking whether a quantized model $B$ is as good as a 16-bit reference $A$ for your use. There are three layers of evidence, cheap to expensive.

### Perplexity and KL divergence

**Perplexity** is $\exp$ of the mean negative log-likelihood per token on held-out text. A change of $\Delta$ nats per token is a relative change of $e^{\Delta} - 1$: 0.01 nats is 1.0 percent and 0.05 nats is 5.1 percent. It is cheap and has small error bars (llama.cpp reports 6.2332 plus or minus 0.0378 for Llama 3 8B FP16 on Wikitext-2).

It also hides change, because it looks only at the correct token's probability. The llama.cpp scoreboard for the same model shows, against FP16, `q8_0` at +0.02 percent perplexity, `q4_K_M` at +2.8, `q4_0` at +7.5 and `q2_K` at +56 (all without an importance matrix). For `q4_K_M` the mean change in the correct token's probability is only -0.6 percent, yet its RMS is 5.5 percent: probabilities moved in both directions and the mean hides it. So the tool can also compare **full distributions**: record the 16-bit logits once (37 GiB for Llama 3 on Wikitext-2), then report KL divergence (0.031 for `q4_K_M`, 0.0014 for `q8_0`), percentiles of the probability change, and how often both models pick the same top token.

Use perplexity and KL to smoke-test and rank candidates. Do not use them to accept a model, since users care about answers.

### Task evals and how many questions you need

Accuracy from $n$ questions has standard error $\sqrt{p(1-p)/n}$. The vLLM FP8 page shows 0.768 on 250 GSM8K samples with a standard error of 0.0268, as the formula gives. With $n = 1{,}000$ and $p = 0.70$, the difference of two independent runs has a standard error of 2.05 points, so a 95 percent interval is plus or minus 4.0 and a real 1-point drop is lost.

**Pair the comparison.** Both models answer the same questions and only disagreements carry information. Suppose 30 questions go right to wrong ($b$) and 20 go wrong to right ($c$), a net of -1.0 point. The standard error of the net is $\sqrt{(b+c) - (b-c)^2/n}/n = 0.71$ points, so the interval is plus or minus 1.4. To detect a net drop $\delta$ with 80 percent power at the 5 percent level, when a fraction $r$ of questions change:

$$n \approx \frac{(1.96 + 0.84)^2\,(r - \delta^2)}{\delta^2}$$

For $r = 5\%$ and $\delta = 1\%$ that is 3,912 questions, and 7,832 at $r = 10\%$. An unpaired comparison needs about 32,900 per model. In a 20,000-run simulation of the 5 percent case (3 percent of questions right to wrong, 2 percent wrong to right, accuracy 70 percent against 69 percent) at $n = 1{,}000$, a paired test flagged the drop 29 percent of the time and an unpaired test 7 percent; at 5,000 questions, 89 against 19 percent. Log per-question results, pair them, and decide how small a drop matters **before** you look.

### Long-context and reasoning regressions

**Long context.** The toy error did not grow with length, but tasks can still fail at length because they depend on a few tokens being right in every layer. The RULER paper calls the single-needle test a superficial check: models that pass it nearly perfectly still lose accuracy on harder long-context tasks (multiple needles, tracing, aggregation) as length grows. Test at the context length you serve, with the cache format you will use, on a benchmark harder than one needle.

**Reasoning.** An answer of 8,000 tokens gives 8,000 chances to drift. If quantization adds a chance $\varepsilon$ per token of an unrecoverable mistake, the chance of at least one in $N$ tokens is $1 - (1-\varepsilon)^N$. With $\varepsilon = 10^{-4}$ that is 2.0 percent at 200 tokens, 18 percent at 2,000, 55 percent at 8,000 and 96 percent at 32,000. The model is crude, since most deviations are harmless, but it shows how a change invisible on short answers can matter on long chains. "Quantization Hurts Reasoning?" studies this empirically on reasoning models from 1.5B to 70B parameters. It reports near-lossless results for W8A8 and W4A16, real accuracy risk at lower bit-widths, and no increase in output length from quantization. Test reasoning models at full output length, and count **flips** as well, as "Accuracy is Not All You Need" argues: a model that flips 8 percent of answers in each direction has changed behaviour even if the score did not move. That paper also finds KL divergence and the flip rate track each other, so the cheap KL check is a fair early warning.

## A/B testing on your own traffic

Replay a sample of real prompts through both models offline and compare per prompt with something you trust: exact match, a schema check, a unit test, or a judge with a fixed rubric. On everything, compare the cheap signals: output length, refusal rate, invalid-format rate, truncation rate, and how often outputs differ. A 10 percent shift in mean output length is a flag even if quality looks equal, because length drives cost. Then send 1 to 5 percent of live traffic to the quantized replica and watch those signals plus retries and thumbs-down. Measure the gain too: tokens per second, P95 TTFT and TPOT at your real batch, and cost per million tokens (chapter D6). A change with no measured gain is only risk. Fix the bar in advance, such as "up to 1 point lower on task X, no new format failures, P95 TPOT 20 percent lower".

## What the kernels and engines support

A format only speeds anything up if a kernel consumes it. The table lists what the vLLM quantization documentation states (its table has no Blackwell column):

| Path                         | Turing (T4) | Ampere (A100) | Ada (L4, L40S, RTX 4090) | Hopper (H100) |
| ---------------------------- | ----------- | ------------- | ------------------------ | ------------- |
| AWQ and GPTQ                 | yes         | yes           | yes                      | yes           |
| Marlin (GPTQ, AWQ, FP8, FP4) | yes         | yes           | yes                      | yes           |
| llm-compressor INT8 W8A8     | yes         | yes           | yes                      | yes           |
| llm-compressor FP8 W8A8      | no          | no            | yes                      | yes           |

The FP8 page adds that FP8 compute needs compute capability 8.9 or higher (Ada, Hopper, Blackwell), that on Turing and Ampere an FP8 checkpoint runs weight-only through Marlin (8-bit reads, 16-bit math), and that FP8 W8A8 can give up to 1.6 times the throughput. The Marlin row has one caveat in the docs: Turing does not support the MXFP4 format. The vLLM KV cache page also lists NVFP4 cache types, but only for dense MLA models such as DeepSeek-V3, on Blackwell data-centre GPUs (SM100 or SM103) with a specific attention backend. This part ages fastest: read the docs for your GPU and version.

- **Silent fallbacks.** The current vLLM documentation says that when no kernel exists for a requested activation scheme, the engine by default falls back to a weight-only kernel with 16-bit activations: W8A8 runs as W8A16. Accuracy is unaffected, but you do not get the planned speed, and the only sign is one logged warning. `VLLM_STRICT_QUANT_SCHEME=1` forbids the fallback, so startup fails with the reason when no kernel fits. It does not cover fallbacks inside a chosen kernel for particular shapes or batch sizes. Read the startup log, and measure.
- **KV cache scales.** `kv_cache_dtype="fp8"` with no calibration sets all scales to 1.0, say the vLLM docs, which recommend calibrating with llm-compressor (which also allows one scale per attention head, on the Flash Attention backend). A scale of 1.0 is right only if your cache values already fit the format's range, and nothing checks that.
- **llama.cpp.** `-ctk` and `-ctv` (`--cache-type-k`, `--cache-type-v`) take types such as `f16` (the default), `q8_0` and `q4_0`, separately for keys and values, which is the K8V4 idea.

## A decision recipe

Work from the bottleneck, not from the format.

1. **Name the limit.** Compare weight bytes $W$, cache bytes per step $B\,T\,k$ and compute (chapter C4). Decode slow at low batch: weights. Cache dominates bytes or concurrency: cache. Prefill slow: you need 8-bit arithmetic, which weight-only INT4 will not give.
2. **Keep only formats your GPU has a kernel for.**
3. **Order by risk.** FP8 or INT8 weights with dynamic scales; then an FP8 cache; then calibrated INT4 weights; then a smaller cache. Each step must earn its place.
4. **Calibrate on traffic-like data**, at least four times the widest input width in tokens, ideally 512 by 2,048.
5. **Evaluate in three layers:** KL and perplexity to rank, paired task evals sized by the formula, then replay and canary, including your longest context and outputs.
6. **Check measured speed against the byte arithmetic.** If it falls short, look for a fallback kernel or a layer left in 16 bits.

### Worked example: 32 chats of 8,192 tokens on Llama 3 70B

The cache is 327,680 bytes per token (80 layers, 8 KV heads), so 32 users need 262,144 tokens, 85.9 GB in BF16. With 72 GB usable per H100 and the weight sizes of chapter C2 (70.55 GB FP8, 39.5 GB INT4 with BF16 embeddings):

```python
BW, GB, KV = 3.35e12, 1e9, 327_680
tokens = 32 * 8192
for n in (1, 2):
    for w, wb in (("FP8", 70.55e9), ("INT4", 39.5e9)):
        for c, f in (("BF16", 1.0), ("FP8", 0.5), ("K8V4", 50_176 / 131_072)):
            kv = tokens * KV * f
            print(n, w, c, round(kv / GB, 1), round((n * 72e9 - wb - kv) / GB, 1), round((wb + kv) / (n * BW) * 1e3, 1))
```

It prints the GPU count, weights, cache, cache GB, spare GB (negative means no fit) and the bandwidth-only step in ms. Selected rows:

| GPUs | Weights | Cache | Cache size | Spare    | Step floor |
| ---- | ------- | ----- | ---------- | -------- | ---------- |
| 1    | INT4    | K8V4  | 32.9 GB    | -0.4 GB  | 21.6 ms    |
| 2    | FP8     | BF16  | 85.9 GB    | -12.4 GB | 23.4 ms    |
| 2    | FP8     | FP8   | 42.9 GB    | 30.5 GB  | 16.9 ms    |
| 2    | INT4    | BF16  | 85.9 GB    | 18.6 GB  | 18.7 ms    |
| 2    | INT4    | FP8   | 42.9 GB    | 61.6 GB  | 12.3 ms    |

One GPU never works: even 4-bit weights with K8V4 miss by 0.4 GB once scales are counted. On two GPUs, FP8 weights leave 73.45 GB and a BF16 cache needs 85.9, so something must change. An FP8 cache or INT4 weights both fit. By step 3 FP8 weights with an FP8 cache is lower risk, at a 16.9 ms floor. INT4 with an FP8 cache has a floor 27 percent shorter, 12.3 ms, and the largest quality risk. Start with the first and move to INT4 only if the speed target needs it and the paired eval passes. The floors ignore GPU-to-GPU communication, which chapter D1 covers.

## Common mistakes

- **Calibrating on a few dozen tokens.** 16 tokens for 64 inputs made GPTQ worse than round to nearest (0.139 against 0.108). Fix: at least four times the input width, starting from 512 samples of 2,048.
- **Calibrating on unlike data.** A shifted set left GPTQ 49 percent worse than doing nothing. Fix: build the set from real traffic with the same template, languages and lengths.
- **Using the raw maximum as the activation scale.** A small set underestimated the range 2 to 3 times, and at 4 bits the maximum was about 15 times worse than the best clip. Fix: use a percentile or error search and check the layer output.
- **Per-token INT4 keys with outlier channels.** Error 0.64 against 0.21 with per-channel scales. Fix: keys per channel, values per token, or keys at 8 bits.
- **Turning on an FP8 cache with default scales and not testing.** The scales are 1.0 unless calibrated. Fix: calibrate and compare at your longest context.
- **Judging by perplexity alone.** `q4_K_M` raised perplexity 2.8 percent while the RMS probability change was 5.5 percent. Fix: add KL, paired task evals and a replay.
- **Comparing unpaired on a small set.** At 1,000 questions a 1-point drop was flagged 7 percent of the time unpaired and 29 percent paired. Fix: pair, and size the set with the formula.
- **Assuming the engine ran your format.** A missing kernel can turn W8A8 into W8A16. Fix: read the startup log, set the strict flag, and measure speed at your batch size.

## Check yourself

1. The `down_proj` input of Llama 3 8B has width 14,336. What is the fewest calibration tokens that can make $H$ full rank, and how much FP32 memory does $H$ take?
2. Going from groups of 256 to 64 at 4 bits (errors 0.191 and 0.128), how many extra bits per weight, and how much lower is the error?
3. SmoothQuant at $\alpha = 0.5$: a channel has activation maximum 200 and weight maximum 0.08. What are $s_j$ and both maxima afterwards?
4. Llama 3 8B, batch 16, 4,096 tokens each, BF16 weights, H100: how many GB of cache are read per step in BF16 and in FP8, and what is each bandwidth-only step time?
5. With a disagreement rate of 8 percent, how many paired questions detect a 2-point net drop at 80 percent power?
6. Quantization adds a derailment chance of $5 \times 10^{-5}$ per token. What is the chance of at least one in a 10,000-token answer?
7. Llama 3 70B, 16 users at 8,192 tokens, two H100s with 72 GB usable each and FP8 weights (70.55 GB). Does a BF16 cache fit? An FP8 cache?
8. After switching to a W8A8 checkpoint, decode at batch 64 is 10 percent faster than BF16, not the 50 percent you expected. Name two things to check.

<details class="answers">
<summary>Show answers</summary>

1. At least 14,336 tokens, since the rank is at most the token count. $14336^2 \times 4 = 822{,}083{,}584$ bytes, 0.82 GB.
2. $4.25 - 4.0625 = 0.1875$ bits per weight, 4.6 percent more bytes. Error falls by $1 - 0.128/0.191 = 33$ percent.
3. $s_j = \sqrt{200/0.08} = 50$. Activation maximum $200/50 = 4$, weight maximum $0.08 \times 50 = 4$.
4. Tokens: $16 \times 4096 = 65{,}536$. BF16 cache: $65{,}536 \times 131{,}072 = 8.59$ GB, so with weights 24.65 GB, 7.36 ms. FP8: 4.29 GB, 20.35 GB in total, 6.08 ms.
5. $\delta = 0.02$, $r = 0.08$: $n = 7.84 \times (0.08 - 0.0004)/0.0004 \approx 1{,}560$.
6. $1 - (1 - 5\times10^{-5})^{10000} \approx 1 - e^{-0.5} = 39.3$ percent.
7. Tokens: $16 \times 8192 = 131{,}072$. BF16 cache: $131{,}072 \times 327{,}680 = 42.9$ GB, against $144 - 70.55 = 73.45$ GB free, so it fits with 30.5 GB spare. The FP8 cache is 21.5 GB, with 52.0 GB spare.
8. Whether the engine fell back to a weight-only kernel (read the startup log, set the strict flag), and whether the embedding, output matrix or other layers stayed in 16 bits. Also check whether the batch is compute-bound already.

</details>

## Going deeper

- **Xiao et al., SmoothQuant (2022).** The migration rule, the choice of $\alpha$ and where the scale folds in. Extends the activation outliers section.
- **Frantar et al., GPTQ (2022).** The algorithm whose calibration behaviour the toy imitates. Extends the calibration section.
- **Liu et al., KIVI (2024).** Why keys go per channel and values per token. Extends both KV cache sections.
- **Hooper et al., KVQuant (2024).** Cache quantization for contexts of millions of tokens, with key outlier handling. Extends the error against context length section.
- **Dutta et al., Accuracy is Not All You Need (2024).** Counting flipped answers and not only the net score. Extends the evaluation section.
- **Hsieh et al., RULER (2024).** A long-context benchmark beyond single-needle retrieval. Extends the long-context part of evaluation.
- **Liu et al., Quantization Hurts Reasoning? (2025).** An empirical study of quantized reasoning models. Extends the reasoning part of evaluation.
- **vLLM documentation, Quantization, and llm-compressor.** The hardware table, FP8 and INT4 recipes, the quantized KV cache page and fallback rules, and the library that produces the checkpoints. Extends the calibration and kernels sections.
- **Lin et al., AWQ (2023).** Protecting about 1 percent of weight channels, picked by activation size. Extends the calibration section.
- **llama.cpp perplexity README and server README.** The Llama 3 8B scoreboard behind the perplexity and KL figures, and the cache type options. Extends the evaluation and kernels sections.
