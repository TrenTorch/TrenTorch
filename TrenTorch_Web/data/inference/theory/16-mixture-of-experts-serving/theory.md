# Mixture-of-Experts Serving

## What an MoE layer is

In a dense transformer every token goes through every weight. To make a model smarter you add parameters, and every added parameter adds math for every token and bytes to read at every decode step. Training cost and serving cost both grow with the model.

A **mixture-of-experts** (MoE) layer breaks that link. It keeps several copies of the feed-forward block, called **experts**, and a small **router** that picks a few experts for each token. The token skips the rest. The model can hold many parameters (a big memory of facts and skills) while each token pays for only a few of them.

In practice only the feed-forward block is replaced. Attention stays dense and shared by all tokens. Mixtral 8x7B, from Mistral AI, is the standard example. Each of its 32 layers has 8 experts, and each token uses 2 of them. Its attention is the same grouped-query attention as Mistral 7B: 32 query heads, 8 KV heads, head dimension 128 (chapter B2).

This chapter asks what that change does to serving. The short version: it cuts the math per token, it does **not** cut the memory you must hold, and for decode, which is limited by reading weights (chapter A3), the saving is smaller than the name suggests.

## The router and top-k

The router is one linear layer, hidden size to number of experts. For a token vector $x$ it gives one score per expert, $s = xW_r$. The token goes to the $k$ experts with the highest scores. Their outputs are mixed with weights from a softmax **over those $k$ scores only** (this is how Mixtral does it):

$$y = \sum_{i \in \text{top-}k(s)} g_i \, E_i(x), \qquad g = \text{softmax}\big(s_{\text{top-}k}\big)$$

Here is the whole idea in a few lines, with 4 toy experts and $k=2$:

```python
import numpy as np

rng = np.random.default_rng(0)
d, E, k, T = 8, 4, 2, 6
X  = rng.standard_normal((T, d))
Wr = rng.standard_normal((d, E))                           # router: one score per expert
experts = [rng.standard_normal((d, d)) for _ in range(E)]  # toy experts, one matrix each

scores = X @ Wr
top = np.argsort(-scores, axis=1)[:, :k]                   # the k best experts per token
y = np.zeros_like(X)
for t in range(T):
    s = scores[t, top[t]]
    w = np.exp(s - s.max()); w /= w.sum()                  # softmax over the chosen k only
    for wi, e in zip(w, top[t]):
        y[t] += wi * (X[t] @ experts[e])

print(top.tolist())
print(np.bincount(top.ravel(), minlength=E).tolist())
```

The first line prints which two experts each of the 6 tokens chose, `[[2, 0], [1, 3], [3, 2], [1, 0], [1, 3], [3, 1]]`. The second counts how many tokens each expert received: `[2, 4, 2, 4]`. Twelve token-expert pairs, but not an even split. That uneven count will matter in the load section.

Notice that the router decides per token and per layer, and the choices are not known until the layer runs. An engine cannot load "the experts this request will need" ahead of time. The Hugging Face config for Mixtral names the two numbers `num_local_experts` (8) and `num_experts_per_tok` (2).

## Total versus active parameters

Two numbers describe an MoE model. **Total parameters** are everything stored. **Active parameters** are the ones one token actually uses. You can compute both from the shape. Mixtral 8x7B has hidden size 4,096, expert width 14,336, 32 layers, 32 query heads, 8 KV heads, head dimension 128, vocabulary 32,000, 8 experts and $k=2$. One expert is a gated feed-forward block with three matrices, so $3 \times 4096 \times 14336 = 176.2$ million parameters.

```python
L, h, nq, nkv, hd, ffn, V, E, k = 32, 4096, 32, 8, 128, 14336, 32000, 8, 2
expert = 3 * h * ffn                                     # gate, up, down
rest = L * (2*h*nq*hd + 2*h*nkv*hd + h*E) + 2 * V * h    # attention, routers, embeddings
print(round((L * E * expert + rest) / 1e9, 2), round((L * k * expert + rest) / 1e9, 2))
```

It prints `46.7 12.88`: **46.7 billion total, 12.9 billion active**. The Mixtral paper says 47B total and 13B active, which agrees after rounding, and the shape (4,096 hidden, 14,336 expert width, 32 layers, 32 query heads, 8 KV heads, 8 experts, top-2, vocabulary 32,000) is the one in the paper's Table 1 and the model's Hugging Face config. The experts are 45.1 billion of the total, and the dense part (attention, routers, embeddings) is only 1.6 billion. A token uses a quarter of the expert weights (2 of 8) and all of the dense part, so the active count is 27.6 percent of the total.

Active parameters set the **FLOPs per token**: about $2 \times 12.88 = 25.8$ GFLOP, against 93.4 GFLOP for a dense model of 46.7 billion. Total parameters set the **memory**: 93.4 GB in BF16, which does not fit on one 80 GB GPU. Remember this pair of facts. "13B active" tells you the speed of the math. It tells you nothing about the memory bill.

Newer models go further in the same direction. DeepSeek-V3 has 671 billion total parameters and 37 billion active, with 256 routed experts plus 1 shared expert and 8 routed experts per token (from its technical report). Only 5.5 percent of it is active per token. At 1 byte per parameter its weights are 671 GB, more than one 8-GPU machine of 80 GB cards (640 GB). It also uses multi-head latent attention (chapter C1), which keeps the KV cache small.

## Why decode still reads every touched expert

Chapter A3 says a decode step is limited by reading weights from memory. For a dense model that is all of them. For an MoE model it is the attention weights plus **every expert that at least one token in the batch chose**.

With a batch of 1, only $k$ experts per layer are touched. Mixtral reads $1.47 + 2 \times 32 \times 0.176 = 12.7$ billion parameters, 25.5 GB, and one step takes 7.6 ms at 3.35 TB/s, as fast as a dense 12.9B model. Fine. But add more sequences. If routing were uniform and independent, the expected number of distinct experts touched in a layer by $B$ tokens is

$$E\left[\text{distinct}\right] = E\left(1 - \left(1 - \tfrac{k}{E}\right)^{B}\right)$$

Each expert is missed by one token with probability $1 - k/E$, so by all $B$ tokens with probability $(1-k/E)^B$. For Mixtral:

| Batch $B$ | Distinct experts per layer | Share of experts read |
| --------- | -------------------------- | --------------------- |
| 1         | 2.0                        | 25%                   |
| 2         | 3.5                        | 44%                   |
| 4         | 5.5                        | 68%                   |
| 8         | 7.2                        | 90%                   |
| 16        | 7.9                        | 99%                   |
| 32        | 8.0                        | 100%                  |

By batch 16, essentially all experts are read at every layer. A short check confirms the formula against a simulation:

```python
import numpy as np

def distinct(E, k, B):
    return E * (1 - (1 - k / E) ** B)

rng = np.random.default_rng(0)
for B in (1, 4, 16):
    sim = np.mean([len({e for _ in range(B) for e in rng.choice(8, 2, replace=False)})
                   for _ in range(2000)])
    print(B, round(distinct(8, 2, B), 2), round(sim, 2))
```

It prints `1 2.0 2.0`, `4 5.47 5.44` and `16 7.92 7.92`. This is the central fact of MoE serving: **batching, which makes dense decode cheap per token, makes an MoE step read nearly the whole model after a few sequences.** With a larger expert count the effect comes later but still comes. DeepSeek-V3's 256 experts with 8 per token touch 57 experts at batch 8, 163 at batch 32 and 252 at batch 128 under the same uniform assumption. Real routers are not uniform, so fewer experts are touched in practice. Measure it on your traffic.

::figure experts-read-vs-batch | Under uniform routing Mixtral reads 25 percent of its experts at batch 1 and 99 percent at batch 16. A 256-expert top-8 model starts lower but gets there too: 22 percent at batch 8, 64 percent at 32 and 98 percent at 128.

## Worked example: Mixtral decode against dense models

Count bytes read per step in BF16. The dense part is attention, routers and the output matrix: 1.47 billion parameters. Add the touched experts, 0.176 billion parameters per expert per layer. At 3.35 TB/s, ignoring the KV cache and communication:

| Batch | Experts touched per layer | Bytes read | Step time | Total tokens per second | Per user |
| ----- | ------------------------- | ---------- | --------- | ----------------------- | -------- |
| 1     | 2.0                       | 25.5 GB    | 7.61 ms   | 131                     | 131      |
| 4     | 5.5                       | 64.6 GB    | 19.29 ms  | 207                     | 52       |
| 8     | 7.2                       | 84.1 GB    | 25.11 ms  | 319                     | 40       |
| 16    | 7.9                       | 92.2 GB    | 27.53 ms  | 581                     | 36       |
| 32    | 8.0                       | 93.1 GB    | 27.80 ms  | 1,151                   | 36       |
| 64    | 8.0                       | 93.1 GB    | 27.80 ms  | 2,302                   | 36       |

Now compare with dense models read the same way. A dense 12.9B model reads 25.8 GB and takes 7.69 ms at any batch (cache aside). A dense 46.7B model reads 93.4 GB and takes 27.88 ms. The MoE model sits on the first line at batch 1, climbs, and from batch 16 on it is **the same as a dense 46.7B model**: from 7.61 ms to 27.8 ms is 3.7 times slower. Per-user speed falls from 131 to 36 tokens per second just from adding sequences, while a dense 12.9B model would stay at 130.

That does not make MoE a bad deal. The fair comparison is against a dense model of similar quality. The Mixtral paper reports that it outperforms or matches Llama 2 70B across the benchmarks it evaluated, with about 5 times fewer active parameters. A dense 70B model reads 140 GB (about 42 ms) at every batch. Mixtral reads 25 to 93 GB (7.6 to 27.8 ms). So against a model of the same quality, MoE still reads 1.5 to 5.5 times fewer bytes. The advantage is real. It just shrinks as the batch grows, and it is smaller than the 5.4 times in the active-parameter ratio (70B against 12.9B).

## Where MoE pays: the compute-bound side

Chapter A3 gave the ridge point of an H100: about 295 FLOPs per byte. In BF16 each weight is 2 bytes and each token does 2 FLOPs on it, so a weight matrix used by $t$ tokens at once has about $t$ FLOPs per byte. A matrix needs about 295 tokens in the same step to become compute-bound. For a dense layer that is a batch of about 295.

In an MoE layer the tokens are spread across experts. With uniform routing each expert gets $B \cdot k / E$ tokens, so the batch must be $E/k$ times larger, 4 times for Mixtral and 32 times for a 256-expert top-8 model:

$$B_{\text{ridge}} \approx 295 \cdot \frac{E}{k} \quad\Rightarrow\quad 295 \times 4 = 1{,}181 \text{ for Mixtral}$$

At $B = 1{,}181$ the Mixtral step has 27.9 ms of reading and $2 \times 12.88 \times 10^9 \times 1181 / 989 \times 10^{12} = 30.8$ ms of math, so it is balanced, and the dense 46.7B model would need 111.5 ms of math for the same tokens. Here the 3.6 times fewer FLOPs finally becomes a 3.6 times faster step.

**Prefill is where this happens naturally.** A 4,096-token prompt sends about $4096 \times 2 / 8 = 1{,}024$ tokens to each expert, far above 295. Prefill is compute-bound, all experts are busy, and its cost follows active parameters: $2 \times 12.88 \times 10^9 \times 4096 = 105.5$ TFLOP against 382.6 TFLOP for a dense 46.7B model.

So the shape of the benefit is: large in prefill, large at very high batch, large at batch 1, and smallest in the middle, where decode reads every expert and the batch is too small to use the math. Many real services run in that middle, which is why MoE serving papers spend their effort on spreading the experts over several GPUs, so the read gets split.

## Memory versus FLOPs

An MoE model buys cheap FLOPs with expensive memory. For Mixtral:

| Layout                  | Weights per GPU | Cache room per GPU | Cache tokens in total |
| ----------------------- | --------------- | ------------------ | --------------------- |
| FP8 weights, 1 GPU      | 46.7 GB         | 25.3 GB            | 193,004               |
| BF16, tensor parallel 2 | 46.7 GB         | 25.3 GB            | 386,009               |
| FP8, tensor parallel 2  | 23.4 GB         | 48.6 GB            | 742,321               |

The cache costs $2 \times 32 \times 8 \times 128 \times 2 = 131{,}072$ bytes per token, 128 KiB, the same as Llama 3 8B (chapter B3). Experts do not change the cache, because only attention writes it. This is good news: a 46.7B-parameter MoE has the cache of an 8B model. It also means that in the middle regime of the last section, the cache is a smaller part of the bytes read than the experts are.

The memory view explains why MoE models are so often quantized (chapters B6 and C2). Halving the bytes halves both the capacity and the read, and the experts are 97 percent of the weights.

## Expert parallelism and all-to-all

Tensor parallelism (chapter D1) splits every expert matrix across GPUs and ends each MoE block with an all-reduce. **Expert parallelism** (EP) gives each GPU whole experts instead. With 8 GPUs and 8 experts, GPU $j$ holds expert $j$ of every layer: 5.64 billion parameters, 11.3 GB in BF16. The attention weights (1.6 billion parameters, 3.2 GB) are then replicated, for 14.5 GB per GPU, a little more than the 11.7 GB of an 8-way TP split.

A token's vector must travel to the GPUs that hold its chosen experts and return. That is two **all-to-all** exchanges per layer:

1. **Dispatch.** Each GPU sends each of its tokens to the GPU of each chosen expert.
2. **Compute** on the expert, then **combine**, which sends results back and mixes them with the router weights.

The traffic per GPU per layer, with $B$ tokens in the step spread over $N$ GPUs, hidden size $h$ and $b$ bytes per element: each GPU holds $B/N$ tokens, sends each to $k$ experts, and a fraction $(N-1)/N$ of those copies leaves the GPU. So both exchanges together send $2 \cdot (B/N) \cdot k \cdot h \cdot b \cdot (N-1)/N$ bytes. A tensor-parallel all-reduce of the same block sends $2(N-1)/N \cdot B \cdot h \cdot b$. Dividing gives a ratio of $N/k$. For Mixtral with $B = 256$, $N = 8$:

- TP all-reduce: 3.67 MB per GPU per layer.
- EP two all-to-alls: 0.92 MB per GPU per layer, four times less.

The gap widens with $N$, which is why EP is the choice for big MoE models on many GPUs. It has costs too. An all-to-all talks to $N-1$ peers with small messages, so latency counts more than for all-reduce. Every GPU must wait for the slowest one. And attention needs its own layout. The vLLM documentation couples EP with data parallelism: the experts form one group of size TP × DP, while attention is split by TP inside each data-parallel group (or just replicated when TP is 1). Without EP, vLLM's MoE layers fall back to tensor parallelism, like a dense model.

::figure expert-parallel-all-to-all | Each token travels to the GPU holding its expert (dispatch), is computed there with the tokens of the same colour, and the result travels home (combine). Every GPU sends to every other GPU twice per layer.

## Load imbalance and capacity

The router decides where tokens go, and nothing forces an even split. If one expert is popular, its GPU has more work, the others wait, and the layer takes as long as the busiest GPU. I simulated 8 experts with top-2 and three routers: uniform, mildly skewed (expert probabilities fall in even steps from 0.19 to 0.06) and heavily skewed (a Zipf-like toy, where expert $i$ gets a weight of $1/i$ and the top expert gets 0.37). Both picks follow these probabilities, and the second pick is drawn from the remaining experts in proportion to them. Both skews are my own toys, not measurements of any model. Numbers are averages over many random batches.

| Tokens | Uniform: busiest over mean | Mild skew | Heavy skew |
| ------ | -------------------------- | --------- | ---------- |
| 32     | 1.48                       | 1.70      | 2.53       |
| 256    | 1.17                       | 1.50      | 2.53       |
| 2,048  | 1.06                       | 1.47      | 2.52       |

Two effects show up. With few tokens, even a perfectly uniform router is uneven by chance, so small batches are lumpy. With many tokens, chance averages out but the router's own skew stays: about 1.5 and 2.5 times the mean. A busiest-to-mean ratio of 2.5 means that in a compute-bound step, GPU utilisation is at most $1/2.5 = 40$ percent.

In **memory-bound decode**, imbalance hurts much less. An expert with 1 token and one with 20 both cost one read of their weights, so the time follows the number of distinct experts, not the number of tokens. Imbalance bites in prefill, at very large batch, and in the all-to-all, where the busiest GPU sets the finish time.

Training papers (Switch Transformer, GShard) handle this with a **capacity factor** $C$: each expert accepts at most $C \cdot (B k / E)$ tokens per batch. Extra tokens are dropped and skip the layer through the residual path. Here is the fraction of token-expert pairs dropped, for 256 tokens in my simulation:

| Router     | $C = 1.0$ | $C = 1.25$ |
| ---------- | --------- | ---------- |
| Uniform    | 4.3%      | 0.05%      |
| Mild skew  | 14.3%     | 4.5%       |
| Heavy skew | 26.6%     | 19.4%      |

Dropping tokens changes the output, so serving engines usually avoid it. They run **dropless** (MegaBlocks, a training system, reformulates the layer as block-sparse matrix products so that no token is dropped and no padding is wasted) and accept uneven loads. During training, models are pushed toward balance with an auxiliary loss, in Switch Transformer $\alpha \cdot E \cdot \sum_i f_i P_i$, where $f_i$ is the fraction of tokens sent to expert $i$ and $P_i$ the mean router probability for it. DeepSeek-V3 instead adds a per-expert bias to the selection scores and adjusts it during training, so balance mainly does not rest on an auxiliary loss (it keeps one extra loss with a very small weight, to stop extreme imbalance inside a single sequence). Either way, the balance you get at serving time is a property of the trained model and your traffic, which you cannot retrain.

What serving can do: put hot experts on their own GPUs, **copy** the hottest experts onto more GPUs so their load is shared, and rebalance from observed counts. vLLM has an expert-parallel load balancer for this (EPLB) which you switch on with `--enable-eplb`.

## In real systems

In vLLM, `--enable-expert-parallel` turns on EP for the MoE layers, with `--data-parallel-size` and `--tensor-parallel-size` setting the group sizes, and `--all2all-backend` picks the exchange implementation. Efficient implementations run all the experts' matrix multiplies in one **grouped** kernel (each expert with its own token count), because launching one small multiply per expert wastes the GPU. In Hugging Face Transformers the model is `MixtralForCausalLM` and the MoE layer reads `num_local_experts` and `num_experts_per_tok` from the config. For local use, llama.cpp runs Mixtral-style models and has `--cpu-moe` (keep all MoE weights on the CPU) and `--n-cpu-moe N` (the MoE weights of the first N layers). Since the experts are most of the bytes, this leaves the dense part on the GPU. It is workable at batch 1 because only 2 of 8 experts are read per layer.

### A back-of-the-envelope recipe

1. **Memory.** Total parameters × bytes per parameter, split over the GPUs, plus the cache (attention only, as in chapter B3). Active parameters do not matter here.
2. **Decode step.** Bytes ≈ dense part + (distinct experts per layer × layers × expert size), with distinct = $E(1-(1-k/E)^B)$. Divide by bandwidth. Use your own measured expert counts if you have them.
3. **Ridge.** Math-bound only above $B \approx 295 \cdot E/k$ tokens in the step. Below that, the active-parameter saving does not show up in decode.
4. **Parallelism.** TP inside a machine for small MoE models. EP with data-parallel attention when the expert count and GPU count are large, since all-to-all volume per GPU falls by $N/k$ against all-reduce.
5. **Imbalance.** Multiply the compute-bound time by the busiest-to-mean ratio you measure.

### Measuring it yourself

Log per-layer expert token counts from the router's top-$k$ indices. In Hugging Face Transformers, `output_router_logits=True` returns the router scores for Mixtral, and other engines need a small hook in the model code. From the counts compute the busiest-to-mean ratio per step, the share of experts touched, and the entropy of the expert usage. Healthy (my rough guides, not standards): a ratio near 1.1 to 1.5 at large batch and no expert with more than a few times the mean. Unhealthy: a ratio of 2 or more that persists, or experts that receive almost nothing (wasted memory). Compare step time with batch size: if time per step climbs with batch until about 16 and then flattens, you are seeing the touched-experts effect in this chapter.

## Common mistakes

- **Sizing memory by active parameters.** Mixtral is "13B active" but needs 93.4 GB in BF16. Fix: memory follows total parameters, FLOPs follow active ones.
- **Expecting batching to help as much as for a dense model.** From batch 1 to 16, Mixtral's step goes from 7.6 to 27.5 ms. Fix: use the distinct-experts formula, and measure at your batch size.
- **Expecting a bigger KV cache or a smaller one.** Experts do not change the cache. Mixtral costs 128 KiB per token, like Llama 3 8B. Fix: size the cache from attention heads and layers only.
- **Treating the active-parameter ratio as the speed-up.** The 3.6 times appears only near the compute-bound ridge, about 1,181 tokens per step for Mixtral. Fix: check which side of the ridge your batch is on.
- **Using TP for everything.** At $N = 8$ and $k = 2$, tensor parallelism sends 4 times as much per GPU per layer as expert parallelism. Fix: consider EP with data-parallel attention for big expert counts.
- **Ignoring skew.** A router with a busiest-to-mean ratio of 2.5 holds a compute-bound step to 40 percent utilisation. Fix: measure expert loads on real traffic and replicate hot experts.
- **Dropping tokens at serving time to fix balance.** A capacity factor of 1.0 dropped 4.3 percent of pairs even for a uniform router at 256 tokens. Fix: run dropless kernels and balance by placement.
- **Assuming the uniform formula is exact.** Skewed routers touch fewer experts than $E(1-(1-k/E)^B)$ says. Fix: treat the formula as an upper estimate and log real counts.

## Check yourself

1. Mixtral has 32 layers, 8 experts, top-2, expert size 176.16 million parameters and 1.605 billion non-expert parameters. Compute total and active parameters.
2. In BF16, how many GB of weights does Mixtral need? On how many 80 GB GPUs at 90 percent usable memory does it fit, with room for a cache?
3. Expected number of distinct experts touched in one layer by a batch of 6 tokens in Mixtral, under uniform routing?
4. Mixtral reads 1.47 billion dense parameters plus the touched experts. At batch 6, about how many GB per step and how long at 3.35 TB/s?
5. For a model with 64 experts and top-4, at what batch does an expert get about 295 tokens per step?
6. With a short context, why does a dense model's decode step time barely change with batch, while Mixtral's changes a lot between batch 1 and 16?
7. Experts do not change KV cache size. What are the cache bytes per token for a Mixtral-shaped model with 32 layers, 8 KV heads and head dimension 128 in FP16?
8. With $B = 512$ tokens and $N = 8$ GPUs on a model with hidden size 4,096 in BF16 and $k = 2$, how many MB does each GPU send in the two all-to-alls per layer, and in one TP all-reduce?
9. A router has a busiest-to-mean ratio of 1.45. A compute-bound step takes 100 ms with perfect balance. How long does it take, and what is the utilisation?
10. Why is imbalance a smaller problem in memory-bound decode than in prefill?

<details class="answers">
<summary>Show answers</summary>

1. Total: $32 \times 8 \times 176.16 \text{M} = 45.10$ billion, plus 1.605 billion, is 46.7 billion. Active: $32 \times 2 \times 176.16 \text{M} = 11.27$ billion plus 1.605 billion is 12.88 billion.
2. $46.7 \times 2 = 93.4$ GB. One GPU has 72 GB usable, so it does not fit. Two GPUs hold 46.7 GB each and leave 25.3 GB each for cache.
3. $8 \times (1 - 0.75^6) = 8 \times 0.822 = 6.58$.
4. Experts read: $6.58 \times 32 \times 0.17616 = 37.1$ billion, plus 1.47 billion, is 38.6 billion, so 77.1 GB. Time is $77.1/3350 = 23.0$ ms.
5. Each expert gets $B \times 4/64 = B/16$ tokens, so $B = 295 \times 16 = 4{,}720$.
6. A dense step reads the same weights at any batch, so only the cache part grows. In Mixtral each added sequence may touch new experts, so the weights read grow from 25.5 GB to about 92 GB until nearly all experts are touched.
7. $2 \times 32 \times 8 \times 128 \times 2 = 131{,}072$ bytes, 128 KiB.
8. EP: $2 \times (512/8) \times 2 \times 4096 \times 2 \times 7/8 = 1.835$ MB. TP all-reduce: $2 \times 7/8 \times 512 \times 4096 \times 2 = 7.34$ MB. The ratio is $N/k = 4$.
9. $100 \times 1.45 = 145$ ms. Utilisation is $1/1.45 = 69$ percent.
10. In decode, an expert costs one weight read whether it has 1 token or 20, so time follows the number of distinct experts and not how the tokens are spread. In prefill each expert is compute-bound, so time follows its token count and the busiest expert sets the pace.

</details>

## Going deeper

- **Shazeer et al., Outrageously Large Neural Networks (2017).** The sparsely-gated mixture-of-experts layer and noisy top-k routing. Extends the router section.
- **Lepikhin et al., GShard (2020).** Top-2 routing, capacity and expert placement across devices. Extends the expert parallelism and capacity sections.
- **Fedus et al., Switch Transformers (2021).** Top-1 routing, the auxiliary balance loss and the capacity factor. Extends the load imbalance section.
- **Jiang et al., Mixtral of Experts (2024).** The shape (its Table 1), the 47B total and 13B active parameters and the benchmark claim used in the worked examples. Extends the total versus active section.
- **Dai et al., DeepSeekMoE (2024) and the DeepSeek-V3 Technical Report (2024).** Fine-grained and shared experts, 256 routed experts and balancing by a bias term. Extends the total versus active and load sections.
- **Gale et al., MegaBlocks (2022).** Dropless MoE training through block-sparse products, a way to run experts with different token counts without padding or dropping. Extends the capacity section and the real systems section.
- **Rajbhandari et al., DeepSpeed-MoE (2022).** Inference design for MoE across many GPUs, including expert parallel communication. Extends the expert parallelism section.
- **vLLM documentation, Expert Parallel Deployment.** The flags, the TP × DP expert group and the load balancer. Extends the real systems section.
- **Mixtral-8x7B-v0.1 config.json on Hugging Face and the llama.cpp server README.** The config field names and the `--cpu-moe` options used in the real systems section.
