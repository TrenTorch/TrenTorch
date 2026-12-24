# Inference Optimization

## Arithmetic intensity and the ridge point

Optimisation starts by naming the limit. A GPU does arithmetic, measured in FLOP/s (floating point operations per second), and moves bytes between its main memory (HBM, high-bandwidth memory) and its compute units, measured in bytes per second. Any piece of GPU work, called a **kernel**, needs some of each. Count its FLOPs and bytes, then compare

$$I = \frac{\text{FLOPs}}{\text{bytes}} \quad \text{with} \quad I_{\text{ridge}} = \frac{\text{peak FLOP/s}}{\text{bandwidth}}$$

$I < I_{\text{ridge}}$ is memory-bound, otherwise compute-bound. Elementwise addition of two FP16 vectors does 1 FLOP per 6 bytes (two reads and a write), so $I = 0.17$: no amount of extra FLOP/s will ever speed it up.

The two GPUs used in this chapter have these ridge points:

| GPU            | Peak dense FP16/BF16 | Bandwidth | Ridge point   |
| -------------- | -------------------- | --------- | ------------- |
| H100 SXM 80 GB | 989 TFLOP/s          | 3.35 TB/s | 295 FLOP/byte |
| A100 80 GB     | 312 TFLOP/s          | 2.0 TB/s  | 156 FLOP/byte |

An H100 needs about 295 operations for every byte it fetches before it stops waiting for memory. Very few kernels in LLM serving reach that.

### Deriving the intensity of a matrix multiply

Most of a transformer's work is matrix multiplies: $m$ rows of activations (one per token) times a weight matrix with $k$ inputs and $n$ outputs. The FLOPs are $2mkn$. The bytes, at 2 bytes per element, are $2(mk + kn + mn)$: read the activations, read the weights, write the result. When $m$ is small, $kn$ dwarfs the other two terms, so

$$I = \frac{2mkn}{2(mk + kn + mn)} \approx \frac{mkn}{kn} = m \quad (\text{when } m \ll k, n).$$

So intensity is about the number of tokens that share one read of the weights. Exactly, for a 4,096 by 4,096 FP16 matrix:

| Rows $m$        | 1      | 8      | 64     | 295    | 1,024   | 8,192   |
| --------------- | ------ | ------ | ------ | ------ | ------- | ------- |
| $I$ (FLOP/byte) | 1.0    | 8.0    | 62.1   | 257.9  | 682.7   | 1,638.4 |
| On H100         | memory | memory | memory | memory | compute | compute |

Decoding one token per request is the $m = 1$ column, and this table explains most of LLM serving.

_Practice:_ [Arithmetic Intensity & Bottleneck](problem:inf-arithmetic-intensity-bottleneck)

::figure intensity-vs-rows | Arithmetic intensity of a 4,096 by 4,096 FP16 matrix multiply as the number of rows m grows. It is about m for small m, so decode at m = 1 does 1 FLOP per byte, and it crosses the H100 ridge point of 295 at m = 345.

## The roofline

$$P(I) = \min(\text{peak},\ \text{bandwidth} \times I), \qquad t = \max\!\left(\frac{\text{FLOPs}}{\text{peak}}, \frac{\text{bytes}}{\text{bandwidth}}\right)$$

::figure roofline | A kernel's intensity places it on the slope or on the flat part.

The roofline is a lower bound on time, which makes it useful for auditing. If the bound says 0.5 ms and the profiler says 2 ms, the missing 1.5 ms is in scattered memory access, launch overhead or poor occupancy (too few threads to keep the GPU busy). Near the bound, only changing FLOPs or bytes can help.

The hardware overlaps arithmetic with memory traffic, so the slower one sets the time. Doubling peak FLOP/s on a memory-bound kernel leaves $t$ unchanged.

_Practice:_ [Roofline Model Analysis](problem:inf-roofline-model-analysis)

## Prefill and decode have different intensity

Approximate a model with $N$ parameters as $2N$ FLOPs per token. With weights in FP16 ($2N$ bytes), a step that processes $B$ requests, each with $P$ new tokens, reads the weights once and does $2NBP$ FLOPs:

$$I_{\text{prefill}} = \frac{2NBP}{2N} = BP, \qquad I_{\text{decode}} = \frac{2NB}{2N} = B$$

The output length cancels out of decode intensity: more tokens means more steps, each reading the weights again. So a 2,000-token prompt with a 200-token reply often spends most of its time in **decode**, despite ten times more prompt tokens. For Llama 3 8B on an H100 at the ideal bound, prefill is $2 \times 8.03 \times 10^9 \times 2000 / (989 \times 10^{12}) = 32.5$ ms, while 200 decode steps at batch 1 take about 959 ms ($200 \times 4.79$).

### Worked example: one decode step at batch 1

The 8B model in BF16 has $8.03 \times 10^9 \times 2 = 16.06$ GB of weights, and every decode step reads all of them:

$$t = \frac{16.06 \times 10^9}{3.35 \times 10^{12}} = 4.79 \text{ ms} \quad \Rightarrow \quad 208 \text{ tokens/s}.$$

The arithmetic for that token is 16.06 GFLOP, 16 microseconds at peak, so the compute units are busy 0.34 percent of the step. That idle 99.7 percent is what batching uses.

Two more shapes. The same model on an A100 80 GB takes $16.06 / 2000 = 8.03$ ms per step, or 125 tokens/s. Llama 3 70B on eight H100s, with the weights split evenly (tensor parallelism), has 141.1 GB of weights, 17.6 GB per GPU, read in parallel: $141.1 / (8 \times 3350) = 5.26$ ms, or 190 tokens/s at batch 1, ignoring communication between the GPUs.

### The crossover: how many tokens make a step compute-bound

Set the intensity of a step equal to the ridge point and solve for the number of tokens $T$. With $2NT$ FLOPs and $N \cdot \text{itemsize}$ bytes of weights,

$$T^{*} = I_{\text{ridge}} \cdot \frac{\text{itemsize}}{2}.$$

For FP16 on an H100 the ridge point is about 295 FLOP/byte and the item size is 2 bytes, so $T^{*} \approx 295$ tokens. A prompt of 100 tokens is still memory-bound. A prompt of 2,000 is compute-bound. With 1-byte weights it halves to about 148. On the A100 with FP16 it is 156.

### Attention in decode does not get cheaper with batching

Weights are shared by every request in the batch. The KV cache is not: each request has its own. For one KV head with $S$ cached tokens and head width $d$, decode attention reads keys and values, $2 \times S \times d \times 2 = 4Sd$ bytes in FP16, and does $4Sd$ FLOPs for each query head that uses them (the dot products with the keys, then the weighted sum of the values). Llama 3 has 4 query heads per KV head (32 over 8), so

$$I_{\text{attention}} = \frac{4 \cdot 4Sd}{4Sd} = 4 \text{ FLOP/byte},$$

whatever the batch size or $S$. For Llama 3 70B (64 over 8) it is 8. Both are far below 295. The weight part of a decode step moves towards compute-bound as $B$ grows, but the attention part never does. Grouped-query attention (several query heads sharing one KV head) is what lifts this number above 1.

_Practice:_ [Prefill vs Decode Bottleneck Analysis](problem:inf-prefill-decode-bottleneck)

## Kernel fusion

Run as separate kernels, a chain of $n$ elementwise operations writes each intermediate to HBM and reads it back: $2n$ tensor transfers. Fused, it reads the input once and writes the output once: 2 transfers. The arithmetic is the same and the traffic drops by a factor of $n$.

With $n = 4$ and a 1 GB tensor on 1 TB/s of bandwidth: 8 ms unfused, 2 ms fused. The real gain is a little smaller when an operation has a second input that must also be read. `torch.compile` and XLA do this automatically where they can prove it is safe.

Fusion works because each GPU compute unit has a small, very fast on-chip memory (shared memory and registers). A fused kernel loads a tile of the input, applies every operation to it there, and writes only the final result. FlashAttention applies the same trick to the whole attention computation, so the large matrix of attention scores is never written out.

Fusion also removes **launch overhead**, the CPU time to queue each kernel. In PyTorch, `mode="reduce-overhead"` in `torch.compile` uses CUDA graphs to cut that overhead: a recorded sequence of kernel launches is replayed as one launch. The PyTorch docs say this is not guaranteed to apply to every function, and it can use more memory.

_Practice:_ [Kernel Fusion Memory Savings](problem:inf-kernel-fusion-memory-savings)

## Sizing the KV cache

$$M_{\text{KV}} = M_{\text{GPU}} - M_{\text{weights}} - M_{\text{workspace}}, \qquad B_{\max} = \left\lfloor \frac{M_{\text{KV}}}{S \cdot \text{bytes per token}} \right\rfloor$$

::figure vram-budget | What is left after weights and workspace sets the concurrency.

For 56 GB free and 128 KiB per token: about 427,000 cached tokens. That is 52 requests of 8,192 tokens, or 208 of 2,048. Reserving for the maximum context gives the first number. Allocating blocks on demand and sizing for typical lengths approaches the second.

The bytes per token come from the model shape: $2 \cdot L \cdot H_{kv} \cdot d_{\text{head}} \cdot b$. For Llama 3 8B that is $2 \times 32 \times 8 \times 128 \times 2 = 131{,}072$ bytes. Llama 3 70B has 80 layers, so 320 KiB. The KV Cache and Decoding chapter derives this. Here it is the $k$ in every formula below.

### What changed between model generations

Llama 2 7B had 32 KV heads, one per query head. Its cache cost $2 \times 32 \times 32 \times 128 \times 2 = 524{,}288$ bytes per token, 512 KiB. Llama 3 8B has 8 KV heads and costs 128 KiB, four times less, for a model of nearly the same size. Llama 2 7B and 13B did not use grouped-query attention, while Llama 2 70B did, and Llama 3 uses it in every size. With 2,000-token requests, the half-way batch (defined below) is 61 for Llama 3 8B and only 13 for Llama 2 7B.

_Practice:_ [KV Cache Size Estimation](problem:inf-kv-cache-size-estimation)

## Batch size against latency

A decode step over $B$ requests takes

$$t(B) = \max\!\left(\frac{B \cdot f}{\text{peak}},\ \frac{W + B \cdot k}{\text{bandwidth}}\right), \qquad \text{throughput} = \frac{B}{t(B)}$$

where $f$ is FLOPs per token, $W$ weight bytes and $k$ KV bytes per request. While $W$ dominates, doubling $B$ nearly doubles throughput. As $B \cdot k$ grows, throughput flattens and step time keeps climbing.

::figure knee | Run the largest batch that still meets the per-token latency target.

Here is Llama 3 8B on one H100, with 2,000 cached tokens per request ($k = 262$ MB), at the ideal bound. The compute term never wins: each request needs 78 microseconds of KV reads per step against 16 of arithmetic.

| Batch $B$ | Step time | Total tokens/s | Per user tokens/s | KV share of bytes |
| --------- | --------- | -------------- | ----------------- | ----------------- |
| 1         | 4.87 ms   | 205            | 205               | 2%                |
| 16        | 6.05 ms   | 2,646          | 165               | 21%               |
| 64        | 9.80 ms   | 6,529          | 102               | 51%               |
| 128       | 14.81 ms  | 8,643          | 68                | 68%               |
| 256       | 24.83 ms  | 10,312         | 40                | 81%               |

From 16 to 256, total speed grows 3.9 times while each user's speed falls to a quarter. At 256 the weights plus cache are 83 GB, more than the 72 GB the engine may use, so that row exists only on paper. The step turns compute-bound only when $f/\text{peak} > k/\text{bandwidth}$, which here means requests shorter than 415 tokens.

::figure bytes-per-step | Bytes read per decode step for Llama 3 8B with 2,000 tokens per request. Weights stay at 16.06 GB while the cache grows from 0.26 GB at batch 1 to 67.1 GB at batch 256, so the step goes from 4.87 to 24.83 ms. The 83.2 GB total at batch 256 is over the 72 GB limit.

### Where batching stops paying

When memory-bound, throughput is

$$T(B) = \frac{\beta\, B}{W + Bk}$$

with bandwidth $\beta$. It rises towards a ceiling of $\beta/k$ and reaches half of that ceiling at $B = W/k$. For 16 GB of weights and 262 MB of cache per request (2,000 tokens at 128 KiB), $\beta = 3.35$ TB/s gives a ceiling near 12,800 tokens per second and a half-way point at $B \approx 61$.

Beyond $B \approx W/k$ the cache, not the weights, is most of the traffic. Quantising weights then helps little, and KV compression is the lever. This one ratio says which optimisation to try first. $W/k$ has no bandwidth in it: an A100 has the same half-way batch, 61, with a lower ceiling of 7,629 tokens per second.

_Practice:_ [Batch Size vs Latency](problem:inf-batch-throughput-latency-tradeoff)

### Choosing under a latency target

The cheapest configuration per token is usually the biggest batch, and it is usually too slow. So filter first, then minimise: discard every configuration whose P99 TTFT or P99 TPOT breaks the target, and among the rest take the lowest cost. TTFT is time to first token, TPOT is time per output token (the gap while text streams), and P99 is the 99th percentile: 1 request in 100 is slower.

::figure cost-vs-batch | Cost per million tokens for the 8B model on an H100 at 3 dollars an hour, with 2,000 cached tokens per request. With a per-token latency limit of 30 ms the cheapest feasible batch is 128, at 0.16 dollars. A limit of 20 ms rules that out and the answer moves to batch 64, at 0.21 dollars. Batch 256 does not fit in memory.

The figure assumes the engine reaches 60 percent of the ideal bound, so each step time is the ideal divided by 0.6. This is an assumed round number for illustration, not a measurement: use your own measured efficiency. Batch 128 then takes $14.81 / 0.6 = 24.7$ ms. Inverting the formula gives the largest batch for a limit: $B_{\text{limit}} = (t_{\text{limit}} \cdot \eta \cdot \beta - W)/k$, with efficiency $\eta = 0.6$. For 30 ms that is 168, and for 20 ms it is 92, so 128 passes at 30 ms and fails at 20 ms.

Measure candidates with your real prompt and reply lengths. A winner at 200-token prompts can lose badly at 8,000.

_Practice:_ [Cost under SLA Constraints](problem:inf-price-latency-under-slo)

## Cost per million tokens

$$\text{cost} = \frac{\text{price per GPU-hour}}{3600 \times \text{peak tokens/s} \times \text{utilisation}} \times 10^6$$

At 3 dollars per hour and 2,000 tokens per second fully used, the cost is 0.42 dollars per million. At 30% utilisation it is 1.39. Idle capacity usually costs more than any kernel inefficiency. The price is assumed, so substitute your own.

### Why input and output tokens are priced differently

Prefill and decode run at very different speeds, so they have different costs per token. Take a GPU at 3 dollars per hour that processes 20,000 prompt tokens per second but only 2,000 generated tokens per second. A million input tokens cost $3 / (3600 \times 20{,}000) \times 10^6 = 0.042$ dollars. A million output tokens cost 0.417 dollars, **ten times more**. That ratio is why hosted APIs charge more for output than for input.

### Utilisation and queueing

The cost formula rewards high utilisation, but latency punishes it. In the simplest queueing model (M/M/1: random arrivals, one server), mean time in system is

$$t = \frac{t_{\text{service}}}{1 - \rho}$$

where $\rho$ is utilisation. It doubles at 50% and is ten times the service time at 90%. At 99% it is 100 times. A batched LLM server is not M/M/1, but the shape carries over: latency climbs steeply as load approaches capacity. Plan capacity from a load test at your target P99, then add machines, and do not aim for 100%.

_Practice:_ [Cost per Token Analysis](problem:inf-cost-per-token-analysis)

## A back-of-envelope recipe

Five numbers, in this order, tell you what to do next.

1. **Weight bytes** $W$ = parameters times bytes per parameter. The **floor** on step time is $W$ divided by bandwidth.
2. **KV bytes per request** $k$ = tokens per request times bytes per token.
3. **Capacity** = (GPU memory times the fraction you allow, minus $W$) divided by $k$ requests.
4. **Half-way batch** $W/k$ and **ceiling** bandwidth divided by $k$.
5. **Compute check.** Over about 295 tokens in a step is compute-bound on an H100 with FP16 weights.

The same numbers in code, which reproduces the 8B figures above:

```python
PEAK, BW = 989e12, 3.35e12          # H100 SXM: dense BF16 FLOP/s, bytes/s
N = 8.03e9                          # Llama 3 8B parameters
W, f = 2 * N, 2 * N                 # FP16 weight bytes, FLOPs per token
k = 2000 * 2 * 32 * 8 * 128 * 2     # KV bytes of one 2,000-token request

def step_ms(B):
    return max(B * f / PEAK, (W + B * k) / BW) * 1e3

print(round(PEAK / BW))                       # ridge point
print(round(step_ms(1), 2), round(step_ms(64), 2))
print(round(BW / k), round(W / k))            # ceiling in tokens/s, half-way batch
print(round(64 / step_ms(64) * 1e3))          # tokens/s at batch 64
```

It prints `295`, `4.87 9.8`, `12779 61` and `6529`.

### Which optimisation to try first

Compare $W$ with $Bk$ at your batch. If $W$ is larger, quantise weights or raise $B$. If $Bk$ is larger, quantise the cache, use fewer KV heads, shorten contexts or share prefixes. If compute-bound, only faster kernels or lower precision help. Llama 3 8B at $B = 64$ and 2,000 tokens, ideal bound, one H100:

| Change                           | Step time | Tokens/s | KV share |
| -------------------------------- | --------- | -------- | -------- |
| Baseline, BF16 weights and cache | 9.80 ms   | 6,529    | 51%      |
| 8-bit weights only               | 7.41 ms   | 8,643    | 68%      |
| 8-bit cache only                 | 7.30 ms   | 8,769    | 34%      |
| Both                             | 4.90 ms   | 13,058   | 51%      |

At $B = 64$ the two changes are worth about the same, because $B$ is close to $W/k = 61$. At $B = 16$ the answer flips: 8-bit weights give 4,385 tokens per second and an 8-bit cache only 2,952 (baseline 2,646). At $B = 128$ it flips back: 10,312 for weights against 13,058 for the cache (baseline 8,643).

::figure change-flips-with-batch | Tokens per second for four setups at three batch sizes. At batch 16 8-bit weights are the better single change (4,385 against 2,952), at batch 128 the 8-bit cache is (13,058 against 10,312), and at batch 64 they are about equal. Doing both is best every time.

## How real engines expose these knobs

Each idea above is a setting somewhere. Names change between versions, so check your documentation.

In vLLM, `--gpu-memory-utilization` is the fraction of GPU memory the engine may use and `--max-model-len` the longest sequence it admits. `--max-num-seqs` caps how many requests run in one step, which is your $B$, and `--max-num-batched-tokens` caps the tokens in one step. `--kv-cache-dtype fp8` stores the cache in 8 bits, `--quantization` selects a weight format, `--tensor-parallel-size` splits the model across GPUs, and `--enable-prefix-caching` reuses the cache of shared prompt starts.

`--enable-chunked-prefill` (on by default in recent vLLM V1 engines) splits a long prompt into pieces that share a step with decoding requests. An 8,000-token prompt is 128.5 TFLOP, which takes 217 ms at 60 percent of peak, and every user in the batch would wait that long for the next token. In 512-token chunks each step carries about 14 ms of prefill work.

**Continuous batching** is the scheduling idea behind all of this. Requests join the running batch as soon as a slot and cache space exist, and leave when they emit their end token, so the batch never waits for its longest reply. vLLM, SGLang, TensorRT-LLM (which calls it in-flight batching) and the llama.cpp server all do it.

In Hugging Face Transformers, `attn_implementation` chooses the attention kernel (for example `"sdpa"` or `"flash_attention_2"`). llama.cpp sets the context size with `-c`, and its `llama-bench` tool reports prompt processing and text generation speed separately: the prefill and decode split of this chapter.

## Measuring it yourself

Log running requests, tokens per step, step time, KV cache fill, queue length, and TTFT and TPOT as percentiles, not means. Then run three checks.

1. **Step time at batch 1 against $W/\text{bandwidth}$.** Healthy: within 1.5 to 2 times (the cost figure assumes 1.67). Unhealthy: three times or more, which points at launch gaps, unfused kernels or the wrong attention kernel.
2. **Throughput against $B$.** Healthy: near linear while $B < W/k$, then flattening. Unhealthy: flat from the start, so something other than memory traffic limits you, such as the CPU, tokenisation or the scheduler.
3. **Cache fill and queue together.** Fill near 100 percent with a growing queue means cache-bound. A short queue with low fill means you can raise `--max-num-seqs` or send more load.

Benchmark with a real mix of prompt and reply lengths, and ramp the load until P99 TPOT crosses your target. `torch.profiler` shows which kernels take the time, and NVIDIA Nsight Compute reports each kernel's memory throughput as a percentage of peak. `nvidia-smi` utilisation only says some kernel was running, so a GPU can read 100 percent while using little of its bandwidth.

### Where the measurement will disagree with the bound

The roofline leaves out three things. **Communication:** with tensor parallelism each layer needs two all-reduces (every GPU adds its partial result and receives the sum), one after attention and one after the MLP. An 80-layer model has 160 per step, each limited by latency at small batch, so the 5.26 ms bound for 70B is optimistic. **Launch gaps:** if a step launches 500 kernels and each gap costs 5 microseconds (an assumed number: measure yours), that is 2.5 ms, over half of the 4.79 ms bound, and CUDA graphs and fusion remove it. **Achieved bandwidth:** 3.35 TB/s is a peak, and the cost figure assumes 60 percent.

One spec-sheet trap: 989 TFLOP/s is the dense rate, and sheets also quote a structured-sparsity number twice as large that does not apply to ordinary weights.

## Common mistakes

- **Using peak FLOP/s as if it were achieved.** Fix: treat the roofline as a bound, and multiply by a measured efficiency for a forecast.
- **Mixing bits and bytes**, or GB and GiB, in the intensity calculation. Fix: convert once and write the unit beside every number.
- **Optimising a kernel that is not on the critical path.** Fix: profile first.
- **Quoting cost at 100% utilisation.** Traffic is bursty. Fix: use measured utilisation and the queueing curve.
- **Sizing the cache for the average request** when a few very long ones decide whether you run out. Fix: size for the 99th percentile length, or use paged allocation.
- **Quantising weights when the cache dominates.** At $B = 128$, 8-bit weights lift ideal throughput from 8,643 to 10,312 tokens per second, and an 8-bit cache to 13,058. Fix: compare $W$ with $Bk$ first.
- **Reading `nvidia-smi` utilisation as efficiency.** It shows that a kernel ran, not how much bandwidth it used. Fix: read achieved bandwidth in a profiler.
- **Benchmarking with one prompt length and reporting the mean.** Short prompts flatter the result and means hide the tail. Fix: replay a realistic length mix and report P50 and P99.

## Check yourself

1. A kernel does $4 \times 10^{11}$ FLOPs and moves $8 \times 10^9$ bytes. Ridge point 200: which limit?
2. Why does output length not appear in decode intensity?
3. Fusing 3 elementwise ops changes traffic by what factor?
4. Why filter by latency before minimising cost?
5. At $B = 4W/k$, what fraction of the maximum throughput do you have, and which bytes dominate?
6. A matrix multiply has 16 rows of activations and a 4,096 by 4,096 FP16 weight matrix. What is its intensity, and is it memory-bound on an H100?
7. Llama 3 8B on an A100 80 GB (2.0 TB/s): what are the ideal step time and the tokens per second at batch 1?
8. Llama 3 70B on eight H100s, requests of 4,096 tokens: what is the half-way batch $W/k$?
9. A GPU costs 2.5 dollars an hour, produces 1,500 tokens per second at full load, and runs at 40% utilisation. What is the cost per million tokens?
10. With a 60% efficiency factor, Llama 3 8B and 2,000-token requests on an H100: what is the largest batch with a 20 ms step?

<details class="answers">
<summary>Show answers</summary>

1. $I = 50 < 200$: memory-bound.
2. Both FLOPs and weight bytes scale with the number of steps.
3. From 6 transfers to 2, a factor of 3.
4. A cheaper configuration that misses the target is not a candidate at all. Latency is a constraint, not a term to trade.
5. $4/5 = 80\%$, and KV cache reads are four times the weight reads.
6. FLOPs $= 5.4 \times 10^8$, bytes $= 3.4 \times 10^7$, so $I = 15.9$. Far below 295: memory-bound.
7. $16.06 \text{ GB} / 2.0 \text{ TB/s} = 8.03$ ms, so 124.5 tokens per second.
8. $W = 141.1$ GB and $k = 4096 \times 327{,}680 = 1.342$ GB, so $W/k = 105.1$.
9. $2.5 / (3600 \times 1500 \times 0.4) \times 10^6 = 1.16$ dollars.
10. $B = (0.020 \times 0.6 \times 3.35 \times 10^{12} - 16.06 \times 10^9) / (262.1 \times 10^6) = 92.1$: 92.

</details>

## Going deeper

- **Williams, Waterman and Patterson, Roofline (2009).** The original model. Extends the roofline section.
- **NVIDIA, GPU Performance Background User Guide.** Official account of math-bound and memory-bound operations. Extends the arithmetic intensity section.
- **Pope et al., Efficiently Scaling Transformer Inference (2022).** Step-time bounds for large models split across chips, including communication. Extends the section on where the roofline is wrong.
- **Kipply, Transformer Inference Arithmetic.** Worked numbers for parameters, FLOPs, cache size and batch limits. Extends the back-of-envelope recipe.
- **Horace He, Making Deep Learning Go Brrrr From First Principles.** Compute, bandwidth and overhead as the three limits. Extends the kernel fusion section.
- **Dao et al., FlashAttention (2022).** A full example of fusion that removes memory traffic. Extends the kernel fusion section.
- **Kwon et al., PagedAttention (2023).** Measured cache waste and the design that fixes it. Extends the section on sizing the KV cache.
- **vLLM documentation, Optimization and Tuning.** What chunked prefill, batch caps and memory settings do in a real engine. Extends the section on real engines.
