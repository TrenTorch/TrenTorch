# Quantization and Numerical Efficiency

## Why fewer bits means faster decode

Decode is limited by bytes read per step (Chapter A3). Storing a weight in 8 bits instead of 16 halves that traffic for the weights and halves the memory they occupy. No multiplication is removed. The speed comes entirely from moving less data.

A quantised tensor is an array of small integers $q$ plus a few floating-point **scales** $s$, with $\hat x = q \cdot s$ approximating $x$.

## Symmetric INT8 quantization

$$s = \frac{\max |x|}{127}, \qquad q = \text{clip}\big(\text{round}(x/s), -127, 127\big), \qquad \hat x = q \cdot s$$

For $x = [0.02, -0.5, 1.27]$: $s = 0.01$, $q = [2, -50, 127]$, and reconstruction is exact here.

In general each value moves to the nearest multiple of $s$, so the error is at most $s/2$. The step is **absolute**: it is set by the largest magnitude and applies equally to tiny values. One outlier therefore degrades everything sharing its scale.

::figure int8-grid | The same three values before and after adding one outlier.

The range $[-127, 127]$ leaves $-128$ unused. That keeps zero exactly representable with no offset, and negation never overflows. Guard the all-zero tensor: $\max|x| = 0$ gives $s = 0$, and $x/s$ is then $0/0$.

Asymmetric quantization adds a zero point to cover a lopsided range such as ReLU outputs in $[0, 6]$. It costs extra terms in the dot product, so weights, which are roughly centred on zero, usually use the symmetric form.

::viz quantizer | Lower the bits, then push the outlier

_Practice:_ [Symmetric INT8 Quantization](problem:inf-quant-int8-symmetric)

## Per-tensor vs per-channel quantization

One scale for a whole matrix is set by its largest row. If one output channel has weights near 10 and another near 0.05, the step is $10/127 = 0.079$, and every weight in the small channel rounds to 0 or $\pm 1$ steps. That channel is destroyed.

**Per-channel** quantization gives each output row $o$ its own $s_o = \max_j |W_{oj}|/127$.

::figure per-channel | Three rows with very different magnitudes keep their own resolution.

It is cheap because of where the scale sits in the sum:

$$y_o = \sum_j x_j\, (q_{oj}\, s_o) = s_o \sum_j x_j\, q_{oj}$$

The scale factors out, so the inner loop is unchanged and one multiply per output is added. A per-**input**-channel scale $s_j$ would sit inside the sum and could not be pulled out, though it can be folded into $x$ beforehand.

_Practice:_ [Per-Channel Weight Quantization for Linear Layers](problem:inf-quant-per-channel)

## INT8 KV-cache quantization

The cache grows during decoding, so there is no calibration pass: the scale must come from the data as it is written. Use one scale per token and head, $s_{t,h} = \max_i |k_{t,h,i}|/127$, so a new token never forces old entries to be rescaled.

With $d_{\text{head}} = 128$ a vector shrinks from 256 bytes to 128 plus a 4-byte scale, a ratio of 1.94×. Twice as many tokens fit, which means a larger batch or a longer context.

Errors here behave differently from weight errors. Cached entries are read at every later step, so inspect long generations, not only one forward pass. Keys are usually more sensitive than values, because key errors pass through softmax.

_Practice:_ [INT8 KV-Cache Quantization](problem:lm-kv-cache-int8)

## Prefill and decode on the roofline

For each phase compute two times and take the larger:

$$t = \max\!\left(\frac{\text{FLOPs}}{\text{peak FLOP/s}}, \frac{\text{bytes}}{\text{bandwidth}}\right)$$

For the 8B model on an H100, decode at batch 1 has $t_{\text{mem}} = 4.8$ ms against $t_{\text{comp}} = 0.016$ ms. INT8 weights bring it to 2.4 ms. A 1,000-token prefill has $t_{\text{comp}} = 16$ ms against $t_{\text{mem}} = 4.8$ ms, so INT8 **storage** does nothing for it unless the arithmetic itself also runs in 8 bits.

::viz roofline | Switch precision at small and large batch

_Practice:_ [Prefill and Decode Analysis with the Roofline Model](problem:inf-quant-roofline)

## A worked example: one outlier

Take $x = [0.02, -0.5, 1.27, 12.7]$. The largest magnitude is 12.7, so $s = 12.7/127 = 0.1$, and $q = [0, -5, 13, 127]$. The reconstruction is $[0, -0.5, 1.3, 12.7]$.

The big value is exact, the middle values lose at most 0.05, and the smallest value, 0.02, is rounded to **zero**. Without the outlier the scale would have been 0.01, and every value would have kept its precision. This is why the scale is set per channel, per group, or per token, and not for a whole model.

## Common mistakes

- **Dividing by 128** and then clipping. The positive end is 127, and the convention keeps the range symmetric.
- **A zero scale.** An all-zero channel needs a guard, or it produces `NaN` on the first division.
- **Rounding with truncation.** Use round-to-nearest. Truncating biases every value toward zero.
- **Assuming 8-bit storage means 8-bit arithmetic.** If the kernel converts back to FP16 before multiplying, prefill is no faster.
- **Judging quality on one prompt.** Check perplexity or a task benchmark, and read long outputs.

## In real systems

Weight-only INT8 and INT4 are common in serving because decode is memory-bound. The LLM.int8() method keeps a few outlier channels in FP16, and SmoothQuant moves outlier scale from activations into the weights so that both can be 8-bit. Engines such as vLLM and TensorRT-LLM load quantised checkpoints and ship kernels that unpack the integers inside the matrix multiply.

## Check yourself

1. $\max|x| = 6.35$. What is $s$, and what is the worst-case rounding error?
2. Why is the scale per output channel and not per input channel?
3. Why does a KV cache need a scale per token?
4. When does INT8 weight storage not help latency?

<details class="answers">
<summary>Show answers</summary>

1. $s = 0.05$, error at most 0.025.
2. A per-output scale factors out of each dot product.
3. Tokens arrive one at a time, and a shared scale would have to change when a larger value appeared.
4. When the phase is compute-bound and the weights are converted back to FP16 before multiplying.

</details>
