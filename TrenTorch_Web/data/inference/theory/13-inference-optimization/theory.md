# Inference Optimization

## Arithmetic intensity and the ridge point

Optimisation starts by naming the limit. For any kernel, count FLOPs and bytes, then compare

$$I = \frac{\text{FLOPs}}{\text{bytes}} \quad \text{with} \quad I_{\text{ridge}} = \frac{\text{peak FLOP/s}}{\text{bandwidth}}$$

$I < I_{\text{ridge}}$ is memory-bound, otherwise compute-bound. Elementwise addition of two FP16 vectors does 1 FLOP per 6 bytes (two reads and a write), so $I = 0.17$: no amount of extra FLOP/s will ever speed it up.

_Practice:_ [Arithmetic Intensity & Bottleneck](problem:inf-arithmetic-intensity-bottleneck)

## The roofline

$$P(I) = \min(\text{peak},\ \text{bandwidth} \times I), \qquad t = \max\!\left(\frac{\text{FLOPs}}{\text{peak}}, \frac{\text{bytes}}{\text{bandwidth}}\right)$$

::figure roofline | A kernel's intensity places it on the slope or on the flat part.

The roofline is a lower bound on time, which makes it useful for auditing. If the bound says 0.5 ms and the profiler says 2 ms, the missing 1.5 ms is in scattered memory access, launch overhead or poor occupancy. If you are already near the bound, only changing FLOPs or bytes can help.

_Practice:_ [Roofline Model Analysis](problem:inf-roofline-model-analysis)

## Prefill and decode have different intensity

Approximate a model with $N$ parameters as $2N$ FLOPs per token. With weights in FP16 ($2N$ bytes):

$$I_{\text{prefill}} = \frac{2NBP}{2N} = BP, \qquad I_{\text{decode}} = \frac{2NB}{2N} = B$$

The output length cancels out of decode intensity: more tokens means more steps, each reading the weights again. So a 2,000-token prompt with a 200-token reply often spends most of its time in **decode**, despite ten times more prompt tokens.

_Practice:_ [Prefill vs Decode Bottleneck Analysis](problem:inf-prefill-decode-bottleneck)

## Kernel fusion

Run as separate kernels, a chain of $n$ elementwise operations writes each intermediate to HBM and reads it back: $2n$ tensor transfers. Fused, it reads the input once and writes the output once: 2 transfers. The arithmetic is the same and the traffic drops by a factor of $n$.

With $n = 4$ and a 1 GB tensor on 1 TB/s of bandwidth: 8 ms unfused, 2 ms fused. The real gain is a little smaller when an operation has a second input that must also be read. `torch.compile` and XLA do this automatically where they can prove it is safe.

_Practice:_ [Kernel Fusion Memory Savings](problem:inf-kernel-fusion-memory-savings)

## Sizing the KV cache

$$M_{\text{KV}} = M_{\text{GPU}} - M_{\text{weights}} - M_{\text{workspace}}, \qquad B_{\max} = \left\lfloor \frac{M_{\text{KV}}}{S \cdot \text{bytes per token}} \right\rfloor$$

::figure vram-budget | What is left after weights and workspace sets the concurrency.

For 56 GB free and 128 KiB per token: about 427,000 cached tokens. That is 52 requests of 8,192 tokens, or 208 of 2,048. Reserving for the maximum context gives the first number. Allocating blocks on demand and sizing for typical lengths approaches the second.

_Practice:_ [KV Cache Size Estimation](problem:inf-kv-cache-size-estimation)

## Cost per million tokens

$$\text{cost} = \frac{\text{price per GPU-hour}}{3600 \times \text{peak tokens/s} \times \text{utilisation}} \times 10^6$$

At 3 dollars per hour and 2,000 tokens per second fully used, the cost is 0.42 dollars per million. At 30% utilisation it is 1.39. Idle capacity is usually a larger cost than any kernel inefficiency. The price here is an assumed input, so substitute your own.

_Practice:_ [Cost per Token Analysis](problem:inf-cost-per-token-analysis)

## Batch size against latency

A decode step over $B$ requests takes

$$t(B) = \max\!\left(\frac{B \cdot f}{\text{peak}},\ \frac{W + B \cdot k}{\text{bandwidth}}\right), \qquad \text{throughput} = \frac{B}{t(B)}$$

where $f$ is FLOPs per token, $W$ weight bytes and $k$ KV bytes per request. While $W$ dominates, doubling $B$ nearly doubles throughput. As $B \cdot k$ grows, throughput flattens and step time keeps climbing.

::figure knee | Run the largest batch that still meets the per-token latency target.

_Practice:_ [Batch Size vs Latency](problem:inf-batch-throughput-latency-tradeoff)

## Choosing under a latency target

The cheapest configuration per token is usually the biggest batch, and it is usually too slow. So filter first, then minimise: discard every configuration whose P99 TTFT or P99 TPOT breaks the target, and among the rest take the lowest cost.

::viz batchcost | Tighten the latency limit and watch the cheapest feasible batch move

Measure the candidates with your real prompt and reply length distributions. A configuration that wins at 200-token prompts can lose badly at 8,000.

_Practice:_ [Cost under SLA Constraints](problem:inf-price-latency-under-slo)

## Where batching stops paying

When memory-bound, throughput is

$$T(B) = \frac{\beta\, B}{W + Bk}$$

with bandwidth $\beta$. It rises towards a ceiling of $\beta/k$ and reaches half of that ceiling at $B = W/k$. For 16 GB of weights and 262 MB of cache per request (2,000 tokens at 128 KiB), $\beta = 3.35$ TB/s gives a ceiling near 12,800 tokens per second and a half-way point at $B \approx 61$.

Beyond $B \approx W/k$ the cache, not the weights, is most of the traffic. Quantising weights then helps little, and KV compression is the lever. This one ratio says which optimisation to try first.

## Utilisation and queueing

The cost formula rewards high utilisation, but latency punishes it. In the simplest queueing model (M/M/1: random arrivals, one server), mean time in system is

$$t = \frac{t_{\text{service}}}{1 - \rho}$$

where $\rho$ is utilisation. It doubles at 50% and is ten times the service time at 90%. A batched LLM server is not M/M/1, and its exact curve differs, but the shape carries over: latency climbs steeply as load approaches capacity. Plan capacity from a load test at your target P99, then add machines, and do not aim for 100%.

## The crossover: how many tokens make a step compute-bound

Set the intensity of a step equal to the ridge point and solve for the number of tokens $T$. With $2NT$ FLOPs and $N \cdot \text{itemsize}$ bytes of weights,

$$T^{*} = I_{\text{ridge}} \cdot \frac{\text{itemsize}}{2}.$$

For FP16 on an H100 the ridge point is about 295 FLOP/byte and the item size is 2 bytes, so $T^{*} \approx 295$ tokens. A prompt of 100 tokens is still memory-bound. A prompt of 2,000 is compute-bound. With 1-byte weights the crossover halves, since the same arithmetic now has half the bytes to hide behind.

## Why input and output tokens are priced differently

Cost per token is the GPU's hourly price divided by the tokens it produces per hour. Prefill and decode run at very different speeds, so they have different costs.

Take a GPU at 3 dollars per hour that processes 20,000 prompt tokens per second but only 2,000 generated tokens per second. A million input tokens cost $3 / (3600 \times 20{,}000) \times 10^6 = 0.042$ dollars. A million output tokens cost 0.417 dollars, **ten times more**. That ratio is why hosted APIs charge more for output than for input.

## Common mistakes

- **Using peak FLOP/s as if it were achieved.** Real kernels reach a fraction of the peak. Use the roofline as a bound, not a forecast.
- **Mixing bits and bytes**, or GB and GiB, in the intensity calculation.
- **Optimising a kernel that is not on the critical path.** Profile first and fix what dominates.
- **Quoting cost at 100% utilisation.** Real traffic is bursty. Use measured utilisation.
- **Sizing the cache for the average request** when a few very long requests decide whether you run out of memory.

## In real systems

Engineers use this chapter's arithmetic to decide which optimisation to try. Memory-bound decode suggests quantised weights, grouped-query attention and bigger batches. A cache-bound server suggests KV quantisation or paging. A compute-bound prefill suggests FP8 and better kernels. Fusion is applied by compilers such as `torch.compile`, and by hand-written kernels like FlashAttention, which fuses the whole attention computation.

## Check yourself

1. A kernel does $4 \times 10^{11}$ FLOPs and moves $8 \times 10^9$ bytes. Ridge point 200: which limit?
2. Why does output length not appear in decode intensity?
3. Fusing 3 elementwise ops changes traffic by what factor?
4. Why filter by latency before minimising cost?
5. At $B = 4W/k$, what fraction of the maximum throughput do you have, and which bytes dominate?

<details class="answers">
<summary>Show answers</summary>

1. $I = 50 < 200$: memory-bound.
2. Both FLOPs and weight bytes scale with the number of steps.
3. From 6 transfers to 2, a factor of 3.
4. A cheaper configuration that misses the target is not a candidate at all. Latency is a constraint, not a term to trade.
5. $4/5 = 80\%$, and KV cache reads are four times the weight reads.

</details>
