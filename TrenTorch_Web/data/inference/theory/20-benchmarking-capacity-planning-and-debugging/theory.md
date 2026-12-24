# Benchmarking, Capacity Planning and Debugging a Slow Server

## Why a benchmark can lie

Chapter B5 defined the metrics and chapter C4 gave the bounds. This chapter is about the three jobs that come after: **measure** a server honestly, **plan** how many GPUs a load needs, and **debug** one that is slower than the plan. They depend on each other. A benchmark with the wrong prompts gives the wrong capacity, and a capacity plan with no measured baseline gives you nothing to compare a slow server against.

A benchmark is a model of your traffic, and it can be wrong in five ways: the lengths are not the real ones, the arrivals are too smooth, the client waits for replies and hides overload, the server was still warming up, or too few requests were sent to trust a high percentile. The next three sections fix these. After them come capacity and cost, and a debugging flow for the four complaints you will hear most: "TTFT is high", "TPOT is high", "throughput collapses" and "OOM at load".

## Building a realistic workload

### Lengths are distributions, not numbers

Prompt and output lengths in chat traffic are skewed: many short, a few very long. A log-normal shape is a common first fit. Take a prompt with median 600 tokens and log-scale spread $\sigma = 1.0$, and an output with median 200 and $\sigma = 0.8$. These are assumed shapes, so fit your own from logs. Sampling 2 million requests gives:

| Length | Median | Mean | P95   | P99   |
| ------ | ------ | ---- | ----- | ----- |
| Prompt | 600    | 990  | 3,113 | 6,166 |
| Output | 200    | 275  | 745   | 1,287 |

The mean is 1.65 times the median for prompts. A benchmark that sends 1,000 tokens in and 275 out matches the means and misses the tail: a 6,000-token prompt takes 6 times the prefill time and 6 times the KV memory. If you must use one number, use a mix. If you can, replay real traces. The vLLM benchmark tool has dataset choices including `sharegpt`, `burstgpt` and `random`. The BurstGPT dataset holds about 10 million traces from Azure OpenAI GPT services over 213 days, and the Splitwise paper reports two Azure traces of 20 minutes each: a coding service (median prompt about 1,500 tokens, median output about 13) and a conversation service (median prompt about 1,020, median output about 129). Two services in the same cloud have very different length mixes, which is the point: use your own. Check what any public dataset actually contains before trusting it.

Synthetic prompts also miss **shared prefixes** (a system prompt repeated in every request turns prefill into a cache hit, chapter B3), **multi-turn growth** (turn 5 carries turns 1 to 4) and **output length that depends on the prompt**. With random tokens and a forced output length (`--ignore-eos`) you measure the engine, not your product.

### The in-flight average is not the request average

Here is a trap for memory planning. Requests that generate more tokens stay in the system longer, so at any instant the running set is biased towards long outputs. The requests above the P95 output length are 5 percent of arrivals but 20 percent of the time spent in flight. The context of a running request grows from $P$ to $P + O$, so averaged over its lifetime it is $P + O/2$, and a random running request is picked with weight proportional to $O$:

$$\bar c_{\text{flight}} = E[P] + \frac{E[O^2]}{2\,E[O]}$$

For the log-normal output this is $E[P] + \tfrac12\, m_O\, e^{1.5\sigma^2}$. Numerically that is 1,251 tokens, against $990 + 275/2 = 1{,}128$ for the naive per-request average, 11 percent more. And the sum matters, not the mean. Across 212 running requests the total context has a P99 that is 1.19 times its mean (1.15 times at 341 running), so a cache sized exactly to the mean overflows about 1 percent of the time and triggers preemptions. Plan the cache with 15 to 20 percent of margin.

### Arrivals are bursty

Poisson arrivals are the textbook choice and real traffic is burstier. The queue effect is large. Take a queue at 80 percent utilisation with service times of mean 1 and exponential spread. Let the gaps between arrivals follow a gamma distribution with the same mean rate and shape $k$ (smaller $k$ is burstier, $k = 1$ is Poisson). Simulating a million requests, the waits in units of mean service time are:

| Arrivals           | Mean wait | P99 wait |
| ------------------ | --------- | -------- |
| Smooth, $k = 4$    | 2.3       | 13.8     |
| Poisson, $k = 1$   | 4.1       | 22.2     |
| Bursty, $k = 0.25$ | 10.9      | 52       |

Kingman's rule says the mean wait scales with $(c_a^2 + c_s^2)/2$, where $c_a^2 = 1/k$ is the squared variation of the arrival gaps and $c_s^2 = 1$ that of service. With $\rho/(1-\rho) = 4$ that gives 4 for Poisson and $4 \times 2.5 = 10$ for $k = 0.25$, close to the simulation (the rule is an approximation). The same server at the same load has 2.7 times the mean wait and 2.3 times the P99 wait under bursty traffic. The bursty P99 moves by a few units between runs of a million requests, so read it as about 50. `vllm bench serve` exposes this as `--burstiness`: 1 is Poisson, and below 1 requests come in clumps.

## Open loop, closed loop and the stall test

Chapter B5 explained the two modes. Here is why the choice decides what you see. A server freezes for 10 seconds at second 30 of a 60-second test, with a normal latency of 0.2 s:

| Client                 | Requests | P50   | P99   | Share over 1 s |
| ---------------------- | -------- | ----- | ----- | -------------- |
| Open loop, 10 per s    | 600      | 0.2 s | 9.7 s | 15.5%          |
| Closed loop, 8 clients | 2,000    | 0.2 s | 0.2 s | 0.4%           |

The open loop keeps sending during the freeze, so 100 requests arrive and wait, and they are in the sample. The closed loop has 8 clients that each get stuck on one reply and stop sending, so only 8 requests see the stall among 2,000 samples, and the P99 reads 0.2 s. The closed loop hid a 10-second outage. This is **coordinated omission**: the test slows its own sending exactly when the server is slow, so the slow period is under-sampled. The wrk2 project, built to fix this in HTTP benchmarks, measures latency from the time a request should have been sent.

Use open loop for tail latency and capacity. Use a concurrency cap (`--max-concurrency` in `vllm bench serve`) only when a real component upstream enforces one, and know that the actual rate can then fall below the requested one. To find the knee, sweep: either a list of fixed rates, or a ramp (`--ramp-up-strategy`, `linear` or `exponential`, with `--ramp-up-start-rps` and `--ramp-up-end-rps`). The `--goodput` option takes your limits as `ttft:`, `tpot:` and `e2el:` pairs in milliseconds and reports the goodput, the rate of requests that meet them (chapter D4 explains goodput and SLO scheduling). Plot P95 TTFT and P95 TPOT against offered rate. The knee is where either crosses your SLO or the achieved rate stops following the offered one.

## Warm-up, duration and percentiles

**Warm-up has three sources.** The server itself: CUDA graph capture, compilation and kernel autotuning make the first requests slow (`--num-warmups` sends some, and the vLLM docs note each warmup uses a unique cache salt, so it does not prime the prefix cache). The caches: a cold prefix cache changes prefill cost. And the **fill time** of the system. By Little's law the running count starts at 0 and rises towards $L = \lambda W$, where $W$ is the time a request spends in the system. If time in the system is spread exponentially with mean $W$, the fill fraction after $t$ seconds is $1 - e^{-t/W}$: 63, 86.5, 95 and 99 percent at $t = W$, $2W$, $3W$ and $5W$. At the 50 ms knee in the next section, $W = 275 \times 50\text{ ms} = 13.8$ s, so measurements before about 40 seconds describe a half-empty server. Drop the first $3W$ and the last $W$ (the drain), and measure in the window between.

**How many requests?** A P99 from $n$ samples is set by the $0.01n$ slowest. A bootstrap on log-normal latencies with $\sigma = 0.6$ (true P99 is 4.04 times the median) gives the 95 percent range of the estimate:

| Samples $n$ | Range of P99 estimate (median = 1) | Width as share of true P99 |
| ----------- | ---------------------------------- | -------------------------- |
| 100         | 2.62 to 5.34                       | 68%                        |
| 300         | 3.12 to 4.96                       | 45%                        |
| 1,000       | 3.52 to 4.62                       | 27%                        |
| 10,000      | 3.86 to 4.21                       | 9%                         |

A one-minute test at 5 requests per second has 300 requests, so its P99 is uncertain by almost half. To compare two configurations by P99, send thousands of requests per rate, repeat the run, and report the spread between runs. Save per-request records (`--save-result` and `--save-detailed` in `vllm bench serve`) so you can recompute any percentile later, and always record the request rate, length mix, GPU, engine version and flags next to the numbers.

## Capacity planning from GPU-seconds per request

Chapter C3 sized capacity with Little's law and memory. Here is a fuller model that also charges for prefill, which the bounds above often forget. Each request uses GPU time twice: once for its prefill and once for its share of decode steps. At a rate $\lambda$:

- Prefill takes $t_{pf} = 2NP / (\eta_c F\, G)$ per request ($N$ parameters, $P$ prompt tokens, compute efficiency $\eta_c$, peak $F$, $G$ GPUs) and uses a share $u = \lambda t_{pf}$ of GPU time.
- A decode step with $L$ running requests takes $t_{\text{step}}(L) = (W + L\,\bar c\,k)/(\eta_m\, \beta\, G) + t_{\text{comm}}$: weights $W$, cache of $L$ requests with mean context $\bar c$ and $k$ bytes per token, bandwidth $\beta$ and efficiency $\eta_m$.
- Decode gets only the time prefill leaves, so users see $t_{\text{step}}/(1-u)$ between tokens.
- Little's law closes the loop: $L = \lambda\, \bar O\, t_{\text{step}}(L)/(1-u)$ for mean output $\bar O$.

This time-shares the GPU between prefill and decode, so it is a planning bound and not a model of one engine: real engines mix prefill chunks into decode steps (chapter C3), and disaggregated serving (chapter D4) removes the sharing. Search for the largest $\lambda$ with $t_{\text{step}}/(1-u)$ under the TPOT target and $W + L\bar c k$ within memory. This runs as written (H100 numbers; $\eta_m = 0.6$ and $\eta_c = 0.5$ are assumptions to replace by your measurements; lengths from above):

```python
BW, PEAK, EM, EC = 3.35e12, 989e12, 0.6, 0.5     # H100; EM and EC are assumed efficiencies
P, O, CTX = 989, 275, 1251                        # mean prompt, mean output, mean in-flight context
SETUP = {"8B": (1, 8.03e9, 16.06e9, 131_072, 0.0),           # GPUs, parameters, weight bytes,
         "70B": (8, 70.55e9, 141.1e9, 327_680, 1.6e-3)}      # KV bytes per token, all-reduce time

def check(name, lam, slo):
    G, N, W, k, comm = SETUP[name]
    u = lam * 2 * N * P / (EC * PEAK * G)         # share of GPU time spent on prefill
    if u >= 1:
        return None
    step = lambda L: (W + L * CTX * k) / (EM * BW * G) + comm
    L = 1.0
    for _ in range(200):                          # Little's law: L = lam * O * wall time per step
        L = lam * O * step(L) / (1 - u)
    tpot = step(L) / (1 - u)
    fits = W + L * CTX * k <= G * 72e9
    return L, tpot, u, fits and tpot <= slo

for name in SETUP:
    for slo in (0.030, 0.050, 0.100):
        lo, hi = 0.0, 100.0
        for _ in range(50):                       # largest rate that still meets the SLO
            mid = (lo + hi) / 2
            r = check(name, mid, slo)
            lo, hi = (mid, hi) if r and r[3] else (lo, mid)
        L, tpot, u, _ = check(name, lo, slo)
        cost = SETUP[name][0] * 3 / 3600 / (lo * O) * 1e6      # 3 dollars per GPU-hour
        print(name, int(slo * 1e3), round(lo, 2), round(lo / SETUP[name][0], 2), round(L), round(tpot * 1e3, 1), round(100 * u), round(cost, 2))
```

The 70B model is Llama 3 70B in BF16 on 8 GPUs (72 GB usable each), with 1.6 ms per step for 160 all-reduces at an assumed 10 microseconds. The code prints the model, TPOT target (ms), largest rate, rate per GPU, running requests, TPOT, prefill share (percent) and dollars per million output tokens:

| Model       | TPOT target | Max rate (req/s) | Per GPU | Running | Prefill share | Dollars per million output tokens |
| ----------- | ----------- | ---------------- | ------- | ------- | ------------- | --------------------------------- |
| 8B, 1 GPU   | 30 ms       | 13.45            | 13.45   | 111     | 43%           | 0.23                              |
| 8B, 1 GPU   | 50 ms       | 15.40            | 15.40   | 212     | 49%           | 0.20                              |
| 8B, 1 GPU   | 100 ms      | 16.39            | 16.39   | 341     | 53%           | 0.18                              |
| 70B, 8 GPUs | 30 ms       | 15.47            | 1.93    | 128     | 55%           | 1.57                              |
| 70B, 8 GPUs | 50 ms       | 18.74            | 2.34    | 258     | 66%           | 1.29                              |
| 70B, 8 GPUs | 100 ms      | 21.20            | 2.65    | 583     | 75%           | 1.14                              |

Read it in four steps.

1. **Prefill is half the bill here.** With prompts of 990 tokens and replies of 275, one 8B request needs 32 ms of prefill and 33 ms of decode share. A plan that counts only decode would predict about twice the real capacity.
2. **The 100 ms row of the 8B model is memory-bound, not speed-bound.** It stops at 341 running requests, the point where $W + L\bar c k$ reaches 72 GB, so the TPOT is 75.7 ms and not 100. Allow for the 15 to 20 percent margin from the length-bias section and the usable count falls to about 297.
3. **Relaxing TPOT from 30 to 100 ms raises 8B capacity 22 percent** (13.45 to 16.39 req/s) and 70B capacity 37 percent. Cost per output token falls by 22 and 27 percent. Prefill limits the gain.
4. **One 70B replica is 8 GPUs and about 18.7 requests per second**, while one 8B GPU handles 15.4. Per GPU the 70B model serves 6.6 times fewer requests (2.34 against 15.40) for 8.8 times the parameters. The gap is smaller than the parameter ratio because the cache per token grows only 2.5 times (320 against 128 KiB), and at 258 running requests the cache is 43 percent of the bytes a 70B step reads.

**Sizing a fleet.** Say the peak is 200 requests per second and you plan to run at no more than 70 percent of the knee (the bursty-arrival table shows why): $200/0.7 = 286$ requests per second of capacity. For the 8B model at the 50 ms target, $286/15.4 = 18.6$, so 19 GPUs. For the 70B model, $286/18.74 = 15.2$, so 16 replicas, 128 GPUs. These are model numbers. The measured knee from an open-loop sweep on your workload replaces them, and the model's job is to tell you whether the measured knee is believable.

## Cost per million tokens at your SLO

Chapter C4 gave $\text{cost} = \text{price} / (3600 \times \text{tokens/s} \times \text{utilisation})$. Three refinements use the numbers above.

**Charge at the SLO, not at the fastest setting.** The cost column above is at the largest rate that meets the target. Throughput measured at a looser latency than your SLO says nothing about what it costs to meet it. The 8B model costs 0.20 dollars per million output tokens at the 50 ms target and 0.23 at 30 ms.

**Charge at the load you really run.** At 60 percent of the knee those costs are $0.20/0.6 = 0.33$ dollars for the 8B model and about 2.16 for the 70B. Idle capacity is paid for.

**Split by phase.** At the 50 ms knee, an 8B request takes $1/15.4 = 0.0649$ GPU-seconds: 0.0321 prefill and 0.0328 decode. At 3 dollars per GPU-hour, the prefill of 989 tokens costs 0.027 dollars per million input tokens, and the decode costs 0.100 dollars per million output tokens, a ratio of 3.7. The ratio depends on the workload, which is why hosted prices differ for input and output and why a prefix cache that skips prefill cuts the bill where prompts repeat.

## Reading engine metrics

Serving engines publish counters, gauges and histograms that a Prometheus server scrapes. For vLLM the names below come from its metrics documentation (names change across versions, so check yours). Histograms end in `_bucket`, `_sum` and `_count`. The vLLM documentation lists counters without a suffix, and the Prometheus client library adds `_total` to a counter when it exposes it, so the queries below use the `_total` form. Confirm against your own `/metrics` output.

| Metric                                                   | Kind      | What it tells you                      |
| -------------------------------------------------------- | --------- | -------------------------------------- |
| `vllm:num_requests_running`, `vllm:num_requests_waiting` | gauge     | The batch and the queue                |
| `vllm:kv_cache_usage_perc`                               | gauge     | Cache fill, 1 means full               |
| `vllm:request_queue_time_seconds`                        | histogram | Time waiting before the first schedule |
| `vllm:request_prefill_time_seconds`                      | histogram | Time in the prefill phase              |
| `vllm:request_decode_time_seconds`                       | histogram | Time in the decode phase               |
| `vllm:time_to_first_token_seconds`                       | histogram | TTFT as users see it                   |
| `vllm:inter_token_latency_seconds`                       | histogram | Gaps between tokens                    |
| `vllm:iteration_tokens_total`                            | histogram | Tokens per engine step                 |
| `vllm:num_preemptions`                                   | counter   | Requests evicted from the batch        |
| `vllm:prompt_tokens`, `vllm:generation_tokens`           | counter   | Token throughput after `rate()`        |
| `vllm:prefix_cache_hits`, `vllm:prefix_cache_queries`    | counter   | Prefix hit rate by tokens              |

Two further documented items. The flag `--enable-mfu-metrics` adds counters of estimated FLOPs and bytes read and written per GPU (`vllm:estimated_flops_per_gpu_total`, `vllm:estimated_read_bytes_per_gpu_total` and `vllm:estimated_write_bytes_per_gpu_total`), from which you can compute how close the engine runs to the roofline. And `--custom-histogram-buckets` takes a JSON object that replaces the bucket limits of chosen histogram families, such as `time_to_first_token`, so that your SLO falls on a bucket edge (chapter B5 showed what coarse buckets do to a percentile). The docs advise short lists, since every bucket adds a time series.

Typical queries, written for the standard Prometheus functions:

```
histogram_quantile(0.95, sum by (le) (rate(vllm:time_to_first_token_seconds_bucket[5m])))
rate(vllm:generation_tokens_total[1m])
rate(vllm:num_preemptions_total[5m])
1 - rate(vllm:prefix_cache_hits_total[5m]) / rate(vllm:prefix_cache_queries_total[5m])
```

Read metrics as a set. Healthy: waiting near 0, cache fill under 100 percent, preemptions near 0, and the P95 of queue time small next to prefill time. Each of these pairs points at a cause:

- Waiting rises and cache fill is near 100 percent: memory-bound.
- Waiting rises and fill is low: the scheduler's limits (`max_num_seqs`, the token budget) or the GPU's speed, not memory.
- Queue time is small and prefill time is large: slow or long prefills.
- Decode time per token is large and iteration tokens are small: the decode step itself is slow.

## Debugging a slow server

The method is the same for every complaint. **First write down what you expected, with numbers** (the bounds of chapters A3, C4 and this one), then measure the same quantity, then look where they differ by more than a factor of about 1.5. A debugging session without an expectation is just reading graphs.

### TTFT is high

TTFT is a sum, $\text{queue} + \text{prefill} + \text{first step}$, so read the queue and prefill histograms and compare each with its bound.

1. **Queue time dominates.** The waiting count tells you how many requests are ahead: by Little's law waiting $= \lambda \times$ queue time, so 15 requests per second and a 1.5 s queue is about 22 waiting. If cache fill is near 100 percent, you are memory-bound (shrink the cache per request, quantize it as in chapter D5, add GPUs as in chapter D1). If fill is low, raise the batch limits or find out whether you are simply above the knee, in which case no setting will fix the queue.
2. **Prefill time dominates.** Expected prefill for the 8B model is $2NP/(0.5F)$: 260 ms for an 8,000-token prompt. If measured is 3 times that, look for a missing prefix-cache hit (compare `prefix_cache_hits` to queries), no chunked prefill so a long prompt blocks others, or a slow attention kernel.
3. **Chunking arithmetic.** With a token budget $M = 2{,}048$ and 64 decoding requests, a prompt of 8,000 tokens needs $\lceil 8000/(2048-64) \rceil = 5$ iterations, each about 66.5 ms for the 8B model at 50 percent efficiency. TTFT for that request is then at least 260 ms **plus** every iteration that other prompts took from the budget. A tail of long prompts in the traffic makes P99 TTFT far higher than P50 even when the server is healthy.
4. **Cold start.** The first requests after a restart or scale-up are slow (graph capture, compilation, empty prefix cache). If TTFT spikes only after deploys, this is it.

### TPOT is high

Compute the expected step time $t_{\text{step}}(L)$ from the section on capacity, using the measured $L$ from `num_requests_running`, and divide by $(1 - u)$ if prefill shares the GPU. At 212 running requests the 8B model has a step of 25.3 ms, and 50 ms with a 49 percent prefill share. Compare:

- **Measured is close to the model.** The server works as designed. To go lower, reduce $L$ (cap the batch), shrink bytes (quantize weights or cache) or cut the prefill share (smaller token budget, prefix cache, separate prefill and decode GPUs as in chapter D4).
- **Measured is 1.5 times the model or more.** Look at the iteration-tokens histogram first. If many steps carry thousands of tokens, prefill chunks are inflating the gaps between tokens, and a smaller budget trades TTFT for TPOT. If the steps are small but slow, suspect launch gaps (CUDA graphs off, eager mode), an unfused or wrong attention backend, communication in tensor parallel (160 all-reduces at 10 microseconds is already 1.6 ms), or preemptions.
- **High P99 ITL and normal P50.** Stalls: a long prefill, a preemption and recompute, garbage collection or a CPU pause in the scheduler. Match the time of the slow gaps against the preemption counter and the iteration-tokens histogram.

### Throughput collapses

"Collapse" has several shapes, and one does not need a fault at all.

- **Overload.** An open-loop client sends 20 requests per second to a server whose knee is 15.4. The backlog grows by 4.6 requests per second, so after 60 seconds 276 are waiting and the next request waits $276/15.4 = 18$ s. Throughput is still 15.4 requests per second, but goodput is near zero because every reply misses a 1 s TTFT target, and clients that time out and retry make it worse. The fix is load shedding or admission control, and capacity.
- **Preemption thrash.** Cache fill pinned near 100 percent, `num_preemptions` rising steadily, and throughput falling as load rises. The engine admits more than fits, evicts, recomputes and admits again. Lower the concurrency cap or quantize the cache, and keep the 15 to 20 percent margin.
- **The CPU is the bottleneck.** GPU utilisation low or bursty while the queue grows. In a profile the GPU timeline has gaps between steps. Suspects: the scheduler, tokenization, detokenization and streaming many connections. Compare the step time seen by the engine with the GPU kernel time.
- **Throttling.** Clocks fall because of heat or power. Log the SM clock, power draw and temperature during the run, for example with `nvidia-smi --query-gpu=clocks.sm,power.draw,temperature.gpu --format=csv -l 1` (`nvidia-smi --help-query-gpu` lists the field names your driver accepts, and the NVIDIA documentation describes the clock event reasons that explain a low clock). A sag in the SM clock that matches a sag in throughput points to throttling.
- **The load generator.** If the client's CPU is saturated, the "server" collapse is the client's. Check the rate the client actually achieved.

### OOM at load

The engine sizes its KV cache once, at start-up, from the memory it measures as free (the vLLM docs say after CUDA graph capture and warm-up; older versions used a profiling run, so check your version). An out-of-memory error under load therefore means something used memory the start-up did not see. Count what can:

- **Logits and sampling.** One float32 logits row per request is $128{,}256 \times 4 = 513$ KB for Llama 3, so 256 requests is 131 MB. If prompt log-probabilities are requested, an 8,192-token prompt needs $8192 \times 128{,}256 \times 4 = 4.2$ GB at once.
- **Prefill activations.** The gate and up outputs of one feed-forward layer for 8,192 prompt tokens in BF16 are $8192 \times 14{,}336 \times 2 \times 2 = 470$ MB, and a larger token budget grows this in proportion.
- **Other consumers.** Another process on the GPU, communication buffers, and CUDA graph memory for many batch sizes.
- **CPU memory**, not GPU: thousands of open streaming connections, a long queue of large prompts, or a host swap area.

Reproduce it with the longest prompt, the largest batch and the highest token budget you allow, with the features you use (log-probabilities, many sequences per request). Then lower the memory fraction given to the cache or the limits that set the peak (batch, token budget, context). The vLLM optimisation page lists the same levers for preemptions: fewer concurrent sequences (`max_num_seqs`), a smaller token budget (`max_num_batched_tokens`), or more GPUs through tensor or pipeline parallelism. Read the exact error: a GPU OOM and a host kill look alike from a distance.

## Profiling: what to look for

Metrics tell you which layer is slow. A profile tells you what the GPU did. Two tools cover most cases.

**PyTorch profiler.** It records CPU operators and CUDA kernels with timing, and works for a model you run yourself:

```python
from torch.profiler import profile, ProfilerActivity, schedule

with profile(activities=[ProfilerActivity.CPU, ProfilerActivity.CUDA],
             schedule=schedule(wait=1, warmup=1, active=3)) as prof:
    for _ in range(5):
        run_one_decode_step()      # your model call
        prof.step()
print(prof.key_averages().table(sort_by="self_cuda_time_total", row_limit=15))
prof.export_chrome_trace("trace.json")
```

The table ranks kernels by GPU time, and the trace opens in a viewer such as Perfetto. vLLM wraps this: start the server with `--profiler-config '{"profiler": "torch", "torch_profiler_dir": "./vllm_profile"}'` (available from version 0.13.0 per the docs), then call `/start_profile` and `/stop_profile` or run `vllm bench serve --profile`. The docs advise sending only a few requests, since traces are large and flushing them is slow, and say to always call `/stop_profile`. The sort key `self_cuda_time_total` is the one the PyTorch profiler documentation uses in its examples.

**Nsight Systems.** `nsys profile` captures the GPU timeline together with CPU threads, CUDA API calls and NCCL. The vLLM docs recommend `VLLM_WORKER_MULTIPROC_METHOD=spawn` and the flags `--trace-fork-before-exec=true --cuda-graph-trace=node`. The docs describe Nsight Systems as the low-overhead option, so use it for timing, and the torch profiler as the richer one for debugging (stacks, shapes, memory), with extra overhead when those are switched on.

What to look at, in order:

1. **Gaps.** Zoom into one decode step. Is the GPU row solid, or are there holes between kernels? Holes mean the CPU is not feeding it fast enough (launch overhead, scheduler time, Python). A step of 5 ms with 500 kernels launched one by one, at an assumed 5 microseconds a gap, spends 2.5 ms idle. CUDA graphs show up as one launch for the whole step.
2. **The kernel breakdown.** In a healthy decode step the largest items are the weight matmuls (their time should match the weight bytes over bandwidth) and attention. If an elementwise or copy kernel is large, a fusion is missing. A GEMM that is far slower than bytes over bandwidth is a bad kernel choice for that shape.
3. **Communication.** With tensor parallelism, NCCL all-reduce kernels appear twice per layer. Their total against the step time is the communication share (chapter D1). Gaps where one GPU waits for another point to load imbalance.
4. **Memory copies.** Host-to-device and device-to-host copies in the middle of a step mean swapping, sampling on the CPU, or logits moved off the GPU.
5. **Prefill against decode.** A step with a few giant matmuls is prefill. A step of many small ones is decode. A mixed step shows both, which explains inflated token gaps.

Treat a profile as an explanation of a number you already measured. Profiling adds overhead, so do not take benchmark figures from a profiled run.

## A back-of-the-envelope recipe

1. Write down the SLO (P95 TTFT, P95 TPOT), the length mix, and the peak rate.
2. Compute $t_{pf}$ and $t_{\text{step}}(L)$ from shapes, and solve for the rate at the SLO, as in the code above. Include prefill.
3. Check memory with the in-flight context and a 15 to 20 percent margin.
4. Divide the peak rate by 0.6 to 0.7 of the model's knee to get the fleet.
5. Measure: an open-loop sweep with the real length mix, warm-up dropped, thousands of requests per rate, goodput against the SLO.
6. Where measured and model disagree by more than 1.5 times, debug the gap with the flow above before buying more GPUs.

## Common mistakes

- **Benchmarking with one prompt length.** A 1,000-token prompt matches the mean and misses a P99 of 6,166. Fix: sample lengths from a fitted distribution or replay a trace.
- **Sizing the cache for the average context.** The total across 212 running requests exceeds its mean about 1 time in 100 by 20 percent, and every overflow is a preemption. Fix: add 15 to 20 percent of margin.
- **A closed-loop test for tail latency.** An 8-client closed loop read a P99 of 0.2 s through a 10 s outage that the open loop saw as 9.7 s. Fix: use open-loop arrivals for tails.
- **Measuring during warm-up.** Fill reaches 95 percent only after $3W$, which is about 40 seconds at the 50 ms knee. Fix: drop the first $3W$ seconds and the drain.
- **Trusting a P99 from a few hundred requests.** At 300 samples the estimate spans plus or minus 22 percent. Fix: send thousands per rate and repeat runs.
- **Planning capacity from decode alone.** Prefill used 49 percent of the 8B GPU time in the example. Fix: charge GPU-seconds for both phases.
- **Quoting cost at the peak rate.** At 60 percent load the 8B cost rose from 0.20 to 0.33 dollars per million tokens. Fix: use planned utilisation.
- **Debugging without an expectation.** A graph with no bound beside it explains nothing. Fix: compute the bound first, then look for the factor between it and the measurement.

## Check yourself

1. A request has a prompt of 800 tokens and an output of 400, with a context that grows linearly. What is its lifetime-average context, and why does a set of running requests have a higher average than the set of arrived requests?
2. At 80 percent utilisation, arrivals with $c_a^2 = 4$ and exponential service ($c_s^2 = 1$). By Kingman's rule, how many times the Poisson mean wait is the wait?
3. The mean time in the system is 12 s. After how many seconds is the running count at 95 percent of steady state?
4. At 12 requests per second and a 2.5 s mean queue time, how many requests are waiting?
5. An 8B model has a token budget of 4,096 and 100 decoding requests. How many iterations does a 20,000-token prompt need?
6. Llama 3 8B logits are float32 over 128,256 tokens. How much memory is needed for the prompt log-probabilities of a 4,096-token prompt?
7. A server's knee is 18.74 requests per second. The peak is 120 and you plan to run at 65 percent of the knee. How many replicas?
8. Decode on the 8B model has an expected step of 25.3 ms and a prefill share of 0.30. What TPOT should you see, and what do you suspect if you measure 80 ms?

<details class="answers">
<summary>Show answers</summary>

1. $800 + 400/2 = 1{,}000$ tokens. Long-output requests stay in the system longer, so a snapshot of running requests contains them in proportion to their duration, not their arrival count, which raises the average context.
2. $(4 + 1)/2 = 2.5$ against $(1 + 1)/2 = 1$, so 2.5 times.
3. $3W = 36$ s.
4. $12 \times 2.5 = 30$ requests.
5. $\lceil 20000/(4096 - 100) \rceil = \lceil 5.005 \rceil = 6$.
6. $4096 \times 128{,}256 \times 4 = 2.10$ GB.
7. $120/(0.65 \times 18.74) = 9.85$, so 10 replicas.
8. $25.3/(1 - 0.30) = 36.1$ ms. At 80 ms the gap is 2.2 times, so look for launch gaps (eager mode), an unexpected attention backend, preemptions, or large prefill chunks in the iteration-tokens histogram.

</details>

## Going deeper

- **Schroeder, Wierman and Harchol-Balter, Open versus Closed (2006).** Shows how open and closed workload models change conclusions about scheduling. Extends the open loop section.
- **wrk2 (Gil Tene).** A load tool built to avoid coordinated omission, with the idea explained in its README. Extends the stall example.
- **vLLM documentation, benchmark CLI.** The flags for rate, burstiness, ramp-up, goodput and saved results. Extends the workload and duration sections.
- **Patel et al., Splitwise (2023), and Wang et al., BurstGPT (2024).** Real request traces with prompt lengths, output lengths and arrival patterns. Extends the workload section.
- **Zhong et al., DistServe (2024).** Goodput under TTFT and TPOT limits, and the interference between prefill and decode. Extends the capacity and TTFT sections.
- **vLLM documentation, Production Metrics.** The names and meanings of the metrics used in this chapter. Extends the metrics section.
- **vLLM documentation, Profiling, and the PyTorch profiler documentation.** How to capture torch and Nsight Systems profiles from a running server, and the profiler API. Extends the profiling section.
- **NVIDIA Nsight Systems user guide.** What the timeline rows show, and how to find gaps and NCCL time. Extends the profiling section.
- **vLLM documentation, Optimization and Tuning, and the nvidia-smi documentation.** How the KV cache is sized and which settings cut preemptions, and the clock event reasons behind a throttled GPU. Extends the debugging section.
