# Disaggregated Serving, Routing and SLO Scheduling

## Why prefill and decode get in each other's way

Chapter A3 showed that the two phases of a request have opposite needs. Prefill reads the whole prompt at once and is limited by arithmetic. Decode makes one token at a time and is limited by memory bandwidth. Chapters B5 and C3 then showed how one engine mixes them in the same batch and what it costs.

Take Llama 3 8B on an H100 with 32 users decoding at 1,000 tokens of context. A decode-only iteration takes about 6.05 ms (chapter B5). Now a new 8,000-token prompt arrives and joins the next iteration. That iteration needs at least $2P(8000+32)/989\text{ TFLOP/s} = 130$ ms, and about 260 ms at half of peak. Every one of the 32 users waits that long for their next token. The inter-token latency jumps by a factor of 20 or more for everyone, because one person started a request.

Chunked prefill (chapter C3) is the first fix. With a budget of 512 tokens an iteration is about 8.3 ms of arithmetic, so decoders see 8 to 9 ms instead of 130 ms, and the 8,000-token prompt finishes in 17 iterations, about 141 ms. That is a good trade here. It leaves three problems:

- **Prefill still rides on every step** while any prompt waits, and its cost is not constant: chapter D3 showed a 2,048-token chunk at 128k context costing 174 ms, not 34.
- **One configuration for two jobs.** Prefill wants big token batches and maybe tensor parallelism to cut latency. Decode wants as many sequences as memory allows.
- **One pool to scale.** Longer prompts need more prefill capacity and no more decode capacity, but a shared pool grows only as a whole.

**Disaggregation** goes the whole way: run prefill on one set of GPUs, decode on another, and send the KV cache from one to the other. DistServe states two benefits: no prefill-decoding interference, and each phase can scale and be parallelised on its own. Splitwise made the same split, noting that the token phase does not need the newest GPUs' compute. Mooncake, the platform behind Moonshot AI's Kimi service, uses separate prefill and decoding clusters too. This chapter builds on B5 (metrics and queues), C3 (scheduling) and the KV size from B3.

## Two pools and how to size them

A request now takes this path:

1. A router picks a prefill GPU. It runs the prompt and writes the first token's KV cache.
2. The KV cache moves to a decode GPU.
3. The decode GPU generates the rest, batching with other sequences.

::figure disaggregated-pools | The router sends prompts to the prefill pool, and each finished 2,000-token prompt sends 262 MB of KV cache to the decode pool. The router and autoscaler watch TTFT from the first pool and TPOT from the second.

Each pool has its own capacity, and the best ratio between them depends on the workload. Here is a worked example with Llama 3 8B on H100s. Requests have 2,000 prompt tokens and 300 output tokens.

**Prefill capacity.** At 50% of peak, a GPU does $0.5 \times 989 \times 10^{12} / (2 \times 8.03 \times 10^9) = 30{,}800$ tokens per second, which is **15.4 requests per second**.

**Decode capacity.** Let a decode GPU run 128 sequences at an average context of 2,150 tokens (2,000 prompt plus about half the output). The cache of those sequences is $128 \times 2150 \times 128$ KiB $= 33.6$ GiB (36.07 GB), which fits next to the weights. A step reads the weights plus that cache, $(16.06 + 36.07)/3350 = 15.56$ ms. It makes 128 tokens, so the GPU produces 8,225 tokens per second, which is **27.4 requests per second** at 300 tokens each. TPOT is 15.6 ms.

One decode GPU therefore matches 1.78 prefill GPUs. For 60 requests per second you need about 3.9 prefill and 2.2 decode GPUs, in practice 4 and 3 or a ratio such as 7 to 4 at larger scale. Longer prompts shift the ratio toward prefill, longer replies toward decode.

This also shows what disaggregation does **not** do. A shared GPU spends $1/15.4 + 1/27.4$ s per request, so it serves 9.86 requests per second. In a 7 to 4 split each GPU serves 9.80. The total work is the same, since no new FLOPs appear. The gain is that neither pool has to compromise: the decode pool can use big batches without prefill stalls, and the prefill pool can run flat out. The vLLM docs say it plainly: disaggregated prefill does not improve throughput. It buys control over TTFT and tail ITL.

The script below reproduces these numbers and the transfer times in the next section:

```python
kv_per_token = 2 * 32 * 8 * 128 * 2          # Llama 3 8B, BF16: 131,072 bytes
links = {"NVLink, 450 GB/s one way": 450e9,
         "InfiniBand 400 Gb/s": 400e9 / 8,
         "25 Gb/s Ethernet": 25e9 / 8}

prompt = 2000
size = prompt * kv_per_token
prefill_ms = 2 * 8.03e9 * prompt / (0.5 * 989e12) * 1e3   # half of H100 peak
print(f"KV {size / 1e6:.0f} MB, prefill {prefill_ms:.0f} ms")
for name, rate in links.items():
    print(f"{name}: {size / rate * 1e3:.1f} ms")

# pool sizing: prefill at 50% of peak, decode batch of 128 at 2,150 tokens of context
prefill_rps = 0.5 * 989e12 / (2 * 8.03e9) / prompt
step = (16.06e9 + 128 * 2150 * kv_per_token) / 3.35e12
decode_rps = 128 / step / 300                              # 300 output tokens per request
print(round(prefill_rps, 1), round(step * 1e3, 2), round(decode_rps, 1), round(decode_rps / prefill_rps, 2))
```

It prints `KV 262 MB, prefill 65 ms`, then `NVLink, 450 GB/s one way: 0.6 ms`, `InfiniBand 400 Gb/s: 5.2 ms`, `25 Gb/s Ethernet: 83.9 ms`, and finally `15.4 15.56 27.4 1.78`.

## Moving the KV cache

The new cost is the transfer. Its size is exactly the cache of the prompt, $\text{tokens} \times$ bytes per token (chapter B3). The link speeds used here are: NVLink on an H100 SXM, listed by NVIDIA at 900 GB/s per GPU, which I read as both directions added together (the same page lists PCIe Gen5 as 128 GB/s, which is 64 each way), so about 450 GB/s each way; one InfiniBand port at 400 Gb/s (50 GB/s) on the Quantum-2 generation; and 25 Gb/s (3.1 GB/s), the cross-node speed of the DistServe testbed. These are ideal numbers. Real transfers reach a fraction.

| Request            | KV size | Prefill at half of peak | NVLink | InfiniBand 400 Gb/s | 25 Gb/s |
| ------------------ | ------- | ----------------------- | ------ | ------------------- | ------- |
| 8B, 2,000 tokens   | 262 MB  | 65 ms                   | 0.6 ms | 5.2 ms              | 84 ms   |
| 70B, 2,000 tokens  | 655 MB  | 71 ms on 8 GPUs         | 1.5 ms | 13.1 ms             | 210 ms  |
| 8B, 8,000 tokens   | 1.05 GB | 260 ms                  | 2.3 ms | 21 ms               | 336 ms  |
| 8B, 131,072 tokens | 17.2 GB | 13.4 s                  | 38 ms  | 344 ms              | 5.5 s   |

Prefill times use $2PT$ and, at 131,072 tokens, also the attention term from chapter D3. The 70B prefill assumes eight GPUs at half of peak with no communication cost, and its transfer columns assume one link carries everything (see below for sharding). Read the table in three ways.

**Compared with prefill.** On 400 Gb/s InfiniBand the 2,000-token transfer is 5.2 ms against 65 ms of prefill, 8%. At 128k tokens it is 344 ms against 13.4 s, 3%. Transfer grows linearly and prefill grows faster than linearly, so long prompts hide the transfer better. On 25 Gb/s Ethernet the same transfer takes 84 ms, longer than the prefill itself, and disaggregation across such a link makes TTFT worse.

**Hiding it.** The first decode step cannot start until the cache arrives, so the transfer lands between the first and second token. Splitwise sends the cache layer by layer while prefill is still running. The 8B example has 32 layers. Each layer's cache is 8.2 MB, which takes 0.16 ms at 50 GB/s, while a layer's prefill takes about 1 ms at half of peak (0.5 ms at peak). So all layers but the last are hidden, and only about 0.16 ms is exposed in this ideal arithmetic. The paper measures a constant non-overlapped transfer of about 5 ms on its H100 setup. In its two-machine test on a coding trace, without batching, layer-wise transfer added 16.5% to the latency of the second token against 64% for a serialized transfer, and the paper reports it uses serialized transfer for small prompts (below 512 tokens on its H100 setup) because layer-wise transfer then has no benefit.

**As sustained bandwidth.** Each prefill GPU at 15.4 requests per second sends $15.4 \times 262$ MB $= 4.0$ GB/s, or 32 Gb/s. One 400 Gb/s port carries that. DistServe gives a worse case: it states that the cache of a 512-token request on OPT-66B is about 1.13 GB, so 10 requests per second need 11.3 GB/s, or about 90 Gb/s. (Its GB is a binary gigabyte. From the shape, 64 layers and hidden size 9,216, the cache is $2 \times 64 \times 9216 \times 2 = 2.36$ MB per token, so 512 tokens are 1.21 GB in decimal units.) OPT-66B uses multi-head attention. Llama 3 70B's cache is 320 KiB per token against 2.36 MB, so grouped-query attention (chapter B2) makes today's transfers about 7 times cheaper per token.

For a tensor-parallel model the cache is split across GPUs. Llama 3 70B with 8-way tensor parallelism has one KV head per GPU, so each GPU sends only its own 1/8 (82 MB for 2,000 tokens, 1.6 ms at 50 GB/s) and all eight transfers can run in parallel.

Two design points. **Placement:** DistServe puts matching prefill and decoding stages on the same node so the transfer uses NVLink. It reports transmission under 0.1% of total latency even for OPT-175B, and over 95% of requests seeing under 30 ms of transfer, despite its 25 Gb/s cross-node link. **Memory:** DistServe's decoding instances pull the cache when they have room, using the prefill GPU's memory as a waiting buffer, so a burst of prefills cannot overflow the decode pool.

## Goodput: one number for two limits

Chapter B5 defined goodput as the work that meets the targets. DistServe uses a per-GPU version: the highest request rate each provisioned GPU can serve while at least a given share of requests (90% in its main results) meet both a TTFT limit and a TPOT limit. Its OPT-13B chatbot setting has TTFT 0.25 s and TPOT 0.1 s.

The paper's motivating example is a 13B model on A100s with a short-summary workload and both limits set. A colocated GPU could serve about 1.6 requests per second within the limits. Measured separately, a prefill GPU reached 5.6 requests per second and a decode GPU 10. With 2 prefill GPUs and 1 decode GPU the system serves $\min(2 \times 5.6, 10) = 10$ requests per second on 3 GPUs, which is 3.3 per GPU, **2.1 times** the colocated 1.6. Across its experiments the paper reports up to 7.4 times more requests or 12.6 times tighter SLOs than the systems it compared with. These are the authors' results on their testbed and models, so treat them as evidence for the idea and not as a promise for yours.

A bare tokens-per-second benchmark would not show this gap. Goodput does.

## Queues and admission control

Both pools are queues, so chapter B5's lessons apply, and tail latency is mostly queueing time. Take the prefill pool with a mean prompt service time of 65 ms, so one GPU finishes 15.4 requests per second, and ask how much load it can take while keeping P99 TTFT under 0.5 s. I simulated three cases:

| Service times                              | Max arrival rate for P99 under 0.5 s | Utilisation |
| ------------------------------------------ | ------------------------------------ | ----------- |
| Exponential (M/M/1 formula)                | 6.2 per s                            | 40%         |
| All equal (simulated)                      | 10.7 per s                           | 70%         |
| Log-normal, spread like real prompts (sim) | 5.0 per s                            | 33%         |

The log-normal case has a spread of 0.83, so the standard deviation of the service time equals its mean. The spread of prompt lengths decides the answer, and a bare average does not. With that much spread a server must run at a third of its capacity to hold a tight P99. Pooling helps: the same log-normal service with 4 GPUs behind **one shared queue** reaches 82% utilisation (50.7 requests per second in total) and with 8 GPUs 91%. The one-queue-per-GPU layout does not get this, which matters for routing below.

Now push past capacity. Offer 20 requests per second to a prefill GPU that completes 15.4. With a first-come queue and no limit the wait grows without bound. In ten simulated minutes, only 0.04 requests per second met the 0.5 s limit. The server is busy all the time and almost nothing it does is useful, because every answer arrives late. This is the case for **admission control**: turn a request away early when its predicted wait already exceeds a limit. The snippet below turns requests away when the queue ahead would make them wait more than 0.4 s:

```python
import numpy as np

rng = np.random.default_rng(7)
service_mean, slo, rate = 0.065, 0.5, 20.0     # seconds, TTFT limit, requests per second
n = int(rate * 600)                            # ten minutes of arrivals
arrivals = np.cumsum(rng.exponential(1 / rate, n))
service = rng.lognormal(np.log(service_mean) - 0.83**2 / 2, 0.83, n)

def run(max_wait):
    free_at, good, rejected = 0.0, 0, 0
    for a, s in zip(arrivals, service):
        wait = max(free_at - a, 0.0)
        if max_wait is not None and wait > max_wait:
            rejected += 1                      # turned away at once
            continue
        free_at = a + wait + s
        good += (wait + s) <= slo              # TTFT met
    return good / 600, rejected / n

for label, limit in (("no limit", None), ("limit 0.4 s", 0.4)):
    good, rejected = run(limit)
    print(f"{label}: {good:.2f} good requests per s, {rejected:.0%} rejected")
```

It prints `no limit: 0.04 good requests per s, 0% rejected` and `limit 0.4 s: 14.39 good requests per s, 25% rejected`. Turning away a quarter of the traffic raises useful output from almost nothing to 14.4 per second, close to the 15.4 the GPU can do. In this toy the wait is known exactly. A real system must predict it from queue length and prompt sizes, and Mooncake describes a prediction-based early rejection policy for overload for this reason.

Three rules follow. Cap the queue by Little's law (chapter B5): a TTFT budget of 0.5 s at 15.4 per second allows about 8 waiting requests. Return a clear "busy" answer so clients can retry elsewhere. And separate traffic classes: give interactive requests priority or their own queue and let batch work fill the gaps. Ordering by nearest deadline serves tight limits first, at the cost of making loose-limit requests wait, which is fine while their limit holds.

## Cache-aware routing

With many replicas, the router decides which one sees a request, and that decides whether the prefix cache helps (chapter B3). Random or round-robin routing spreads each prefix over every replica, so each replica's cache holds a thin copy of everything.

Simulate it. 8 replicas, 200 different 8,000-token documents (1 GiB of cache each on the 8B shape), each replica's cache holding 50 documents (409,600 tokens) with least-recently-used eviction, 400,000 requests, each asking about one document.

| Document popularity | Routing                             | Cache hit rate | Busiest replica vs average load |
| ------------------- | ----------------------------------- | -------------- | ------------------------------- |
| Uniform             | random or round robin               | 25%            | 1.00                            |
| Uniform             | document always to the same replica | 100%           | 1.00                            |
| Zipf, exponent 1.0  | random or round robin               | 67%            | 1.00                            |
| Zipf, exponent 1.0  | same replica always                 | 100%           | 1.97                            |
| Zipf, exponent 1.0  | same replica unless overloaded      | 99.7%          | 1.25                            |

Random routing gives the hit rate $50/200 = 25\%$ in the uniform case: any replica can cache only a quarter of what it sees. Sending each document to one replica makes 25 documents per replica, which all fit, so the hit rate is 100%. A miss costs an 8,000-token prefill, about 147 ms at peak (130 ms for the weights plus 17 ms of attention, chapter D3), and a hit costs close to nothing.

The catch is load. When popularity is skewed (Zipf, where a few documents get most requests), the replica that owns the hottest document gets 1.97 times the average load. The fix is the rule in the last row, which my simulation used: send the request to the owner unless the owner's load so far is more than 1.25 times the mean, and then use the least loaded replica. The hit rate barely moves and the imbalance falls to 1.25. Every redirection pays a full prefill and fills a second cache, so too eager a switch backfires. The SGLang router docs warn that setting the load factor too low is self-reinforcing, since each move adds a prefill, which raises load, which causes more moves.

Affinity also gives up the pooling gain from the previous section, since each prefix has its own queue. The numbers above show a router can keep most of both.

## Autoscaling signals

Scaling means adding or removing replicas as load changes. Choose signals that move **before** users feel it:

| Pool    | Leading signal                                  | Lagging signal  | What it tells you                  |
| ------- | ----------------------------------------------- | --------------- | ---------------------------------- |
| Prefill | Requests waiting, arrival rate in prompt tokens | P95 TTFT        | Not enough prefill capacity        |
| Decode  | Cache usage, running sequences                  | P95 TPOT or ITL | Memory or batch is the limit       |
| Router  | Rejections per second, retry rate               | Error rate      | Admission control is shedding load |

The reason is time. Take a prefill pool that finishes 16 requests per second when arrivals jump to 20, an excess of 4 per second. A new replica takes 60 s to start. In those seconds the backlog grows to 240, and the last request in line waits $240/16 = 15$ s. A latency alarm fires after users already waited. A queue-length alarm fires in the first second. Startup also costs real time: reading 16.06 GB of weights at 1 GB/s takes 16 s and at 5 GB/s 3.2 s, before the engine's own start-up. Measure your own number.

Decode sizing uses Little's law. With 30 requests per second, 250 output tokens each and 20 ms per token, a request lives 5 s and $L = 30 \times 5 = 150$ sequences are in flight. At 128 per GPU that is 2 decode GPUs, and the cache has to hold them. Scale decode on memory use before the pool starts to preempt (chapter C3), since a preempted sequence is recomputed and its latency jumps.

Scale down with care. A decode GPU holds live sequences, so drain it first. A prefill GPU holds prefix cache that took work to build, so removing it lowers the hit rate and raises prefill load.

## In real systems

**vLLM** has disaggregated prefilling, marked experimental in its docs. A prefill instance and a decode instance are separate vLLM servers joined by a KV connector, set with `--kv-transfer-config` as JSON: `kv_connector` names the connector, and `kv_role` is `kv_producer` (prefill), `kv_consumer` (decode) or `kv_both`. The docs list connectors including `NixlConnector`, `MooncakeConnector` and `LMCacheConnectorV1`, and an option `kv_load_failure_policy` that can be `fail` or `recompute`. The docs state that it does not improve throughput and that it helps control tail ITL and tune TTFT and ITL separately.

**SGLang** starts a server with `--disaggregation-mode prefill` or `decode`, and picks the transfer engine with `--disaggregation-transfer-backend` (Mooncake is the default, NIXL is another choice). Its router has a `cache_aware` policy that keeps a radix tree of each worker's cached prefixes, sends a request to the worker with the longest match when the match is at least `--cache-affinity-min-matched-tokens`, and falls back to power-of-two choice (sample two workers, take the lighter) otherwise. An `--affinity-mode balanced` option moves a request off the prefix owner when that worker is much busier, controlled by `--affinity-load-factor` and `--affinity-load-gap`. These docs are from the repository's main branch and may differ from your release.

**Mooncake** describes separate prefill and decode clusters, the idle CPU memory and SSDs of the GPU machines used as a larger KV cache, a scheduler that maximises throughput under latency limits, and early rejection under overload. The authors report about 75% more requests handled for Kimi in real workloads, and up to 525% more in some simulated scenarios.

## Where disaggregation stops paying

- **Slow links.** At 25 Gb/s a 2,000-token transfer on the 8B shape takes longer than the prefill. Need: fast links between the pools, or the same node.
- **Short prompts and light load.** With a few hundred tokens of prompt, chunked prefill already keeps ITL low, and two small pools use their GPUs worse than one shared pool because each must keep spare capacity.
- **Wrong ratio.** A pool too small for the traffic mix becomes the bottleneck while the other idles. Re-check the ratio when prompt length or reply length changes. Splitwise adds a third, mixed pool of machines that can do either phase to absorb such shifts.
- **Prefix cache location.** The cache that makes prefill cheap lives on the prefill side, while the cache that decode needs lives on the decode side. Routing must care about both, and a transfer ideally skips blocks the decode side already holds.
- **Failures.** A lost decode GPU loses live sequences. Splitwise restarts such requests from scratch. Both pools also hold the weights, a real cost for large models.

## Measuring it yourself and a recipe

**Measure per stage.** DistServe splits a request's life into five stages: prefill queue, prefill run, transmission, decode queue and decode run. Record all five for every request, plus per-pool utilisation and cache usage. Healthy: queue times near zero below capacity and transfer time a small and steady share of TTFT. Unhealthy: transfer time that tracks load (a congested link), or one pool saturated while the other idles (wrong ratio).

**Sweep the rate.** Run an open-loop test (chapter B5) at several rates and plot the share of requests meeting both limits. Goodput is the highest rate where that share stays above your target, such as 90%. Compare colocated, chunked and disaggregated setups per GPU, with the same prompts and reply lengths.

**Recipe on paper:**

1. Compute prefill capacity per GPU, $\text{efficiency} \times \text{peak}/(2P \times \text{prompt tokens})$ requests per second, and decode capacity per GPU, $B/(\text{step time} \times \text{output tokens})$.
2. Choose the pool ratio so both pools reach the target request rate. Add margin for the log-normal spread: plan prefill at 35 to 70% utilisation if you hold a tight P99, and check by simulation.
3. Compute KV bytes per request and the sustained transfer rate. Require it to be well below link speed and the transfer time to be under 10% of prefill time.
4. Route with prefix affinity and a load cap. Cap each queue by Little's law and shed the rest.
5. Scale on queue length and cache usage, and test the start-up time.
6. Before building any of this, try chunked prefill, and only move to two pools if its trade-off between TTFT and ITL cannot meet your limits at your load.

## Common mistakes

- **Expecting disaggregation to raise throughput.** In the worked example both layouts serve about 9.8 requests per second per GPU. Fix: judge it by goodput under TTFT and TPOT limits.
- **Ignoring the link.** Transfer time for 2,000 tokens is 5 ms on 400 Gb/s and 84 ms on 25 Gb/s. Fix: compute bytes divided by real bandwidth before choosing placement.
- **Sizing both pools equally.** The example needs 1.78 prefill GPUs per decode GPU. Fix: size each from its own capacity and re-check when the workload changes.
- **Planning at the average.** A single GPU holding P99 under 0.5 s with log-normal prompts runs at 33% utilisation, not 90%. Fix: plan from the tail with simulation or measurement.
- **Letting the queue grow.** At 20 requests per second into a 15.4 capacity, almost nothing met the SLO. Fix: cap the queue and reject early.
- **Scaling on P99 latency.** It rises after users already waited. Fix: scale on queue length, cache usage and arrival rate.
- **Routing by cache only.** Sending every request to its prefix owner gave the busiest replica 1.97 times the mean load. Fix: add a load cap.
- **A weak baseline.** A colocated engine without chunked prefill makes any split look good. Fix: tune the baseline first.

## Check yourself

1. A 4,000-token request on Llama 3 8B (128 KiB per token) is sent over a 400 Gb/s link. How large is the cache and how long does the ideal transfer take?
2. A 3,000-token request on Llama 3 70B (320 KiB per token) uses 8-way tensor parallelism, one KV head per GPU. How much does each GPU send, and how long does it take at 50 GB/s?
3. Three prefill GPUs each serve 5.6 requests per second and two decode GPUs each serve 10. What is the system rate, and the rate per GPU?
4. 30 requests per second, 250 output tokens each, 20 ms per token. How many sequences are in flight, and how many decode GPUs at 128 sequences each?
5. A prefill GPU finishes 15.4 requests per second. Using the M/M/1 formula, what arrival rate keeps P99 time in system under 0.5 s?
6. Arrivals are 20 per second and capacity 16 per second for 90 seconds. How large is the backlog, and how long does the last request wait?
7. Why does disaggregation not raise tokens per second by itself?
8. 200 documents, 8 replicas, each replica caches 50 documents, uniform popularity. What is the cache hit rate with random routing, and with each document always sent to one replica?
9. Why scale the prefill pool on queue length and not on P95 TTFT?

<details class="answers">
<summary>Show answers</summary>

1. $4000 \times 131072 = 524$ MB. At 50 GB/s that is 10.5 ms.
2. $3000 \times 327{,}680 = 983$ MB in total. Each GPU sends 1/8, which is 123 MB, taking $123/50{,}000 = 2.5$ ms. The eight transfers run in parallel.
3. Prefill capacity is $3 \times 5.6 = 16.8$, decode capacity $2 \times 10 = 20$. The system serves the smaller, 16.8 per second, on 5 GPUs, which is 3.36 per GPU.
4. A request lives $250 \times 0.02 = 5$ s, so $L = 30 \times 5 = 150$ sequences. At 128 per GPU that is $\lceil 150/128 \rceil = 2$ GPUs.
5. $\lambda \le \mu - \ln(100)/0.5 = 15.4 - 9.21 = 6.2$ requests per second.
6. The excess is 4 per second for 90 s, so the backlog is 360 requests. The last waits $360/16 = 22.5$ s.
7. The total FLOPs and bytes are the same. In the worked example both layouts reach about 9.8 requests per second per GPU. The gains are in latency control, specialised settings and independent scaling.
8. Random: $50/200 = 25\%$. With one owner per document each replica holds 25 documents, all fit, so the hit rate is 100%.
9. P95 TTFT rises only after requests have waited. The queue grows at once, so it gives a warning with time to start a replica.

</details>

## Going deeper

- **Zhong et al., DistServe (2024).** Per-GPU goodput, the interference measurements, placement and the transfer analysis. Extends the goodput and KV transfer sections.
- **Patel et al., Splitwise: Efficient Generative LLM Inference Using Phase Splitting (2023).** Prompt, token and mixed pools and layer-wise KV transfer. Extends the two pools and KV transfer sections.
- **Qin et al., Mooncake (2024).** A KV-centred design with early rejection under overload. Extends the admission control and real systems sections.
- **Agrawal et al., Sarathi-Serve (2024).** Chunked prefill as the in-engine alternative. Extends the first section and the recipe's step 6.
- **vLLM documentation, Disaggregated Prefilling.** Connectors, roles and an honest statement of what it does and does not improve. Extends the real systems section.
- **SGLang documentation, PD disaggregation and the router guide.** Transfer backends, the `cache_aware` policy and its balancing flags. Extend the real systems and cache-aware routing sections.
- **vLLM documentation, Metrics design.** The queue and cache gauges that autoscaling reads. Extends the autoscaling signals section.
- **NVIDIA, H100 product page and Quantum-2 InfiniBand page.** The link speeds used in the transfer arithmetic. Extend the moving the KV cache section.
- **Zhang et al., OPT (2022).** The OPT-66B shape behind DistServe's transfer example. Extends the moving the KV cache section.
