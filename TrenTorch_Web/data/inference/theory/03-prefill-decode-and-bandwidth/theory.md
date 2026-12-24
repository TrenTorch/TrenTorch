# Prefill, Decode & The Memory-Bandwidth Wall

## Two phases and a kitchen picture

When you send a prompt, the model works in two stages.

1. **Prefill:** it reads your whole prompt at once.
2. **Decode:** it writes the answer, one token at a time.

While reading, the model saves notes about each token so it never has to re-read them. These saved notes are called the **KV cache** (the letters stand for keys and values, which Chapter B2 explains). Without the cache, the model would redo all earlier work for every new token.

A GPU is a very fast cook with a storeroom down the hall.

- The **cook** is the arithmetic units, measured in FLOP/s (floating-point calculations per second).
- The **corridor** to the storeroom is memory bandwidth: how many bytes can be carried per second.
- The model's **weights** (the numbers it learned in training) live in the storeroom.

The cook is extremely fast. The corridor is the narrow part, and the weights must be carried through it every time the model takes a step.

- In **prefill**, one trip serves hundreds of prompt tokens at once. The cook is busy all the time. We say it is **compute-bound**: faster arithmetic would help.
- In **decode**, one trip serves a single token. The cook waits for the next delivery. We say it is **memory-bound**: a wider corridor, or less to carry, would help.

::figure phases | One trip to memory produces many results in prefill and one in decode.

The limit on decode is often called the **memory-bandwidth wall**. The rest of this chapter turns the picture into numbers, shows where they come from, and shows where they stop being true.

## One number that decides it: FLOPs per byte

The **arithmetic intensity** is how many calculations you do for each byte you fetch.

$$\text{intensity} = \frac{\text{FLOPs}}{\text{bytes moved}}$$

Every GPU has a break-even point, the **ridge point**: its peak FLOP/s divided by its peak bytes/s. Below it, memory is the limit. Above it, arithmetic is. A step takes at least the larger of the two times (this is the **roofline model**, the first source at the end):

$$t \;\ge\; \max\!\left(\frac{\text{FLOPs}}{\text{peak FLOP/s}},\ \frac{\text{bytes}}{\text{bandwidth}}\right)$$

An H100 (SXM) has about 989 TFLOP/s for FP16 and 3.35 TB/s of bandwidth, so its ridge point is

$$\frac{989 \times 10^{12}}{3.35 \times 10^{12}} \approx 295 \text{ FLOP per byte.}$$

An A100 80GB (about 312 TFLOP/s and 2.0 TB/s) has 156. For a model with $P$ parameters in FP16, each parameter does one multiply and one add per token, so about $2P$ FLOPs per token, and each parameter is 2 bytes.

- **Decode, one user:** $2P$ FLOPs for $2P$ bytes. Intensity is about **1 FLOP/byte**, nearly 300 times below the ridge point. Deeply memory-bound.
- **Prefill, $T$ prompt tokens:** the weights are fetched once but used $T$ times, so intensity is about **$T$ FLOP/byte**. Past a few hundred tokens it crosses the ridge point.

Setting $T$ equal to the ridge point gives the **crossover**: about 295 tokens per step on an H100 in FP16. A 100-token prompt is still memory-bound. A 2,000-token prompt is not.

## Counting FLOPs and bytes from the model's shape

You can get $P$ from a model's config instead of trusting a name like "8B". A layer has attention and a feed-forward block. Attention has four matrices: $W_Q$ and $W_O$ are $d \times H d_h$ (hidden size by query heads times head size), and $W_K$ and $W_V$ are $d \times H_{kv} d_h$, because grouped-query attention keeps fewer key and value heads. Llama's feed-forward block is gated, with three matrices of shape $d \times d_{ff}$. Add two small norm vectors per layer, the input embedding table ($V \times d$, with $V$ the vocabulary size), the output head (another $V \times d$ matrix in Llama 3) and a final norm:

```python
L, d, d_ff, V = 32, 4096, 14336, 128256     # Llama 3 8B
n_heads, n_kv, d_head = 32, 8, 128

attn = d * n_heads * d_head * 2 + d * n_kv * d_head * 2   # Q and O, K and V
layer = attn + 3 * d * d_ff + 2 * d                       # gate, up, down, two norms
total = L * layer + 2 * V * d + d
print(f"per layer {layer:,}  total {total:,}  ({total/1e9:.2f} B)")
print(f"2P rule:    {total*2/1e9:.2f} GB per step -> {3.35e12/(total*2):.1f} tok/s")
read = total - V * d                                      # the input table is a lookup
print(f"exact read: {read*2/1e9:.2f} GB per step -> {3.35e12/(read*2):.1f} tok/s")
```

```
per layer 218,112,000  total 8,030,261,248  (8.03 B)
2P rule:    16.06 GB per step -> 208.6 tok/s
exact read: 15.01 GB per step -> 223.2 tok/s
```

The total matches the 8.03 billion in the model card, so the shapes are right. One layer is 436 MB in FP16.

The rule $2P$ is slightly too big. The input table is a **lookup**: a step reads one row of it (8 KB), not all of it. So a step reads 15.01 GB, not 16.06 GB, and the ceiling moves from 208.6 to 223.2 tokens per second, a 7% change. The rest of this track uses the simple $2P$ figure (16.06 GB, 4.79 ms, about 208 tokens per second), so that numbers match from chapter to chapter and stay a little on the safe side. Prefill is similar: engines compute the output scores only for the last prompt position (Hugging Face `generate` sets `logits_to_keep=1`, and vLLM picks the last scheduled position of each request), so the layers' 6.98 billion parameters give 28.6 TFLOP for a 2,048-token prompt instead of 33. For planning, $2P$ is fine. Against a measurement, use the exact count.

### A back-of-envelope recipe

1. Weight bytes $W$ = parameters × bytes per parameter.
2. Decode floor per step = $W$ / bandwidth. Tokens per second for one user is at most its inverse.
3. KV bytes per token = $2 \cdot L \cdot H_{kv} \cdot d_h \cdot b$. Multiply by users and context, and add to $W$ for a batch.
4. Prefill time ≥ $2PT$ / peak FLOP/s, and never less than the step floor from item 2.
5. For a realistic prefill, halve the peak. Expect decode to land above its floor.

These are bounds: use them to rule things out and to choose what to optimise.

## A real example: one user, Llama 3 8B

Llama 3 8B has about 8.03 billion parameters, so about 16 GB of weights in FP16. The H100 moves about 3,350 GB per second.

$$\text{time for one token} \approx \frac{16}{3350} \approx 0.0048 \text{ seconds}$$

So one user gets at most about **208 tokens per second**, however fast the arithmetic is. In practice you see somewhat less, because reading the KV cache and launching kernels also take time.

Prefill is the opposite. A 2,048-token prompt needs about $2 \times 8.03\times10^9 \times 2048 \approx 33$ TFLOP. At 989 TFLOP/s that is at least **33 ms**, and real kernels do not reach the peak. At half of it, plan for about 66 ms.

Short prompts show the other side of the formula. A 128-token prompt needs 2.1 ms of arithmetic, but the weights still take 4.8 ms to read, so its prefill takes about 4.8 ms: flat for short prompts, then a straight line past about 295 tokens.

| Prompt tokens | Arithmetic time at peak | Weight read time | Bound by |
| ------------- | ----------------------- | ---------------- | -------- |
| 128           | 2.1 ms                  | 4.8 ms           | memory   |
| 512           | 8.3 ms                  | 4.8 ms           | compute  |
| 2,048         | 33.3 ms                 | 4.8 ms           | compute  |
| 8,192         | 133.0 ms                | 4.8 ms           | compute  |

## Three more shapes: 70B, 4-bit, long prompt

**Llama 3 70B.** About 70.55 billion parameters (80 layers, hidden size 8192, feed-forward size 28672), so 141 GB in FP16, which does not fit on one 80 GB GPU. With **tensor parallelism** across two H100s, each GPU holds half of every matrix and reads 70.5 GB per step. That takes 21.1 ms, so at most about **47 tokens per second** for one user. Four GPUs give about 95. Real numbers are lower, because the GPUs also exchange partial results after each layer.

Fitting is a separate question. Two GPUs hold 160 GB and the weights take 141, so about 19 GB is left. A 70B token costs 320 KiB of cache, so an 8,192-token user needs 2.5 GiB, and at most about 7 such users fit. Four GPUs leave 179 GB, room for about 66. This is why large models often use more GPUs than the weights alone need.

**Llama 3 8B in 4-bit.** The weights shrink to about 4.0 GB and the step floor to 1.2 ms, a bound of about **834 tokens per second**, four times the FP16 figure. Real gains are smaller: group-quantised formats store a scale per group, so a weight costs a little over 4 bits, and the kernel must convert weights to a wider type before multiplying.

**An A100.** At 2.0 TB/s the FP16 8B bound is 124.5 tokens per second, against 208 on the H100. The ratio (1.67) is the bandwidth ratio, not the compute ratio (3.2).

**A long prompt, a short reply.** A 2,000-token prompt with a 200-token reply looks prefill-heavy. Prefill takes about 65 ms at half of peak. Decode is 199 more steps, and at 80% of the bandwidth limit (6.0 ms a step) that is about 1,190 ms. Decode is about 95% of the time.

## Batching, and what it costs

| Idea              | What it does                                           |
| ----------------- | ------------------------------------------------------ |
| **Batching**      | Serve many users with the same trip to memory          |
| **Quantization**  | Store weights in fewer bits, so there is less to carry |
| **Smarter cache** | Keep smaller notes, so more users fit in memory        |

Batching is the big one. If 32 users decode together, the weights still cross the corridor once per step, so a step takes about the same 4.8 ms but produces 32 tokens: about $32 \times 208 \approx 6{,}600$ tokens per second, counting only the weights.

The figure shows this for the 8B model on an H100, counting only the weights. Reading them takes 4.8 ms whatever the batch. At batch 1 and batch 32 the arithmetic needs far less (0.016 ms and 0.52 ms), so the step stays at 4.8 ms. Only near batch 295 does arithmetic set the step time: at batch 512 it needs 8.3 ms.

::figure batch-step-time | One decode step: the time to read the weights (memory) against the time to do the arithmetic (compute). The longer bar, in red, is the step time. It is 4.8 ms at batch 1 and at batch 32, which is 208 tokens per second for each user, and 8.3 ms at batch 512.

::figure roofline | For the curious: the same idea as a chart, with the FLOP-per-byte ratio along the bottom.

That count is too generous, because KV caches are not shared. Each user adds their own cache to the bytes read each step. With batch $B$, context $S$, weight bytes $W$ and $k$ cache bytes per token:

$$t(B,S) = \max\!\left(\frac{B \cdot 2P}{\text{peak}},\ \frac{W + B \cdot S \cdot k}{\text{bandwidth}}\right)$$

```python
BW, FLOPS, P = 3.35e12, 989e12, 8.03e9        # H100 SXM, Llama 3 8B
KV = 2 * 32 * 8 * 128 * 2                     # cache bytes per token, FP16

def step(batch, context):
    mem = (P * 2 + batch * context * KV) / BW
    return max(mem, batch * 2 * P / FLOPS)

for b, s in [(1, 2048), (32, 2048), (32, 8192)]:
    t = step(b, s)
    print(f"batch {b:2d} ctx {s:4d}: {t*1e3:5.2f} ms, {1/t:3.0f} per user, {b/t:4.0f} total")
```

```
batch  1 ctx 2048:  4.87 ms, 205 per user,  205 total
batch 32 ctx 2048:  7.36 ms, 136 per user, 4349 total
batch 32 ctx 8192: 15.05 ms,  66 per user, 2126 total
```

Going from batch 1 to 32 raises the total 21 times, not 32, and each user slows from 205 to 136 tokens per second, because 8 GiB of caches are now read each step. At 8,192 tokens the caches are 32 GiB and the total is less than half.

## The KV cache has a size, and it is read every step

Each token stores a key and a value in every layer. Llama 3 8B has 32 layers, 8 KV heads and 128 numbers per head, so one token needs

$$2 \times 32 \times 8 \times 128 \times 2\ \text{bytes} = 131{,}072\ \text{bytes} = 128\ \text{KiB}.$$

A 2,048-token prompt therefore leaves a cache of 256 MiB. That is small next to the 16 GB of weights for one user, but for 64 users it is 16 GB, as much as the weights. Memory for the cache is why serving engines care so much about how it is stored (Chapters B3 and C1).

There is a second cost beyond space: **a decode step reads the whole cache of every user in the batch.** A user with 8,192 tokens adds 1 GiB of reading to every step. Weights are read once per step and shared. Caches are read once per user.

So attention differs from the weight matrices. For a weight matrix, intensity grows with $B$, because $B$ users share one read. For attention over the cache, nobody shares. In Llama 3 8B, 4 query heads share each KV head (32 divided by 8), and each cached number (2 bytes) is used for 2 FLOPs by each of them, so intensity is about 4 FLOP/byte at any batch size. Against a ridge point near 295, **attention in decode is always memory-bound**.

The caches weigh as much as the weights at $B = W / (S \cdot k)$. For the 8B model that is about 60 users at 2,048 tokens and about 15 at 8,192. Beyond that, shrinking the weights helps less and shrinking the cache helps more.

::figure bytes-per-step | Bytes read per decode step at 2,048 tokens of context. The 16 GB of weights is fixed, the KV cache grows with the batch (0.3, 2.1, 8.6 and 34.4 GB), and the step time rises from 4.87 ms at batch 1 to 15.05 ms at batch 128.

## What happens inside the GPU

**Where the data sits.** The weights live in HBM, the GPU's main memory. The arithmetic happens in tensor cores, which multiply small tiles of numbers. Between them are on-chip caches and registers: very fast, but small. An H100 SXM has a 50 MB L2 cache, and 132 SMs with 256 KB of shared memory plus L1 and 256 KB of registers each, about 34 MB of each. One layer of the 8B model is 436 MB, so weights cannot stay on the chip. Each step, every layer's weights stream in from HBM and are used once.

**Decode is a thin matrix multiply.** Each weight matrix multiplies a stack of $B$ vectors. With $B=1$ it is a matrix times a vector: each weight is loaded, used for one multiply-add and dropped. A good kernel reads large contiguous pieces with many loads in flight to keep the memory system busy. The tensor cores mostly idle, which is fine, because they were never the limit.

**Prefill is a fat matrix multiply.** The activations form a matrix of $T$ rows. A tile of weights is loaded into on-chip memory once and used against many rows, which is what high intensity means. Even so, kernels do not reach the datasheet peak. "Half of peak" here is a planning assumption, not a measurement.

**Many small kernels.** One decode step runs hundreds of kernels, and each launch costs the CPU time, which is visible in a 5 ms step. Engines record the launches once and replay them with CUDA graphs. vLLM's design notes say that without graphs a step is usually bound by host time, and its optimization guide says `--enforce-eager` skips graph capture at the cost of steady-state decode performance.

::figure data-path | The same weight tile takes the same path in both phases. In decode it meets one activation row and is dropped. In prefill it meets all the prompt rows, so one read does far more work.

## How serving engines treat the two phases

On a shared GPU, a long prefill freezes everyone else. An 8,192-token prefill takes at least 133 ms on the 8B model, about 28 decode steps' worth. Every decoding user's gap between tokens jumps from 5 ms to over 130 ms once. Engines have two main answers.

**Mix the phases in one step (chunked prefill).** The scheduler sets a token budget per step. Decode tokens go in first, and a slice of a waiting prompt fills the rest, so a long prompt is spread over several steps. This works because decode is memory-bound: extra tokens cost little until the arithmetic catches up with the weight read. Arithmetic time per step for different budgets:

| Tokens per step | Arithmetic time | Effect on decoding users             |
| --------------- | --------------- | ------------------------------------ |
| 256             | 4.2 ms          | Hidden behind the 4.8 ms weight read |
| 512             | 8.3 ms          | Steps are about 3.5 ms slower        |
| 2,048           | 33.3 ms         | Every step takes about 33 ms         |
| 8,192           | 133.0 ms        | Every step takes about 133 ms        |

The budget is a dial. Small keeps the time between tokens short. Large finishes prompts sooner. In vLLM it is `max_num_batched_tokens`, and its optimization guide says smaller values give better inter-token latency, larger values better time to first token, and that chunked prefill is on by default in V1 whenever possible. The Sarathi-Serve paper describes the idea.

**Separate GPUs (disaggregation).** One group does prefill, another decode, and the KV cache moves between them. The price is the transfer: 268 MB for a 2,048-token prompt on the 8B model, about 11 ms over an assumed 25 GB/s link. The DistServe paper studies this, and vLLM's documentation says its disaggregated prefilling feature is experimental.

TensorRT-LLM speaks of a context phase and a generation phase. llama.cpp's `llama-bench` reports prompt processing and text generation as separate rows (`pp` and `tg`).

## What the user notices, and how to measure it

| Name     | Plain meaning                          |
| -------- | -------------------------------------- |
| **TTFT** | How long until the first word appears  |
| **TPOT** | How long between one word and the next |

$$\text{latency} \approx \text{TTFT} + (N - 1) \times \text{TPOT}.$$

With a TTFT of 80 ms, a TPOT of 5 ms and 300 tokens, the reply takes $80 + 299 \times 5 \approx 1{,}575$ ms. A long prompt mainly raises TTFT. A big model mainly raises TPOT. They have different fixes, so teams track them separately.

To measure your own system, log per request: prompt tokens, output tokens, arrival time, the time of every token, and the batch size. Then check three things.

1. **TPOT against the floor.** Divide the weight read time ($W$ / bandwidth) by your TPOT. For the 8B model on an H100 the floor is 4.8 ms: a TPOT of 6 ms is 80% of it, 7 ms is 68%, 10 ms is 48%. As a rough rule of this course, not a law, a figure well below 60% at batch 1 means something besides bandwidth is costing time: kernel launches (check for CUDA graphs), a CPU bottleneck, GPUs waiting on each other. A figure above 100% means your byte count is wrong.
2. **TTFT against prompt length** for requests that ran alone. Expect flat for short prompts, then a line with slope at least $2P/\text{peak}$: 16 microseconds per token at peak, about 32 at half. A steeper slope, or a bend upward, points to the attention cost below.
3. **TTFT under load.** If it sits far above the single-request line, the extra is queueing, not prefill. Use P50, P95 and P99, not the mean.

Discard warm-up requests, and report per bucket of prompt length.

## Where the simple model breaks, and how it has changed

**Long prompts.** The weight matrices cost about $2P_{\text{layers}}T$ FLOPs, linear in $T$. Attention compares every token with every earlier one and adds about $4 L T^2 H d_h$ FLOPs (full square, before skipping masked parts). For Llama 3 8B its share of the prefill work is:

| Prompt tokens | Attention share of FLOPs |
| ------------- | ------------------------ |
| 2,048         | 7%                       |
| 8,192         | 24%                      |
| 32,768        | 55%                      |

At 100,000 tokens, attention needs 5.2 PFLOP and the weight matrices 1.4 PFLOP: 6.7 seconds at peak. Kernels that skip the masked half of the scores bring it to about 4.1 seconds at peak, or 8.1 at half of it. TTFT for very long prompts is several seconds even in the best case, and the straight line bends upward.

**Mixture-of-experts models.** Each token uses only a few of many expert blocks. At batch 1 a step reads only those, but as the batch grows tokens pick different experts and a step reads most of them, so batching saves less.

**Speculative decoding.** A small model guesses several tokens and the big model checks them in one step, so one weight read can yield several tokens. It uses decode's idle arithmetic.

**Several GPUs.** Splitting multiplies usable bandwidth but adds communication, so the 47 tokens per second bound for 70B on two H100s is a ceiling you will miss.

**Precision.** At 1 byte per weight the crossover falls from 295 to about 148 tokens per step.

**Across generations.** The wall has become more important.

- _GPUs._ From A100 to H100, peak FP16 compute rose 3.2 times (312 to 989 TFLOP/s) but bandwidth only 1.7 times (2.0 to 3.35 TB/s). The ridge point went from 156 to 295.
- _Models._ Llama 2 7B uses multi-head attention with 32 KV heads: 512 KiB of cache per token, 2 GiB at 4,096 tokens. Llama 3 8B has 8 KV heads: 128 KiB per token, four times less. Llama 2 70B already used grouped-query attention.

## Common mistakes

- **Using the GPU's headline TFLOP/s to predict chat speed.** For one user, bandwidth sets the speed. Fix: divide weight bytes by bandwidth.
- **Forgetting that bytes depend on precision.** The same model in 4-bit is about four times less to carry. Fix: use the bytes per weight of the format you load.
- **Treating batching as free.** At batch 32 with 8,192-token contexts the 8B model reached 2,126 tokens per second, not 6,600. Fix: add the cache term $B \cdot S \cdot k$.
- **Mixing up GB and GiB** in cache sizes. The error is about 7%. Fix: pick one unit.
- **Using one GPU's bandwidth for a split model.** Four H100s read weights at four times the bandwidth. Fix: divide by the total, then lower the answer for communication.
- **Counting weights that are not read.** The input embedding table is a lookup, a 7% overstatement for Llama 3 8B. Fix: use the exact count against a measurement.
- **Running a long prefill unchunked beside decoding users.** An 8,192-token prefill stalls them for at least 133 ms. Fix: chunked prefill, with the token budget tuned to your TPOT target.

## Check yourself

1. What is the difference between prefill and decode?
2. What is the KV cache for?
3. Why is decoding for one user limited by memory and not by arithmetic?
4. Name one way to serve more tokens per second on the same GPU.
5. A 70B model in FP16 on a GPU with 3.35 TB/s. What is the upper bound on tokens per second for one user, if it fit on one GPU?
6. Why does a longer prompt raise TTFT but not TPOT much?
7. Llama 3 8B in 8 bits (INT8) on an A100 with 2.0 TB/s. Upper bound on tokens per second for one user, counting only the weights? Use 8.03 billion parameters.
8. How much KV cache do 16 users need at 4,096 tokens each for Llama 3 70B in FP16 (320 KiB per token)? Give GiB.
9. Llama 3 8B on an H100, batch of 64 users at 4,096 tokens each. Find the step time, tokens per second per user and the total, counting weights and caches.
10. A measured TPOT of 7.0 ms for Llama 3 8B in FP16 on an H100 at batch 1. What fraction of the memory bandwidth is that?

<details class="answers">
<summary>Show answers</summary>

1. Prefill reads the whole prompt at once. Decode writes the answer one token at a time.
2. It saves work already done on earlier tokens.
3. All the weights must be fetched to produce just one token, so the arithmetic units wait.
4. Batching or quantization.
5. 70 billion × 2 bytes = 140 GB. 140 / 3350 ≈ 42 ms per token, so at most about 24 tokens per second. (In reality a 140 GB model needs several GPUs.)
6. Prefill does more work for a longer prompt, and TTFT is the time to finish it. Each decode step still fetches the same weights, so TPOT changes only a little.
7. Weights are $8.03 \times 10^9$ bytes. $2.0 \times 10^{12} / 8.03 \times 10^9 \approx 249$ tokens per second.
8. $16 \times 4096 \times 320$ KiB = 20,971,520 KiB = 20 GiB.
9. Caches: $64 \times 4096 \times 131{,}072 = 34.4$ GB. With 16.06 GB of weights that is 50.4 GB, so memory time is $50.4 / 3350 = 15.05$ ms. Arithmetic is only 1.04 ms. Each user gets $1 / 0.01505 \approx 66$ tokens per second and the total is about 4,252.
10. $16.06 \times 10^9 / 0.007 = 2.29$ TB/s, which is $2.29 / 3.35 \approx 68\%$ of the peak.

</details>

## Going deeper

- **Roofline: an insightful visual performance model for multicore architectures (Williams, Waterman and Patterson, 2009).** The model behind FLOPs per byte. Extends the section on the one number.
- **Transformer Inference Arithmetic (Kipply).** Counts FLOPs, bytes and memory for a transformer. Extends the counting and batching sections.
- **Efficiently Scaling Transformer Inference (Pope et al., 2022).** An analytical model for splitting inference across chips, with the latency and utilization trade-off it produces. Extends the 70B example.
- **Efficient Memory Management for Large Language Model Serving with PagedAttention (Kwon et al., 2023).** How much memory naive cache layouts waste, and the fix. Extends the cache section.
- **Taming Throughput-Latency Tradeoff in LLM Inference with Sarathi-Serve (Agrawal et al., 2024).** Chunked prefill, measured. Extends the engines section.
- **DistServe (Zhong et al., 2024).** Prefill and decode on separate GPUs. Extends the engines section.
- **vLLM documentation, optimization guide.** The real settings and their effect on latency. Extends the engines section.
- **NVIDIA, NVIDIA Hopper Architecture In-Depth.** The H100 numbers for on-chip memory. Extends "What happens inside the GPU".
- **vLLM documentation, Disaggregated Prefilling.** What the experimental feature does and why. Extends the engines section.
- **The Llama 3 Herd of Models (Llama Team, 2024).** The shapes used in every example. Use it to repeat the count for other sizes.
- **Llama 2 (Touvron et al., 2023).** Table 1 shows which Llama 2 sizes use grouped-query attention. Extends "Across generations".
