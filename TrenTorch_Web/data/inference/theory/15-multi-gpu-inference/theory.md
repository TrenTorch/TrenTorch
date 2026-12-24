# Multi-GPU Inference: Tensor and Pipeline Parallelism

## Why one GPU is not enough

Chapter A3 showed that decode is limited by how fast the GPU reads the weights. Chapter B3 showed that the KV cache lives in the same memory. Both facts break once the model is larger than one GPU.

Llama 3 70B has 70.55 billion parameters, which is 141.1 GB in BF16. An H100 holds 80 GB. Even in FP8 the weights are 70.55 GB, and an engine allowed 90 percent of memory (72 GB) has 1.45 GB left for the KV cache. That is about 4,400 tokens of BF16 cache, half of one 8k conversation. The model fits and is useless.

There are two separate reasons to use several GPUs:

- **Capacity.** Weights plus cache must fit. Split across $N$ GPUs, each holds about $1/N$ of the weights.
- **Speed.** A decode step reads every weight once. If $N$ GPUs read their shares at the same time, the read takes about $1/N$ as long, because you have $N$ times the memory bandwidth.

Splitting has a price: the GPUs must exchange data, and a single GPU never pays that. This chapter covers how the split is done, what the exchange costs, and how to choose.

## Three ways to split a model

**Data parallelism (replicas).** Each GPU, or group of GPUs, holds a full copy and serves different requests. No communication inside a request. It adds traffic capacity, not model size, and no request gets faster.

**Tensor parallelism (TP).** Every weight matrix is cut into pieces, one per GPU. All GPUs work on every token of every layer and exchange partial results inside each layer.

**Pipeline parallelism (PP).** The layers are cut into groups called stages. A token goes through stage 1, then stage 2, and so on, and stages pass activations along.

A fourth kind, expert parallelism, belongs to mixture-of-experts models and is covered in chapter D2. Real deployments combine these: TP inside one machine, PP across machines if needed, and replicas of the whole thing for traffic. The sections below show why that order is the usual one.

## Tensor parallelism: splitting one matrix

Start with a feed-forward block, $Y = f(XW_1)\,W_2$, where $f$ acts on each number separately.

Cut $W_1$ into $N$ blocks of **columns**. Then $XW_1$ is also $N$ blocks, and each GPU computes its own with no help. The nonlinearity works on each block alone. Now cut $W_2$ into $N$ blocks of **rows**, matching the columns. The product becomes a sum:

$$Y = \sum_{i=1}^{N} f\!\left(XW_1^{(i)}\right) W_2^{(i)}$$

Each GPU computes one term, a full-size (tokens, hidden) tensor that is only a partial answer. Adding the $N$ partial answers is one **all-reduce**: every GPU contributes a tensor and every GPU receives the sum.

Why columns first? A column split lets $f$ run locally. A row split of $W_1$ would leave each GPU with a partial sum, and $f(a+b)$ is not $f(a)+f(b)$, so the pieces would have to be added before $f$. Columns then rows needs one communication step for the whole block. This is the layout from the Megatron-LM paper. Llama's gated block, SiLU(gate) times up, then down, works the same way: gate and up are split by columns, so the product stays local, and down is split by rows.

You can check it with four "GPUs" that are slices of the same matrices:

```python
import numpy as np

rng = np.random.default_rng(0)
d, f, N, T = 16, 64, 4, 5            # hidden, ffn, "GPUs", tokens
X  = rng.standard_normal((T, d))
W1 = rng.standard_normal((d, f))     # up projection
W2 = rng.standard_normal((f, d))     # down projection
gelu = lambda x: 0.5 * x * (1 + np.tanh(0.79788456 * (x + 0.044715 * x**3)))

full = gelu(X @ W1) @ W2

partials = []
for i in range(N):
    cols = slice(i * f // N, (i + 1) * f // N)
    partials.append(gelu(X @ W1[:, cols]) @ W2[cols, :])   # no communication here
split = sum(partials)                                      # the all-reduce

print(np.abs(full - split).max() < 1e-9)
```

It prints `True`.

## A whole layer, and its two all-reduces

Heads are independent (chapter B2), so each GPU takes a group of heads. For Llama 3 70B (64 query heads, 8 KV heads, head dimension 128, hidden size 8192) on 8 GPUs:

- Each GPU holds 8 query heads and 1 KV head: 1,024 query columns, and 128 columns each for keys and values.
- Each GPU runs attention for its heads against its part of the KV cache. No communication.
- The output projection is split by rows to match. Each GPU makes a partial (tokens, 8192) tensor. **All-reduce one.**
- The feed-forward block holds 3,584 of the 28,672 gate and up columns per GPU, and the matching rows of down. **All-reduce two.**

Normalisation and residual additions run on the full vector, which every GPU holds after an all-reduce, so each GPU repeats that small job.

Two all-reduces per layer is fixed by the layout. Llama 3 70B has 80 layers, so a forward pass has **160** all-reduces. Llama 3.1 405B has 126 layers, so **252**. The message size is **tokens in the step × hidden size × bytes**. It does not depend on $N$ or on the feed-forward width. For 32 decode tokens on 70B it is $32 \times 8192 \times 2 = 512$ KiB. For a 4,096-token prefill it is 64 MiB. Two more steps happen once per pass: the embedding lookup and the final logits, which are split along the vocabulary.

::figure layer-tp | Each GPU runs its own heads and its slice of the output projection, then one all-reduce adds the partial tensors. The feed-forward block repeats the pattern: columns of gate and up, rows of down, a second all-reduce. Two per layer, 160 per forward pass of Llama 3 70B.

## What an all-reduce costs

The standard method is a **ring**. Picture the $N$ GPUs in a circle, with the tensor of $S$ bytes cut into $N$ chunks. In the first phase each GPU passes chunks around, adding as it goes, until each holds one finished chunk of the sum. In the second phase the finished chunks go around once more. Each phase moves $N-1$ chunks of size $S/N$ through every link, so

$$t_{\text{ar}} \approx \frac{2(N-1)}{N}\cdot\frac{S}{\text{BW}} + t_0$$

where BW is one GPU's link speed in one direction and $t_0$ is a fixed start-up cost. The bandwidth term barely grows with $N$ (the factor is 1 for 2 GPUs and 1.75 for 8). The fixed term grows, because the ring takes $2(N-1)$ hops.

Link speed varies most between machines:

- **NVLink on H100:** NVIDIA lists 900 GB/s per GPU. I take that as both directions added together, so about 450 GB/s each way. (NVIDIA's own page does not say which, so this is my reading of its convention. It lists PCIe Gen5 as 128 GB/s on the same page, which is 64 each way.) GPUs on an 8-GPU HGX or DGX board reach each other through NVSwitch.
- **PCIe Gen5 x16:** about 64 GB/s each way. **Gen4:** about 32 GB/s, half of Gen5.

This is the bandwidth term for one all-reduce on 8 GPUs, from the ideal formula, computed in Python. Real kernels reach less.

| Tokens in step  | Message | NVLink 450 GB/s | PCIe5 64 GB/s | PCIe4 32 GB/s |
| --------------- | ------- | --------------- | ------------- | ------------- |
| 32 (decode)     | 512 KiB | 2.0 µs          | 14.3 µs       | 28.7 µs       |
| 256 (decode)    | 4 MiB   | 16.3 µs         | 114.7 µs      | 229.4 µs      |
| 4,096 (prefill) | 64 MiB  | 261 µs          | 1,835 µs      | 3,670 µs      |

**Decode on NVLink is limited by latency.** At 32 tokens the transfer is 2 µs and the start-up $t_0$ is likely larger. Below I use $t_0$ of 10 to 20 µs per all-reduce. That is my assumption for small messages on NVLink, so measure yours. It also means the number of calls matters more than the link speed.

**Prefill on PCIe is a disaster.** A 4,096-token prefill of 70B has 160 all-reduces of 64 MiB. On NVLink they take $160 \times 261\ \mu s = 41.8$ ms. On PCIe Gen5 they take 294 ms, on Gen4 587 ms. The compute is $2 \times 70.55 \times 10^9 \times 4096 / 8 = 72.2$ TFLOP per GPU, which is 73 ms at the H100's peak of 989 TFLOP/s. Even on NVLink the communication is a large slice of the compute. On PCIe it is several times the compute, and overlapping the two cannot hide that.

::figure prefill-allreduce-time | The 160 all-reduces of a 4,096-token prefill take 41.8 ms on NVLink, 294 ms on PCIe Gen5 and 587 ms on Gen4, against 73 ms of compute per GPU. Only NVLink stays under the compute line.

## Worked example: Llama 3 70B on 2, 4 and 8 GPUs

BF16 weights, H100 80 GB, 90 percent usable, 3.35 TB/s, 320 KiB of cache per token (chapter B3), and $t_0 = 10$ µs.

| TP  | Weights per GPU | Cache room per GPU | Cache tokens in total | Weight read per step | Step with 160 all-reduces | One user, tokens per second |
| --- | --------------- | ------------------ | --------------------- | -------------------- | ------------------------- | --------------------------- |
| 2   | 70.55 GB        | 1.45 GB            | 8,850                 | 21.06 ms             | 22.66 ms                  | 44.1                        |
| 4   | 35.28 GB        | 36.73 GB           | 448,303               | 10.53 ms             | 12.13 ms                  | 82.4                        |
| 8   | 17.64 GB        | 54.36 GB           | 1,327,209             | 5.26 ms              | 6.86 ms                   | 145.7                       |

On capacity: TP=2 holds the weights but almost no cache, so it is not a real deployment in BF16. Going from 4 to 8 GPUs triples the cache (2.96 times), because each GPU's weights shrink and free room.

On speed: the weight read halves when $N$ doubles, but the 1.6 ms of communication does not. At TP=4 it is 13 percent of the step, at TP=8 it is 23 percent. One user speeds up by $12.13/6.86 = 1.77$ times, not 2. At $t_0 = 20$ µs the shares are 23 and 38 percent. A fixed cost turns into diminishing returns.

Now add traffic: 16 sequences of 4,096 tokens hold 21.5 GB of cache, which each step also reads. This function reproduces the numbers:

```python
def step_ms(params, n_gpu, kv_bytes, layers, ar_latency_us, bw=3.35e12):
    read = (params * 2 + kv_bytes) / n_gpu            # BF16 weights plus cache, per GPU
    return read / bw * 1e3 + 2 * layers * ar_latency_us / 1e3

kv = 16 * 4096 * 2 * 80 * 8 * 128 * 2                  # 16 sequences of 4,096 tokens
for n in (4, 8):
    t = step_ms(70.55e9, n, kv, 80, 10)
    print(n, round(t, 2), round(1e3 / t, 1), round(16e3 / t))
```

It prints `4 13.73 72.8 1165` and `8 7.67 130.4 2087`: step time in ms, tokens per second for one user, total tokens per second. Eight GPUs give 79 percent more total output than four for twice the hardware, so output per GPU falls from 291 to 261 tokens per second.

## KV cache sharding and grouped-query attention

The KV cache belongs to the KV heads, and TP splits by head. Llama 3 70B has 8 KV heads. With TP=8 each GPU holds one and stores $2 \times 80 \times 128 \times 2 = 40$ KiB per token, an eighth of the 320 KiB. It reads only that slice, with no communication, so in decode both the weight read and the cache read divide by $N$.

If $N$ is larger than the KV head count, a head cannot be cut in two, because attention needs a whole key and value vector. So the head is **copied** onto several GPUs, each copy serving a different group of query heads.

For 70B on TP=16, each GPU has 4 query heads and one KV head, and every KV head lives on 2 GPUs. Cache per token across the machine doubles to 640 KiB, while each GPU still stores 40 KiB. Weights per GPU drop to 8.8 GB, which leaves 63.2 GB of room each, and the machine holds 1.54 million tokens. That is only 16 percent more than the 1.33 million at TP=8, for twice the GPUs. Without copying it would be 3.09 million.

For Llama 3.1 405B (128 query heads, 8 KV heads, 126 layers) the cache costs $2 \times 126 \times 8 \times 128 \times 2 = 516{,}096$ bytes, 504 KiB per token, so one 128k sequence is 63 GiB. TP=16 would copy every KV head twice, which is one reason to prefer TP=8 inside a machine. Another rule engines enforce: the query head count must divide by the TP size (the vLLM documentation says so).

## Pipeline parallelism and its bubbles

PP cuts the model along depth. With 80 layers and 4 stages, each stage holds 20 layers. A stage sends the hidden state of each token to the next: $8192 \times 2 = 16$ KiB per token for 70B and 32 KiB for 405B. A 64-token step on 405B sends 2 MiB over a stage boundary, 42 µs on a 50 GB/s link. Tensor parallelism makes 252 collective calls where PP makes one send per boundary, so PP suits slow links.

The price: **PP does not make one request faster.** A token visits every stage in turn, so its latency is the sum of the stage times, and the same weight bytes are read, just by different GPUs one after another. PP gives memory ($1/p$ of the layers per GPU) and, if every stage stays busy, throughput. Keeping them busy needs **microbatches**: while stage 2 works on microbatch 1, stage 1 starts microbatch 2.

The idle corners at the start and end are the **bubble**. With $p$ stages and $m$ equal microbatches there are $m+p-1$ time slots, and each stage works in $m$ of them:

$$\text{bubble fraction} = \frac{p-1}{m+p-1}$$

| Stages $p$ | $m=1$ | $m=2$ | $m=4$ | $m=8$ | $m=16$ |
| ---------- | ----- | ----- | ----- | ----- | ------ |
| 2          | 50%   | 33%   | 20%   | 11%   | 5.9%   |
| 4          | 75%   | 60%   | 43%   | 27%   | 15.8%  |

The formula comes from training (GPipe states the bubble as proportional to (K-1)/(M+K-1) for K stages and M microbatches). The Llama 3 paper notes that bubbles are not an issue in inference in the same way, since there is no backward pass and no pipeline flush, and uses microbatches to raise throughput. In decode with continuous batching (chapter C3) new work keeps arriving, so $p$ microbatches can stay in flight with no bubble. But that hides a different cost: each stage reads its weights once per microbatch, so splitting a batch into $p$ microbatches makes each weight read serve fewer tokens. In the bandwidth-bound regime of chapter A3 that read is the main cost, and the 405B example shows it. Prefill pipelines more easily, since a long prompt can be cut into chunks (chapter C3) that act as microbatches. Stages must also be balanced, because the slowest sets the pace: 126 layers over 4 stages gives 32, 32, 31, 31, and a stage that also holds the embedding or output matrix carries extra.

::figure pipeline-bubble | With 4 stages and 4 microbatches the diagonal band of busy cells leaves 12 of 28 cells idle in the two corners. That bubble is 3/7, or 42.9 percent, and it shrinks as the microbatch count grows.

## Worked example: Llama 3.1 405B

The shape from the Llama 3 paper: 126 layers, hidden size 16,384, feed-forward size 53,248, 128 query heads, 8 KV heads, head dimension 128, vocabulary 128,256. Summing the matrices from that shape gives 405.85 billion parameters, which matches the model's name, so I trust it.

BF16 weights are 811.7 GB and one 8-GPU H100 machine has 640 GB. Three options:

| Option                        | GPUs | Weights per GPU | Cache room per GPU | Cache tokens (BF16 cache)  |
| ----------------------------- | ---- | --------------- | ------------------ | -------------------------- |
| FP8 weights, TP=8             | 8    | 50.7 GB         | 21.3 GB            | 329,688                    |
| BF16, TP=16 over two machines | 16   | 50.7 GB         | 21.3 GB            | 329,688 (KV heads doubled) |
| BF16, TP=8 and PP=2           | 16   | 50.7 GB         | 21.3 GB            | 659,376                    |

The last two use the same 16 GPUs, but PP=2 holds twice the cache because no KV head is copied. It also keeps the all-reduces inside a machine. TP=16 sends 252 all-reduces per pass across machines. With a 400 Gb/s network (about 50 GB/s per GPU, my assumption) and 32 decode tokens, each moves 1 MiB and the bandwidth term alone is 39 µs. That is $252 \times 39\ \mu s = 9.9$ ms per step, on top of 15.1 ms of weight reading. TP=8 with PP=2 sends one small message between machines.

The Llama 3 paper says BF16 405B does not fit on one machine with 8 H100s, so it serves it in BF16 on 16 GPUs across two machines: tensor parallelism inside a machine, where NVLink is fast, and pipeline parallelism across machines, where bandwidth is lower and latency higher. This matches the last row of the table. The paper also tests FP8 inference as the alternative. It does not state how many GPUs the FP8 model needs, so the first row is my arithmetic: 405.85 GB of FP8 weights over 8 GPUs fits.

One caution on that row. The paper's FP8 recipe quantizes mostly the feed-forward layers. It leaves the attention weights and the first and last layers in higher precision. If attention stayed in BF16, it would add about 72 GB (attention holds 71.9 billion parameters, one extra byte each). That is 59.7 GB per GPU, 12.3 GB of cache room and about 190,000 cache tokens. So the first row is the ideal case, and a real FP8 checkpoint is a little larger. Check the file size of the one you use.

Speed, in the bandwidth-bound regime, ignoring cache reads and communication, and counting the whole model as FP8 (the ideal case above). Reading 50.7 GB takes 15.14 ms.

- **FP8, TP=8, batch 64.** A step takes 15.14 ms and makes 64 tokens: **4,226 tokens per second** on 8 GPUs (528 per GPU). One user gets 66.
- **BF16, TP=8 and PP=2, batch 64 as two microbatches of 32.** A microbatch needs two stage passes, 30.3 ms, per token, and both stages stay busy, so 64 tokens come out every 30.3 ms: **2,113 tokens per second** on 16 GPUs (132 per GPU). One user gets 33.

Per GPU, BF16 on two machines is four times worse. Half is 2-byte against 1-byte weights. The other half is that each weight read now serves 32 tokens instead of 64. PP is a capacity tool, and quantization (chapters B6 and C2) is worth a lot when it removes a whole dimension of parallelism. Test FP8 quality on your own tasks.

Prefill is costly too. A 4,096-token prefill of 405B is $2 \times 405.85 \times 10^9 \times 4096/8 = 416$ TFLOP per GPU, 420 ms at peak. Its 252 all-reduces of 128 MiB take about 132 ms in the ideal NVLink ring, 31 percent on top.

## Choosing TP, PP and replicas

Latency and throughput pull apart. Wider TP shortens every step (good for each user) but spends more of it on communication (worse GPU efficiency). Replicas are the reverse: no communication, but each one holds and reads the weights.

A case that surprises people: 8 H100s, Llama 3 70B, 32 concurrent sequences of 4,096 tokens. Option A is one TP=8 replica. Option B is two TP=4 replicas with 16 sequences each. With $t_0 = 10$ µs:

| Layout             | Step     | Total tokens per second | Per-user tokens per second | Cache tokens |
| ------------------ | -------- | ----------------------- | -------------------------- | ------------ |
| One replica, TP=8  | 8.47 ms  | 3,779                   | 118                        | 1,327,209    |
| Two replicas, TP=4 | 13.73 ms | 2,330                   | 72.8                       | 896,606      |

The wide replica wins every column. Two replicas read the 141 GB of weights twice per step, and at this batch size that read is the main cost. At $t_0 = 20$ µs it is 3,178 against 2,087 tokens per second. Replicas win when the batch is large enough that a step is compute-bound, when links are slow, or when you want two copies for availability.

### Back-of-the-envelope recipe

1. **Capacity.** Cache room per GPU = 0.9 × memory − (parameters × bytes) / $N$. Multiply by $N$, divide by cache bytes per token (counting copied KV heads). Reject any $N$ that holds fewer tokens than your context times your concurrency.
2. **Divisibility.** Query heads must divide by TP. Prefer TP at or below the KV head count.
3. **Speed.** Step ≈ (weight bytes + cache bytes read) / ($N$ × bandwidth) + 2 × layers × $t_0$. Keep communication below about a quarter of the step (my rule of thumb, not a standard).
4. **Placement.** TP inside one NVLink machine, PP across machines. Without NVLink, prefer PP or replicas over wide TP, and expect slow prefill.
5. **Replicate.** Once one replica meets the per-user target, add replicas for traffic.

## In real systems

In vLLM, `--tensor-parallel-size` and `--pipeline-parallel-size` set TP and PP, and `--data-parallel-size` runs replicas (documented on its data-parallel deployment page). Its parallelism documentation gives the usual practice: set TP to the number of GPUs per machine and PP to the number of machines, so 16 GPUs on two machines use TP=8 and PP=2. It warns that on GPUs without NVLink, frequent tensor-parallel collectives can be expensive, and that the number of attention heads must divide by the TP size. Workers are started with Ray or multiprocessing, and the exchange goes through NCCL, NVIDIA's collective library, which offers ring and tree all-reduce algorithms among others (chosen automatically by default) and runs over NVLink, PCIe and the network. Hugging Face's text-generation-inference launcher shards with `--num-shard`.

llama.cpp, for several local GPUs, by default (`--split-mode layer`) gives each GPU a block of whole layers, which its help text calls pipelined (the pipeline idea without microbatching). It also offers `--split-mode row`, which splits weights by rows and is closer to tensor parallelism. For one user without NVLink the layer split is often better, because it avoids per-layer all-reduces.

### Measuring it yourself

- **Topology.** `nvidia-smi topo -m` shows how GPU pairs connect. NV entries mean NVLink. PIX, PXB or SYS mean PCIe paths, and SYS crosses the CPU interconnect.
- **The link.** Build NVIDIA's `nccl-tests` and run `all_reduce_perf` at your message sizes (512 KiB, 4 MiB, 64 MiB for 70B). On NVLink, expect small messages to take a few to a few tens of microseconds and large messages to reach a good fraction of the ideal bandwidth (my expectation, not a spec; compare against another healthy machine of the same type). Unhealthy: PCIe-like numbers on a machine that should have NVLink, often a topology or container problem.
- **The engine.** Profile one decode step and add the time in NCCL kernels. Healthy: under about a quarter of the step (my rule of thumb). Worrying: over about 40 percent (also my rule of thumb), or a step that does not shrink when you double TP.
- **The cache.** Compare the engine's start-up cache token count with your arithmetic. Lower than expected means copied KV heads or a larger activation reserve.

## Common mistakes

- **Checking only that the weights fit.** 70B in BF16 on two GPUs leaves 1.45 GB of cache room per GPU. Fix: size the cache room first and require it to hold your context times your concurrency.
- **Expecting $N$ times the speed.** TP=4 to TP=8 gave 1.77 times in the example. Fix: include $2 \times \text{layers} \times t_0$ in the estimate.
- **Running TP across machines.** A 126-layer model sends 252 all-reduces per pass over the network, 9.9 ms of bandwidth time in the example. Fix: TP inside a machine, PP between machines.
- **Going past the KV head count and expecting a smaller cache.** At TP=16 the 70B machine holds 1.54 million tokens, not 3.09 million. Fix: stay at or below 8 for Llama 3, or accept the copies.
- **Using PP to cut latency.** A token still visits every stage: 33 tokens per second for one user on BF16 with PP, against 66 on FP8 in one machine. Fix: use PP for capacity, TP or quantization for speed.
- **Picking a TP size the heads do not divide.** TP=3 cannot split 64 query heads or 8 KV heads evenly. Fix: use 2, 4 or 8 for Llama 3.
- **Treating decode all-reduces as a bandwidth problem.** A 512 KiB message needs 2 µs of transfer on NVLink, so a faster link changes little. Fix: count the calls and the start-up cost of each.
- **Benchmarking one batch size.** PCIe hurts prefill, call latency hurts decode, and replicas win at large batch. Fix: measure at the batch sizes and prompt lengths you will serve.

## Check yourself

1. Llama 3 70B in FP8 (1 byte per parameter) runs on 2 H100s, 90 percent usable. How many weight GB per GPU, how much cache room per GPU, and how many tokens of BF16 cache in total?
2. How many bytes is the all-reduce message for 64 decode tokens at hidden size 8192 in BF16? How long is the ring bandwidth term on 8 GPUs at 450 GB/s?
3. Why is the feed-forward block split by columns first and rows second?
4. How many all-reduces does one forward pass of Llama 3.1 405B need with TP, and why does the count not depend on $N$?
5. A pipeline has 4 stages and 8 microbatches. What fraction of stage time is bubble?
6. Llama 3 70B on TP=16: how many bytes of cache per token does each GPU store, and the whole machine? Compare with TP=8.
7. On TP=8 the 70B weight read takes 5.26 ms. If each of the 160 all-reduces costs 15 µs, what is the step time and the communication share?
8. Why does a pipeline stage boundary move so little data, and where does that suggest using PP?
9. An 8-GPU machine has only PCIe Gen4. You serve 70B with long prompts. What is the bandwidth term of the all-reduces in a 4,096-token prefill, and what could you use instead of TP=8?
10. For 405B in BF16 on 16 GPUs, TP=16 and TP=8 with PP=2 have equal weights per GPU. Which holds more cache tokens, and by how much?

<details class="answers">
<summary>Show answers</summary>

1. 70.55 GB of weights, so 35.28 GB per GPU. Room is $72 - 35.28 = 36.72$ GB per GPU, 73.45 GB for both. At 327,680 bytes per token that is about 224,000 tokens.
2. $64 \times 8192 \times 2 = 1{,}048{,}576$ bytes (1 MiB). Ring term: $2 \times 7/8 \times 1{,}048{,}576 / (450 \times 10^9) = 4.08$ µs, before start-up cost.
3. After the column split each GPU holds a block of activations and applies the nonlinearity locally. Row-splitting the second matrix turns the product into a sum of partial results, which one all-reduce adds. Splitting rows first would force a sum before the nonlinearity, and $f(a+b) \ne f(a)+f(b)$.
4. Two per layer (attention output and feed-forward output), so $2 \times 126 = 252$. Each layer needs one sum over the GPUs whatever their number. $N$ changes the ring size and the cost per call, not the count.
5. $(4-1)/(8+4-1) = 3/11 = 27.3$ percent.
6. Each GPU stores one KV head, $2 \times 80 \times 128 \times 2 = 40$ KiB per token. The machine stores every KV head twice, 640 KiB per token, against 320 KiB at TP=8. The per-GPU figure equals TP=8's, so doubling the GPUs does not shrink the cache per GPU.
7. $160 \times 15 = 2.4$ ms, so the step is $5.26 + 2.4 = 7.66$ ms and communication is 31 percent.
8. It carries only each token's hidden state, 16 KiB per token for 70B, once per boundary, instead of two sums per layer. So it suits slow links between machines. It does not reduce the latency of one request.
9. Each all-reduce is 64 MiB and takes about 3.67 ms on Gen4, so 160 take 587 ms against 73 ms of compute. Consider a layer split or PP (fewer, smaller transfers), or two TP=4 replicas.
10. TP=8 with PP=2 holds 659,376 tokens and TP=16 holds 329,688, because TP=16 stores every KV head twice. The first holds twice as many.

</details>

## Going deeper

- **Shoeybi et al., Megatron-LM (2019).** The column-then-row split of attention and the feed-forward block, with the two sums per layer. Extends the tensor parallelism and whole-layer sections.
- **Narayanan et al., Efficient Large-Scale Language Model Training on GPU Clusters Using Megatron-LM (2021).** Combines tensor, pipeline and data parallelism and analyses the bubble, including interleaved schedules. Extends the pipeline and choosing sections.
- **Huang et al., GPipe (2018).** The microbatch idea and the bubble formula. Extends the pipeline section.
- **Pope et al., Efficiently Scaling Transformer Inference (2022).** The communication cost of different layouts for inference, and when a layout stops paying. Extends the all-reduce cost and recipe sections.
- **Aminabadi et al., DeepSpeed Inference (2022).** An early multi-GPU transformer inference system, with kernel and communication design. Extends the real systems section.
- **Dubey et al., The Llama 3 Herd of Models (2024).** The 70B and 405B shapes, the two-machine BF16 setup with pipeline parallelism, and the FP8 recipe. Extends the worked examples.
- **vLLM documentation, Parallelism and Scaling.** The flags, the TP-inside and PP-across rule and the NVLink caution. Extends the real systems section.
- **vLLM documentation, Data Parallel Deployment.** The `--data-parallel-size` flag for replicas. Extends the choosing section.
- **NVIDIA, H100 Tensor Core GPU page.** The NVLink, PCIe Gen5 and memory bandwidth figures used here. Extends the all-reduce cost section.
- **llama.cpp server README.** The `--split-mode` options. Extends the real systems section.
- **NVIDIA NCCL documentation and the nccl-tests repository.** The collective operations and the benchmark that measures them on your machine. Extends the all-reduce cost and measuring sections.
