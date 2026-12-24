# LLM inference on the GPU

Serving a language model is two different GPU workloads glued together. Reading the prompt (**prefill**) is a large matrix multiply that keeps the tensor cores busy. Writing the answer one token at a time (**decode**) is a stream of tiny matrix-vector products that keeps the memory bus busy and the math units idle. Almost every trick in modern inference engines follows from that split. This chapter works the numbers on one A100 80GB (2,039 GB/s, 312 TFLOPS FP16 tensor) so you can predict a serving speed before you run anything.

## Two phases, two bottlenecks

Take a 7B-parameter model with FP16 weights: 7×10⁹ × 2 B = **14 GB**. One token costs about 2 FLOPs per parameter (one multiply and one add), so **14 GFLOP per token**.

**Decode, batch 1.** To produce one token the GPU must read every weight once: 14 GB. At 2,039 GB/s that takes **6.9 ms**. The math takes 14 GFLOP / 312 TFLOPS = **0.045 ms**. The step is about 150× longer than the math needs, so the tensor cores sit idle. The arithmetic intensity is 14 GFLOP / 14 GB = **1 FLOP/B**, against a ridge point of 312 TFLOPS / 2,039 GB/s ≈ **153 FLOP/B** (D2). Upper bound on speed: 1 / 6.9 ms ≈ **146 tokens/s**, whatever the GPU's headline TFLOPS.

**Prefill, 2,048-token prompt.** The same weights are read once, but now each weight is used for 2,048 tokens. FLOPs: 2 × 7×10⁹ × 2,048 = 28.7 TFLOP, intensity ≈ 2,048 FLOP/B, far above the ridge. The step is **compute-bound**: at least 28.7 / 312 = **92 ms** at peak, so budget roughly 130 to 180 ms at realistic efficiency.

**Batching moves decode toward the ridge.** If B sequences decode together, the weights are still read once per step (14 GB, 6.9 ms) but the math grows to B × 0.045 ms. Intensity is about B FLOP/B, so decode only becomes compute-bound near **B ≈ 153**. Below that, every extra sequence is almost free: throughput grows nearly linearly with batch size while time per step barely moves.

## The KV cache: the part batching cannot share

Attention needs the keys and values of every earlier token. Recomputing them each step would cost a whole extra forward pass, so they are kept in a **KV cache** (F3 showed why the attention matrix is never stored; this is the other half of the story).

Bytes per token = 2 (K and V) × layers × KV heads × head dim × bytes per element.

| Model shape | Per token | 4,096-token sequence |
|---|---|---|
| 7B, 32 layers, 32 KV heads, d = 128, FP16 (multi-head) | 2 × 32 × 32 × 128 × 2 B = 524,288 B (0.5 MiB) | 2.0 GiB |
| same, grouped-query attention with 8 KV heads | 131,072 B (128 KiB) | 0.5 GiB |
| same, multi-query attention (1 KV head) | 16,384 B (16 KiB) | 64 MiB |

Two consequences you can compute:
- **Capacity.** After 14 GB of weights an 80 GB card has about 66 GB left. At 2.0 GiB per sequence that is about **30 sequences** of 4,096 tokens; with 8 KV heads it is about **123**. This is why the industry moved from multi-head to grouped-query attention.
- **Bandwidth.** Each decode step reads the *whole* cache of *every* sequence. One 4,096-token multi-head sequence adds 2.15 GB of reads, or **1.05 ms**. Weights are shared by the batch; caches are not. At B = 8 the cache traffic (8.4 ms) already exceeds the weight traffic (6.9 ms), and past that point doubling the batch roughly doubles the step time.

## Attention at decode time needs a different kernel

During decode the query has **one** token. A prefill kernel parallelizes over (batch, head, query block); decode has batch × heads blocks and nothing else. For B = 1 and 32 heads that is **32 thread blocks on 108 SMs**, so 70% of the GPU is idle while it streams a long cache.

The fix, called **split-KV** or flash-decoding, cuts the key/value sequence into S chunks and gives each chunk its own block. Each block returns a partial result using the online-softmax state from E3: a running maximum m, a normalizer l = Σ e^(s−m) and an unnormalized output o = Σ e^(s−m) v. The partials merge exactly:

m = max(mᵢ),  l = Σ lᵢ e^(mᵢ−m),  o = Σ oᵢ e^(mᵢ−m) / l

With S = 8 the example launches 32 × 8 = 256 blocks, enough to fill all 108 SMs with more than two blocks each. The answer is identical to the unsplit kernel; only the order of the additions changes (F8 explained why that can move the last bits).

## Paged KV cache: allocation is also a performance problem

A simple server reserves the maximum length for every request. A request that stops at 300 tokens used 150 MiB of a reserved 2 GiB: **7%**, and the rest cannot serve anyone else. **PagedAttention** treats the cache like virtual memory: it is stored in fixed blocks (for example 16 tokens = 8 MiB in the multi-head example) and a per-sequence **block table** maps token positions to blocks, which need not be contiguous. The 300-token request now holds ⌈300 / 16⌉ = 19 blocks = 152 MiB, and waste is bounded by one partly filled block per sequence. The price is one extra indirection in the attention kernel: it reads the block table, then gathers K and V from scattered blocks. Block size trades fragmentation (small blocks win) against gather efficiency (long contiguous runs win, see D1).

::figure paged-kv-and-decode | LLM prefill runs compute-bound over prompt tokens whereas decode streams the entire KV cache per token; PagedAttention eliminates contiguous reservation fragmentation.

## Shrinking the bytes: quantization

Decode is limited by bytes, so fewer bytes per weight is a direct speed-up (F8 covers the formats).
- **Weight-only 4-bit** (the GPTQ and AWQ family): 14 GB becomes 3.5 GB plus about 3% for scales (one FP16 scale per 128 weights), so about 3.6 GB. Step time bound: 3.6 GB / 2,039 GB/s ≈ **1.8 ms**, up to about **3.9× faster** than FP16. The kernel loads packed integers, unpacks and rescales them **in registers**, and feeds FP16 values to the tensor cores, so the matmul still runs in FP16. This helps small batches and does nothing for prefill, which was compute-bound.
- **KV cache in INT8 or FP8:** halves cache capacity cost and cache traffic, which matters once the cache dominates (previous section).
- **FP8 weights and activations (W8A8)** on hardware with FP8 tensor cores raise the compute roof, so they help the compute-bound regime: prefill and large batches.

Rule of thumb: bytes-saving formats pay in the memory-bound regime, FLOP-raising formats pay in the compute-bound regime.

## Scheduling: keep the GPU full, keep latency low

- **Static batching** waits for the slowest sequence in the batch. If one request generates 500 tokens and the rest 20, the batch spends 480 steps nearly empty.
- **Continuous batching** decides at *every decode step*: finished sequences leave, waiting requests join. Utilization stays high without waiting for the longest reply.
- **Chunked prefill** splits a long prompt into pieces and runs each piece alongside decode tokens. Without it a 2,048-token prefill (about 150 ms) blocks every other user's next token for that long.
- **Prefill/decode disaggregation** runs the two phases on separate GPUs, since they want different hardware settings.

The two numbers users feel are **time to first token** (TTFT, dominated by prefill and queueing) and **time per output token** (TPOT, dominated by the decode step). Higher batch raises throughput and TPOT together; the serving target decides where to stop.

## Speculative decoding: trading idle math for fewer steps

Decode leaves the math units 99% idle (1 FLOP/B against a ridge of 153), so verifying k extra tokens costs almost nothing more than one step. A small draft model proposes k tokens; the large model scores all of them in **one** pass and keeps the longest correct prefix. If each draft token is accepted with probability α, the expected tokens per large-model pass is (1 − α^(k+1)) / (1 − α). For α = 0.8 and k = 4 that is (1 − 0.328) / 0.2 = **3.36 tokens per pass**. If the draft model costs 10% of a large step per token, one round costs 1 + 4 × 0.1 = 1.4 steps, a net speed-up of 3.36 / 1.4 ≈ **2.4×** with output identical in distribution to normal sampling.

## Many GPUs and many tiny kernels

- **Tensor parallelism** splits each weight matrix across N GPUs, so each reads only 1/N of the weights per step. The price is two all-reduces per layer (after attention and after the MLP; F4, F9). For B = 1 and d_model = 4,096 each all-reduce moves only 8 KiB, so it is **latency-bound**, not bandwidth-bound. With 64 all-reduces per token (32 layers × 2) at an illustrative 5 µs each, communication adds about 0.32 ms per token. With N = 8 the weight read per GPU is 1.75 GB = 0.86 ms, so communication is already about 37% overhead: small models stop scaling early.
- **CUDA graphs.** A decode step for a 32-layer model launches several hundred small kernels. At roughly 5 µs of launch cost each (F7), launch time can match the GPU time once quantization or tensor parallelism has shrunk the step to about a millisecond. Engines capture the whole decode step as a graph and replay it with one launch. A graph needs fixed shapes, so engines keep one graph per batch-size bucket (1, 2, 4, 8, ...) and pad a batch up to the next bucket.
- **Fusion** (F3) removes round trips between small ops: residual add + normalization, QKV as one matmul, rotary embedding inside the attention kernel, dequantization inside the matmul.

## A back-of-envelope serving model

Per decode step with batch B and average context L tokens:

time ≈ (weight bytes + B × L × KV bytes per token) / memory bandwidth

Check it: weights 14 GB, B = 16, L = 2,048, KV 0.5 MiB per token: cache = 16 × 2,048 × 524,288 B = 17.2 GB; total 31.2 GB / 2,039 GB/s = **15.3 ms** per step, so 16 / 15.3 ms ≈ **1,046 tokens/s** across the batch. Replace the cache by grouped-query attention with 8 KV heads and the cache becomes 4.3 GB: 18.3 GB / 2,039 GB/s = 9.0 ms, about **1,780 tokens/s**. The model has no free parameters except the bandwidth you measure, which makes it a good first check before profiling (F5).

## In real systems

These ideas are not only on paper. vLLM is built around the paged KV cache and continuous batching. TensorRT-LLM and SGLang offer the same scheduling ideas, along with fused attention kernels, quantized weights and CUDA graphs. When you read their settings (maximum batch size, maximum number of batched tokens, KV cache memory fraction, chunked prefill on or off), each one controls a lever from the sections above.

## Common mistakes

- **Quoting one tokens-per-second number.** A single stream decodes at roughly bandwidth ÷ weight bytes. A batch of 16 produces far more tokens per second in total. Always say which of the two you mean.
- **Counting only the weights in memory.** The KV cache grows with batch size and context length, and at long context it can be larger than the weights.
- **Raising the batch size until throughput stops growing, then calling it free.** Time per output token rises with the batch. The serving target decides where to stop.
- **Treating prefill and decode as one workload.** One is compute-bound and the other is memory-bound, so a fix for one rarely helps the other.
- **Trusting the back-of-envelope model for small batches only.** It ignores launch cost and communication, so measure before you rely on it at 1 ms per step.

## Check yourself

*Not in PMPP's main text:* the KV cache, paged allocation, continuous batching and speculative decoding. They come from the serving literature (see Further reading); the GPU mechanics behind them are PMPP Ch. 5 (memory), Ch. 6 (performance) and Ch. 22.

1. A 13B-parameter FP16 model decodes at batch 1 on a GPU with 2,000 GB/s. Give the upper bound in tokens per second.
2. At what batch size does decode on this A100 reach the ridge point, ignoring the KV cache?
3. Compute the KV cache per token for 40 layers, 40 KV heads, head dimension 128, FP16.
4. Why does split-KV attention matter for batch 1 but not for a large prefill?
5. A request stops after 100 tokens. How many 16-token blocks does it hold, and how much is wasted compared with reserving 4,096 tokens?
6. Weight-only INT4 shrinks the weights 3.9×. Why does prefill speed barely change?

<details class="answers">
<summary>Show answers</summary>

1. 26 GB of weights per token: 26 / 2,000 = 13 ms, so about 77 tokens/s.
2. B ≈ 153 (ridge 312 TFLOPS / 2,039 GB/s).
3. 2 × 40 × 40 × 128 × 2 B = 819,200 B (800 KiB).
4. At batch 1 the grid has only batch × heads blocks, fewer than the SMs; a prefill has many query blocks and already fills the GPU.
5. ⌈100 / 16⌉ = 7 blocks = 112 token slots, waste 12 slots; reserving 4,096 would waste 3,996 slots (97.6%).
6. Prefill is compute-bound; fewer weight bytes do not raise the FLOP rate.

</details>

## Further reading

- Kwon et al., "Efficient Memory Management for Large Language Model Serving with PagedAttention" (2023); Yu et al., "Orca: A Distributed Serving System for Transformer-Based Generative Models" (OSDI 2022)
- Dao, "FlashAttention-2" (2023); Stanford CRFM, "Flash-Decoding for long-context inference" (2023)
- Shazeer, "Fast Transformer Decoding: One Write-Head is All You Need" (2019); Ainslie et al., "GQA" (2023)
- Frantar et al., "GPTQ" (2022); Lin et al., "AWQ" (2023)
- Leviathan et al., "Fast Inference from Transformers via Speculative Decoding" (2022); Agrawal et al., "SARATHI" (2023); Pope et al., "Efficiently Scaling Transformer Inference" (2022)
