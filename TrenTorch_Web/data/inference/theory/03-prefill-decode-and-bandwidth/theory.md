# Prefill, Decode & The Memory-Bandwidth Wall

## Two phases of every answer

When you send a prompt, the model works in two stages.

1. **Prefill:** it reads your whole prompt at once.
2. **Decode:** it writes the answer, one token at a time.

While reading, the model saves notes about each token so it never has to re-read them. These saved notes are called the **KV cache** (the letters stand for keys and values, which you will meet in the attention chapter). Without the cache, the model would redo all earlier work for every new token.

## A kitchen picture

A GPU is a very fast cook with a storeroom down the hall.

- The **cook** is the arithmetic units. Their speed is measured in FLOP/s (calculations per second).
- The **corridor** to the storeroom is memory bandwidth: how many bytes can be carried per second.
- The model's **weights** (the numbers it learned in training) live in the storeroom.

The cook is extremely fast. The corridor is the narrow part.

## Why the two phases behave differently

The weights must be carried from memory every time the model takes a step.

- In **prefill**, one trip serves hundreds of prompt tokens at once. The cook is busy all the time. We say it is **compute-bound**: faster arithmetic would help.
- In **decode**, one trip serves a single token. The cook waits for the next delivery. We say it is **memory-bound**: a wider corridor, or less to carry, would help.

::figure phases | One trip to memory produces many results in prefill and one in decode.

The limit on decode is often called the **memory-bandwidth wall**.

## One number that decides it: FLOPs per byte

Engineers summarise the kitchen picture in one ratio, the **arithmetic intensity**: how many calculations you do for each byte you fetch.

$$\text{intensity} = \frac{\text{FLOPs}}{\text{bytes moved}}$$

Every GPU has a break-even point, called the **ridge point**: its peak FLOP/s divided by its peak bytes/s. If your work does fewer FLOPs per byte than the ridge point, memory is the limit. If it does more, arithmetic is.

For an NVIDIA H100 (SXM) the datasheet numbers are about 989 TFLOP/s for FP16 and 3.35 TB/s of memory bandwidth, so the ridge point is

$$\frac{989 \times 10^{12}}{3.35 \times 10^{12}} \approx 295 \text{ FLOP per byte.}$$

Now count the work for a model with $P$ parameters in FP16. Each parameter takes part in one multiply and one add per token, so about $2P$ FLOPs per token. Each parameter is 2 bytes.

- **Decode, one user:** $2P$ FLOPs for $2P$ bytes of weights. Intensity is about **1 FLOP/byte**, nearly 300 times below the ridge point. Deeply memory-bound.
- **Prefill, $T$ prompt tokens:** the same weights are fetched once but used $T$ times, so intensity is about **$T$ FLOP/byte**. Past a few hundred tokens it crosses the ridge point and becomes compute-bound.

## A real example

Llama 3 8B has about 8.03 billion parameters, so about 16 GB of weights in FP16. The H100 moves about 3,350 GB per second.

$$\text{time for one token} \approx \frac{16}{3350} \approx 0.0048 \text{ seconds}$$

So one user gets at most about **208 tokens per second**, however fast the arithmetic is. In practice you see somewhat less, because reading the KV cache and launching kernels also take time.

Prefill is the opposite. A 2,048-token prompt needs about $2 \times 8.03\times10^9 \times 2048 \approx 33$ TFLOP. At 989 TFLOP/s that is at least **33 ms**, and real kernels often reach half of the peak, so plan for 60 to 70 ms. The arithmetic is the limit here, not the corridor.

## Three ways to get more out of it

| Idea              | What it does                                           |
| ----------------- | ------------------------------------------------------ |
| **Batching**      | Serve many users with the same trip to memory          |
| **Quantization**  | Store weights in fewer bits, so there is less to carry |
| **Smarter cache** | Keep smaller notes, so more users fit in memory        |

Batching is the big one. If 32 users decode together, the weights still cross the corridor once per step, so each step takes about the same 4.8 ms, but it now produces 32 tokens. The total rate is about $32 \times 208 \approx 6{,}600$ tokens per second. Each user still sees roughly 208 tokens per second, until the KV caches (which are _not_ shared between users) start to take a noticeable share of the traffic.

Try it: move the batch slider and watch the total tokens per second climb.

::viz roofline | Batch size and weight precision

::figure roofline | For the curious: the same idea as a chart, with the FLOP-per-byte ratio along the bottom.

## The KV cache has a size

Each token stores a key and a value in every layer. Llama 3 8B has 32 layers, 8 KV heads and 128 numbers per head, so one token needs

$$2 \times 32 \times 8 \times 128 \times 2\ \text{bytes} = 131{,}072\ \text{bytes} = 128\ \text{KiB}.$$

A 2,048-token prompt therefore leaves a cache of 256 MiB. That is small next to the 16 GB of weights for one user, but for 64 users it is 16 GB, as much as the weights. Memory for the cache is why serving engines care so much about how it is stored (a later chapter).

## What the user notices

| Name     | Plain meaning                          |
| -------- | -------------------------------------- |
| **TTFT** | How long until the first word appears  |
| **TPOT** | How long between one word and the next |

The total time for a reply is

$$\text{latency} \approx \text{TTFT} + (N - 1) \times \text{TPOT}.$$

With a TTFT of 80 ms, a TPOT of 5 ms and 300 tokens, the reply takes $80 + 299 \times 5 \approx 1{,}575$ ms.

A long prompt mainly raises TTFT, because prefill has more to read. A big model mainly raises TPOT, because each decode step carries more weights. The two have different fixes, which is why serving teams track them separately.

## Common mistakes

- **Using the GPU's headline TFLOP/s to predict chat speed.** For one user, bandwidth sets the speed, not TFLOP/s.
- **Forgetting that bytes depend on precision.** The same model in 4-bit is about four times less to carry.
- **Treating batching as free.** It is nearly free while decode is memory-bound, and not at all once the KV cache or the arithmetic becomes the limit.
- **Mixing up GB and GiB** when estimating cache sizes. The error is about 7%.

## Check yourself

1. What is the difference between prefill and decode?
2. What is the KV cache for?
3. Why is decoding for one user limited by memory and not by arithmetic?
4. Name one way to serve more tokens per second on the same GPU.
5. A 70B model in FP16 on a GPU with 3.35 TB/s. What is the upper bound on tokens per second for one user, if it fit on one GPU?
6. Why does a longer prompt raise TTFT but not TPOT much?

<details class="answers">
<summary>Show answers</summary>

1. Prefill reads the whole prompt at once. Decode writes the answer one token at a time.
2. It saves work already done on earlier tokens.
3. All the weights must be fetched to produce just one token, so the arithmetic units wait.
4. Batching or quantization.
5. 70 billion × 2 bytes = 140 GB. 140 / 3350 ≈ 42 ms per token, so at most about 24 tokens per second. (In reality a 140 GB model needs several GPUs.)
6. Prefill does more work for a longer prompt, and TTFT is the time to finish it. Each decode step still fetches the same weights, so TPOT changes only a little.

</details>
