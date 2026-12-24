# Quantization and Numerical Efficiency

## Why fewer bits means faster decode

Decode is limited by bytes read per step (Chapter A3). Storing a weight in 8 bits instead of 16 halves that traffic for the weights and halves the memory they occupy. No multiplication is removed. The speed comes entirely from moving less data.

A quantised tensor is an array of small integers $q$ plus a few floating-point **scales** $s$, with $\hat x = q \cdot s$ approximating $x$.

Here is what that means in time. Llama 3 8B has about 8.03 billion parameters. In BF16 (2 bytes each) that is 16.06 GB, and every decode step reads all of it. An H100 moves about 3.35 TB/s, so one step cannot be faster than 4.79 ms, or about 208 tokens per second for a single sequence. With INT8 weights the floor is 2.40 ms (417 tokens per second). With 4-bit weights it is about 1.2 ms. These are upper bounds, since they ignore the KV cache and everything else, but they show where the time goes.

## Symmetric INT8 quantization

$$s = \frac{\max |x|}{127}, \qquad q = \text{clip}\big(\text{round}(x/s), -127, 127\big), \qquad \hat x = q \cdot s$$

For $x = [0.02, -0.5, 1.27]$: $s = 0.01$, $q = [2, -50, 127]$, and reconstruction is exact here.

In general each value moves to the nearest multiple of $s$, so the error is at most $s/2$. The step is **absolute**: it is set by the largest magnitude and applies equally to tiny values. One outlier therefore degrades everything sharing its scale.

::figure int8-grid | The same three values before and after adding one outlier.

The range $[-127, 127]$ leaves $-128$ unused. That keeps zero exactly representable with no offset, and negation never overflows. Guard the all-zero tensor: $\max|x| = 0$ gives $s = 0$, and $x/s$ is then $0/0$.

Asymmetric quantization adds a zero point to cover a lopsided range such as ReLU outputs in $[0, 6]$. It costs extra terms in the dot product, so weights, which are roughly centred on zero, usually use the symmetric form.

::figure quantizer-bits | Eight values quantised with one shared scale. At 8 bits and a largest value of 1.27 the round trip is exact. With a 12.7 outlier the step grows from 0.01 to 0.1, 0.02 rounds to 0, and the RMS error is 0.0187. At 4 bits the step is 1.81, and only 0.91 (badly) and 12.7 survive as non-zero values.

_Practice:_ [Symmetric INT8 Quantization](problem:inf-quant-int8-symmetric)

## A worked example: one outlier

Take $x = [0.02, -0.5, 1.27, 12.7]$. The largest magnitude is 12.7, so $s = 12.7/127 = 0.1$, and $q = [0, -5, 13, 127]$. The reconstruction is $[0, -0.5, 1.3, 12.7]$.

The big value is exact, the middle values lose at most 0.05, and the smallest value, 0.02, is rounded to **zero**. Without the outlier the scale would have been 0.01, and every value would have kept its precision. This is why the scale is set per channel, per group, or per token, and not for a whole model.

## Where the rounding error comes from

The bound $s/2$ is the worst case. To plan a system you want the typical case. Suppose the true values land at random positions between two grid points. Then the error is spread evenly over $[-s/2, s/2]$, and a uniform error on an interval of width $s$ has variance $s^2/12$. The root-mean-square (RMS) error is

$$\text{RMS} = \frac{s}{\sqrt{12}} \approx 0.289\, s$$

Now ask how large that is compared with the signal. Let the signal have standard deviation $\sigma$ and let the largest value be $k\sigma$, so $s = k\sigma / q_{\max}$ with $q_{\max} = 2^{b-1} - 1$. The **signal-to-quantization-noise ratio** (SQNR) is signal power over noise power:

$$\text{SQNR} = \frac{\sigma^2}{s^2/12} = \frac{12\, q_{\max}^2}{k^2}$$

Each extra bit doubles $q_{\max}$, which multiplies SQNR by about 4, or adds about 6 dB (decibels, ten times the base-10 log of a power ratio). And $k$ sits in the denominator squared: **the ratio between the largest value and the typical value costs you bits directly.** Doubling $k$ throws away one bit.

Check it with numbers. For about a million Gaussian samples the largest value is near $5\sigma$, so $k \approx 5$. The second half of the snippet then overwrites one sample with 100, so $k$ becomes 100, and measures only the other values:

```python
import numpy as np

def stats(x, bits):
    qmax = 2 ** (bits - 1) - 1
    s = np.abs(x).max() / qmax
    q = np.round(x / s)
    err = (np.clip(q, -qmax, qmax) * s - x)[1:]
    sqnr = 10 * np.log10((x[1:] ** 2).mean() / (err**2).mean())
    return s, np.sqrt((err**2).mean()), sqnr, (q[1:] == 0).mean()

x = np.random.default_rng(0).normal(size=2**20)
for bits in (8, 4):
    s, rms, sqnr, _ = stats(x, bits)
    print(bits, round(s, 4), round(rms, 4), round(s / np.sqrt(12), 4), round(sqnr, 1))

x[0] = 100.0
s, rms, sqnr, zeros = stats(x, 8)
print("with a 100:", round(s, 3), round(rms, 3), round(sqnr, 1), round(zeros, 3))
```

It prints `8 0.0394 0.0114 0.0114 38.9`, then `4 0.714 0.2062 0.2061 13.7`, then `with a 100: 0.787 0.227 12.9 0.306`. The measured RMS matches $s/\sqrt{12}$. The formula gives $12 \cdot 127^2 / 25 = 7{,}742$, which is 38.9 dB at 8 bits, and $12 \cdot 49 / 25 = 23.5$, which is 13.7 dB at 4 bits.

With the 100 in the array the formula gives $12 \cdot 127^2 / 100^2 = 19.4$, or 12.9 dB, and the code agrees. About 31 percent of the other values round to exactly zero. One bad value in a million has cost 26 dB, which is more than four bits.

## Per-tensor vs per-channel quantization

One scale for a whole matrix is set by its largest row. If one output channel has weights near 10 and another near 0.05, the step is $10/127 = 0.079$, and every weight in the small channel rounds to 0 or $\pm 1$ steps. That channel is destroyed.

**Per-channel** quantization gives each output row $o$ its own $s_o = \max_j |W_{oj}|/127$.

::figure per-channel | Three rows with very different magnitudes keep their own resolution.

It is cheap because of where the scale sits in the sum:

$$y_o = \sum_j x_j\, (q_{oj}\, s_o) = s_o \sum_j x_j\, q_{oj}$$

The scale factors out, so the inner loop is unchanged and one multiply per output is added. A per-**input**-channel scale $s_j$ would sit inside the sum and could not be pulled out, though it can be folded into $x$ beforehand.

Try it on two rows of 4,096 weights, one clipped at 10 and one clipped at 0.05:

```python
import numpy as np

rng = np.random.default_rng(0)
W = np.stack([rng.normal(0, 3.0, 4096), rng.normal(0, 0.02, 4096)])
W[0] = np.clip(W[0], -10, 10)
W[1] = np.clip(W[1], -0.05, 0.05)

def roundtrip(a, s):
    return np.clip(np.round(a / s), -127, 127) * s

s_tensor = np.abs(W).max() / 127
s_channel = np.abs(W).max(axis=1, keepdims=True) / 127
for name, s in [("per-tensor", s_tensor), ("per-channel", s_channel)]:
    rms = np.sqrt(((roundtrip(W, s) - W) ** 2).mean(axis=1))
    print(name, rms.round(5))
print("rms size of row 1:", round(float(np.sqrt((W[1] ** 2).mean())), 5))
```

Per-tensor gives RMS errors `[0.02261 0.01865]`. Per-channel gives `[0.02261 0.00011]`. The big row is unchanged, because it sets the per-tensor scale anyway. The small row has a typical size of 0.01986, so with a shared scale its error is almost as large as the signal itself. With its own scale the error is about 170 times smaller.

_Practice:_ [Per-Channel Weight Quantization for Linear Layers](problem:inf-quant-per-channel)

## Group-wise quantization and the real cost of a bit

For 4-bit weights, a scale per output row is often not enough, since a row has thousands of values and one outlier still hurts them all. The usual answer is a **group**: every run of 32, 64, 128 or 256 consecutive weights in a row shares one scale. A smaller group follows the local size of the weights more closely, at the price of more scales.

The scales are not free. With a 16-bit scale per group of $g$ weights, the cost per weight is

$$\text{bits per weight} = b + \frac{16}{g}$$

| Group size | Bits per weight (4-bit) | Llama 3 8B weights |
| ---------- | ----------------------- | ------------------ |
| 32         | 4.5                     | 4.52 GB            |
| 64         | 4.25                    | 4.27 GB            |
| 128        | 4.125                   | 4.14 GB            |
| 256        | 4.0625                  | 4.08 GB            |

Group 128 costs about 3 percent more than a bare 4 bits. Group 32 costs 12.5 percent more. In the GGUF format used by llama.cpp, a `Q8_0` block holds 32 weights as 32 bytes plus a 2-byte scale, which is 34 bytes for 32 weights, or 8.5 bits per weight. A `Q4_0` block holds 32 weights as 16 bytes plus a 2-byte scale, 18 bytes, or 4.5 bits per weight.

### What fits on one GPU

Group-wise 4-bit is what makes some models fit at all. Take Llama 3 70B (70.55 billion parameters) on one 80 GB H100, with the engine allowed 72 GB (90 percent):

| Weights as       | Size     | Left for KV cache | Tokens of cache (320 KiB each) | Step floor |
| ---------------- | -------- | ----------------- | ------------------------------ | ---------- |
| BF16             | 141.1 GB | does not fit      | none                           | none       |
| INT8             | 70.55 GB | 1.45 GB           | about 4,400                    | 21.1 ms    |
| 4-bit, group 128 | 36.38 GB | 35.62 GB          | about 108,700                  | 10.9 ms    |

INT8 only just fits, with room for about half of one 8,192-token sequence, which is useless in practice. The 4-bit version leaves room for about 13 such sequences. With eight GPUs and BF16 weights, each GPU holds 17.6 GB and the floor is about 5.3 ms per step, ignoring the time the GPUs spend talking to each other.

## Activations: why they are harder than weights

Weights are known before serving starts, so scales can be chosen offline. **Activations**, the inputs to each layer, change with every prompt. And in large language models some activation channels are huge: a handful of hidden dimensions can be tens or hundreds of times larger than the rest, on every token. A single scale for the activation tensor is then set by those few channels, which is exactly the one-outlier problem above.

To run the matrix multiply itself in INT8 (weights **and** activations, often written W8A8) both sides must be INT8. Two methods handle the outliers differently:

- **LLM.int8()** finds the outlier channels at run time, multiplies them in FP16, and multiplies everything else in INT8. The result is accurate, but the split costs time.
- **SmoothQuant** keeps one INT8 path and moves the difficulty. A matrix product can be rewritten with a per-input-channel scale $s_j$ without changing the answer:

$$Y = X W = \big(X\, \text{diag}(s)^{-1}\big)\big(\text{diag}(s)\, W\big), \qquad s_j = \frac{\max|X_j|^{\alpha}}{\max|W_j|^{1-\alpha}}$$

Dividing channel $j$ of $X$ by $s_j$ shrinks the outlier. Multiplying row $j$ of $W$ by $s_j$ makes the weight a bit larger there, which the weights can absorb because they are easy to quantise. The knob $\alpha$ sets how much difficulty moves. The paper finds 0.5 works well for the OPT and BLOOM models, and uses 0.75 for GLM-130B, whose activations are harder to quantise. When the input comes from a layer norm or a linear layer, the division can be folded into that layer's parameters offline, so it costs nothing at run time. After a residual add an extra scaling step is needed.

A runnable check, with one channel made 40 times larger than the others:

```python
import numpy as np

rng = np.random.default_rng(1)

def q8(a):
    s = np.abs(a).max() / 127
    return np.clip(np.round(a / s), -127, 127) * s

X = rng.normal(0, 1, size=(256, 4))
X[:, 2] *= 40
W = rng.normal(0, 0.1, size=(4, 4))
Y = X @ W
err = lambda Z: np.sqrt(((Z - Y) ** 2).mean())

print("plain INT8:   ", round(err(q8(X) @ q8(W)), 4))
s = np.abs(X).max(0) ** 0.5 / np.abs(W).max(1) ** 0.5
Xs, Ws = X / s, W * s[:, None]
print("exact product:", np.allclose(Xs @ Ws, Y))
print("smoothed INT8:", round(err(q8(Xs) @ q8(Ws)), 4))
```

It prints `plain INT8: 0.0585`, `exact product: True`, `smoothed INT8: 0.0379`. The largest activation in channel 2 falls from 142 to 5.3, and the output error drops by about a third on this toy case. A real model has many more channels and the effect depends on the model.

### Why the accumulator needs 32 bits

An INT8 dot product multiplies pairs of 8-bit numbers and adds up thousands of results. One product can be as large as $127 \times 127 = 16{,}129$, which does not fit in 8 bits, and five of them already pass the 16-bit limit of 65,535. Hardware therefore accumulates in INT32. A row of length 4,096 can reach at most $4096 \times 16129 = 66{,}064{,}384$, far below the INT32 limit of 2,147,483,647. The sum could overflow only for rows longer than 133,144. At the end the INT32 result is multiplied by the two scales to return to floating point.

## INT8 KV-cache quantization

The cache grows during decoding, so there is no calibration pass: the scale must come from the data as it is written. Use one scale per token and head, $s_{t,h} = \max_i |k_{t,h,i}|/127$, so a new token never forces old entries to be rescaled.

With $d_{\text{head}} = 128$ a vector shrinks from 256 bytes to 128 plus a 4-byte scale, a ratio of 1.94×. Twice as many tokens fit, which means a larger batch or a longer context.

In numbers: Llama 3 8B stores $2 \cdot 32 \cdot 8 \cdot 128 \cdot 2 = 131{,}072$ bytes per token in BF16 (Chapter B3). With INT8 and a 4-byte scale per vector it stores $2 \cdot 32 \cdot 8 \cdot (128 + 4) = 67{,}584$ bytes. In the 55.94 GB left on an H100 after the weights, that is about 827,700 tokens instead of 426,800.

The saving is also in time. At batch 32 with 2,048 tokens each, one decode step reads 8.59 GB of BF16 cache, which is 2.56 ms at 3.35 TB/s, against 4.79 ms for the weights. Cache traffic grows with batch and context while the weights do not, so at long context it can be the larger term.

Errors here behave differently from weight errors. Cached entries are read at every later step, so inspect long generations, not only one forward pass. Keys and values need different care. The KVQuant paper quantises keys per channel and before the rotary position step, because key outliers sit in particular channels.

_Practice:_ [INT8 KV-Cache Quantization](problem:lm-kv-cache-int8)

## Prefill and decode on the roofline

For each phase compute two times and take the larger:

$$t = \max\!\left(\frac{\text{FLOPs}}{\text{peak FLOP/s}}, \frac{\text{bytes}}{\text{bandwidth}}\right)$$

For the 8B model on an H100, decode at batch 1 has $t_{\text{mem}} = 4.8$ ms against $t_{\text{comp}} = 0.016$ ms. INT8 weights bring it to 2.4 ms. A 1,000-token prefill has $t_{\text{comp}} = 16$ ms against $t_{\text{mem}} = 4.8$ ms, so INT8 **storage** does nothing for it unless the arithmetic itself also runs in 8 bits.

::figure precision-roofline | Time per step for the 8B model on an H100. Decode at batch 1 is memory bound, so INT8 weights halve the step from 4.8 to 2.4 ms. A 1,000-token prefill is compute bound at 16.2 ms: INT8 storage shrinks only the memory bar, from 4.8 to 2.4 ms, and the step stays 16.2 ms.

### Where the batch size flips it

Each token costs $2P$ FLOPs ($P$ is the parameter count), and a step with $B$ tokens reads the weights once. Setting compute time equal to memory time gives the batch at which a step stops being memory bound:

$$\frac{2PB}{F} = \frac{P\, b_w}{W} \quad\Rightarrow\quad B^{*} = \frac{b_w}{2}\cdot\frac{F}{W}$$

Here $F$ is peak FLOP/s, $W$ is bandwidth, and $b_w$ is bytes per weight. The ratio $F/W$ is the **ridge point**: for an H100 it is $989 \times 10^{12} / 3.35 \times 10^{12} = 295$ FLOP per byte. For an A100 it is $312/2.0 = 156$.

| Weights | $b_w$ | $B^*$ on H100 | $B^*$ on A100 |
| ------- | ----- | ------------- | ------------- |
| BF16    | 2     | 295           | 156           |
| INT8    | 1     | 148           | 78            |
| 4-bit   | 0.5   | 74            | 39            |

::figure step-time-vs-batch | Decode step time for Llama 3 8B on an H100. BF16 weights sit at 4.79 ms until batch 295 and INT8 weights at 2.40 ms until batch 148; past those points both follow the compute line, reaching 8.31 ms at batch 512.

For BF16 on an H100 a step with 256 tokens still takes 4.79 ms (memory bound), while 512 tokens takes 8.31 ms (compute bound). With INT8 weights and BF16 arithmetic, the step at 256 tokens is already compute bound at 4.16 ms. So quantising weights gives its full 2× only at small batches. Past $B^*$ the arithmetic is the limit, and only a faster arithmetic format helps. That is why busy serving stacks use W8A8 or FP8 kernels, and why weight-only 4-bit mostly helps low-batch and memory-limited deployments. On the H100 the FP8 tensor core rate is twice the BF16 rate (the datasheet lists 3,958 and 1,979 TFLOP/s, both with sparsity), but check the datasheet for your exact part before planning around it.

_Practice:_ [Prefill and Decode Analysis with the Roofline Model](problem:inf-quant-roofline)

## Back-of-envelope recipe and how to check it

Before you run anything:

1. **Weight bytes** = parameters × (bits + 16/g) / 8.
2. **Cache bytes** = batch × tokens × bytes per token (Chapter B3), with the right KV-head count and cache format.
3. **Memory check:** weights + cache must fit under your memory fraction (say 90 percent).
4. **Step floor** = (weights + cache read per step) / bandwidth. Tokens per second per sequence is at most one over this.
5. **Compute check:** $2PB / F$. If it is larger than the floor from step 4, you are compute bound, and extra weight compression will not help.

Then measure:

- **Tokens per second at batch 1**, with a prompt short enough that attention is small. Compare it with the floor from step 4. A number within a small factor of the floor is healthy. If you are 3 or 4 times slower, suspect that the kernel is not fused: it may dequantise into a full-size FP16 buffer first, which brings the traffic back.
- **Quality on your own task.** Compare perplexity, or better, the average gap between the output distributions of the original and the quantised model on a few hundred real prompts.
- **Layer output error.** For one linear layer, feed the same inputs through both versions and compute the relative error $\|Y - \hat Y\| / \|Y\|$. A jump in one layer points to an outlier problem there, and gives you a place to look.
- **Memory.** Compare the weight size the engine reports with step 1. A large gap means something stayed in 16 bits, for example the embedding table or the output head.

## In real systems

Weight-only INT8 and INT4 are common in serving because decode is memory-bound. Engines such as vLLM and TensorRT-LLM load quantised checkpoints and ship kernels that unpack the integers inside the matrix multiply.

A "fused" kernel loads the integers still packed (two 4-bit weights per byte), unpacks them with shifts and masks in registers, applies the scale, and feeds the matrix unit directly. The full-size FP16 matrix never exists in memory. Without fusion, the saved bytes come back as extra writes and reads.

Where the choices show up in software:

- vLLM takes a `quantization` argument (for example `awq`, `gptq` or `fp8`) when you create an `LLM`, and a `kv_cache_dtype` argument to store the cache in FP8.
- Hugging Face Transformers loads 8-bit and 4-bit models through `BitsAndBytesConfig` with `load_in_8bit=True` or `load_in_4bit=True`.
- llama.cpp ships a `llama-quantize` tool that converts a model to formats such as `Q8_0` and `Q4_0`, and it can store the KV cache in a smaller type with `--cache-type-k` and `--cache-type-v`.

GPTQ and AWQ (in the sources) are two common ways to choose the 4-bit values, and the low-bit chapter covers them. Some tools let you keep the embedding table and the output head in higher precision. `llama-quantize` has `--leave-output-tensor`, `--output-tensor-type` and `--token-embedding-type`, and Transformers lets you skip modules such as `lm_head` with `llm_int8_skip_modules`.

## Common mistakes

- **Dividing by 128** and then clipping. Error: the positive end overflows to 128 and clips. Fix: divide by 127 so the range stays symmetric.
- **A zero scale.** Error: an all-zero channel gives $0/0$ and a `NaN` on the first division. Fix: guard it, for example `max(abs_max, 1e-8)`.
- **Rounding with truncation.** Error: every value is pulled toward zero, a bias that adds up across layers. Fix: use round-to-nearest.
- **Assuming 8-bit storage means 8-bit arithmetic.** Error: the kernel converts back to FP16 before multiplying, so a large-batch step is no faster. Fix: check which kernel runs, and use W8A8 or FP8 when compute is the limit.
- **One scale for a whole activation tensor with outlier channels.** Error: one channel sets the step and the others round to zero. Fix: smooth first, split out the outliers, or scale per token.
- **Counting "4-bit" as exactly 4 bits.** Error: a 70B model estimated at 35.3 GB is really 36.4 GB with group 128, which can decide whether the cache fits. Fix: add $16/g$ bits per weight.
- **One shared scale for the whole KV cache.** Error: a later token with a larger value forces a new scale, and old entries are read back with the wrong one. Fix: store one scale per token and head, next to its data.
- **Judging quality on one prompt.** Error: a short test hides drift that appears after thousands of tokens. Fix: check perplexity or a task benchmark, and read long outputs.

## Check yourself

1. $\max|x| = 6.35$. What is $s$, and what is the worst-case rounding error?
2. Why is the scale per output channel and not per input channel?
3. Why does a KV cache need a scale per token?
4. When does INT8 weight storage not help latency?
5. A 70B model (70.55 billion weights) is stored in 4 bits with group size 64 and a 16-bit scale per group. How many GB is it?
6. Llama 3 8B in 4-bit with group size 128 on an A100 (2.0 TB/s). What is the upper bound on tokens per second at batch 1?
7. For INT8 weights and BF16 arithmetic on an A100 (312 TFLOP/s, 2.0 TB/s), at what batch does a decode step become compute bound?
8. A Gaussian signal is quantised with $k = 5$ (largest value is five standard deviations). What SQNR do you get at 6 bits?
9. Why must an INT8 matrix multiply accumulate in 32 bits? What is the longest row for which sums of $127 \times 127$ products cannot overflow INT32?
10. Llama 3 70B stores its KV cache in INT8 with a 4-byte scale per vector. How many bytes per token, and how many tokens fit in the 434.9 GB that BF16 weights leave on eight H100s?

<details class="answers">
<summary>Show answers</summary>

1. $s = 0.05$, error at most 0.025.
2. A per-output scale factors out of each dot product.
3. Tokens arrive one at a time, and a shared scale would have to change when a larger value appeared.
4. When the phase is compute-bound and the weights are converted back to FP16 before multiplying.
5. Bits per weight are $4 + 16/64 = 4.25$, so $70.55 \times 10^9 \times 4.25 / 8 = 37.48$ GB.
6. Weights are $8.03 \times 10^9 \times 4.125 / 8 = 4.14$ GB, so a step takes at least 2.07 ms, which is at most 483 tokens per second.
7. $B^* = (1/2)(312/2.0) = 78$.
8. $q_{\max} = 31$, so SQNR $= 12 \cdot 31^2 / 25 = 461$, which is $10\log_{10} 461 = 26.6$ dB.
9. One product reaches 16,129 and five of them pass 65,535, so 16 bits is not enough. INT32 holds up to $2^{31} - 1$, so the longest safe row is $\lfloor (2^{31}-1)/16129 \rfloor = 133{,}144$.
10. $2 \cdot 80 \cdot 8 \cdot (128 + 4) = 168{,}960$ bytes per token. $434.9 \times 10^9 / 168960 = $ about 2.57 million tokens, against 1.33 million in BF16.

</details>

## Going deeper

- **Dettmers et al., LLM.int8().** The source of the outlier-channel picture, with the FP16 split worked out. Extends "Activations: why they are harder than weights".
- **Xiao et al., SmoothQuant.** Gives the smoothing rule, the choice of $\alpha$, and W8A8 results. Extends the same section.
- **Jacob et al., Integer-Arithmetic-Only Inference.** The classic treatment of INT8 scales, zero points and INT32 accumulators. Extends "Symmetric INT8 quantization" and "Why the accumulator needs 32 bits".
- **Frantar et al., GPTQ.** Shows how to pick 4-bit and 3-bit weight values layer by layer to reduce output error. Extends "Group-wise quantization and the real cost of a bit".
- **Lin et al., AWQ.** Explains why protecting a small share of important weight channels helps. Extends the group-wise and activation sections.
- **Hooper et al., KVQuant.** Studies how keys and values should be quantised for very long context. Extends "INT8 KV-cache quantization".
- **Kipply, Transformer Inference Arithmetic.** A blog post that works out bytes and FLOPs for a whole model. Extends "Prefill and decode on the roofline" and the back-of-envelope recipe.
- **vLLM quantization documentation.** Lists which formats and hardware the engine supports and how to switch them on. Extends "In real systems".
