# Batching and Serving Metrics

## Tail latency: P50, P95 and P99

A percentile $p$ is the value below which $p$ percent of observations fall. With sorted data $x_0 \dots x_{n-1}$ and linear interpolation:

$$r = \frac{p}{100}(n-1), \qquad v_p = x_{\lfloor r \rfloor} + (r - \lfloor r \rfloor)\,(x_{\lceil r \rceil} - x_{\lfloor r \rfloor})$$

Take 99 requests at 40 ms and one at 4,000 ms. The mean is 79.6 ms, a latency that no request had. P50 is 40 ms. P99 has $r = 98.01$ and is also **79.6 ms**: one slow request in a hundred is just outside what P99 can see.

::figure percentile-bars | With one slow request in 100 (left), the mean and P99 both read 79.6 ms, a latency no request had, and P50 reads 40 ms. With two slow requests (right), P99 jumps to 4,000 ms. The vertical axis is logarithmic.

Other tools use other rules, and on small samples they disagree. For the same 100 values, NumPy's default (linear) gives 79.6 ms, `method="higher"` gives 4,000 ms, and the textbook nearest-rank rule (the 99th of 100 sorted values) gives 40 ms. Check which rule a dashboard uses. With thousands of samples the rules agree closely.

Three rules for reading dashboards:

- Percentiles from different servers cannot be averaged. Merge the raw samples or histograms, then compute.
- With few samples a high percentile is mostly the maximum. P99 over 50 requests says very little.
- A page that makes 20 model calls hits at least one P95-slow call with probability $1 - 0.95^{20} = 64\%$. Tail latency of parts becomes typical latency of the whole.

_Practice:_ [Calculate P50, P95, and P99 Inference Latency](problem:inf-batch-latency-percentiles)

## Percentiles across servers and from histograms

Why can percentiles not be averaged? Take two servers. Server A handled 1,000 requests: 990 took 50 ms and 10 took 100 ms. Server B handled 100 requests: 90 took 60 ms and 10 took 2,000 ms. Their P99 values are 50.5 ms and 2,000 ms. The average of the two is 1,025 ms. The P99 of all 1,100 requests together is **100 ms**. The average is ten times too high, because it gives the small server as much weight as the large one.

```python
import numpy as np

x = np.array([40.0] * 99 + [4000.0])
print(round(x.mean(), 1), round(np.percentile(x, 99), 1))
print(np.percentile(x, 99, method="higher"), np.percentile(x, 99, method="inverted_cdf"))

a = np.array([50.0] * 990 + [100.0] * 10)
b = np.array([60.0] * 90 + [2000.0] * 10)
p = [round(float(np.percentile(s, 99)), 1) for s in (a, b)]
print(p, round(sum(p) / 2, 1), round(float(np.percentile(np.concatenate([a, b]), 99)), 1))
```

The output is `79.6 79.6`, then `4000.0 40.0`, then `[50.5, 2000.0] 1025.2 100.0`. (`inverted_cdf` is NumPy's name for the nearest-rank rule.)

Production systems rarely keep every sample. They keep a **histogram**: a fixed list of bucket limits, such as 50, 100, 250, 500 ms, with one counter per bucket of how many requests were at or below the limit. Histograms from many servers merge by adding counters. A percentile is estimated by finding the bucket that holds the target rank and interpolating inside it, which assumes the requests in that bucket are spread evenly.

The estimate is only as good as the buckets. Put the 1,100 requests above into buckets with limits 50, 100, 250, 500, 1000 and 2500 ms. The counters at or below each limit are 990, 1090, 1090, 1090, 1090 and 1100. The 99% rank is 1,089, which falls in the 50 to 100 ms bucket, and interpolation gives 99.5 ms. The true value is 100 ms. Now use only the limits 50, 1000 and 2500 ms. The same rank falls in the 50 to 1000 ms bucket, and the estimate is 990.5 ms, ten times too high. Choose bucket limits that are close together around the latency targets you care about.

## Core LLM serving metrics

One "latency" number cannot describe a streamed reply.

::figure timeline | A single request with arrival at 0 and five tokens.

| Metric     | Definition                 | For the request above    |
| ---------- | -------------------------- | ------------------------ |
| TTFT       | $t_1 - t_{\text{arrival}}$ | 0.50 s                   |
| ITL        | every gap $t_k - t_{k-1}$  | 0.06, 0.06, 0.06, 0.37 s |
| TPOT       | $(t_N - t_1)/(N-1)$        | 0.1375 s                 |
| End to end | $t_N - t_{\text{arrival}}$ | 1.05 s                   |

TPOT is the mean of the ITL gaps, so it hides the stall that the ITL list shows. Report a high percentile of ITL when smoothness matters. The denominator is $N-1$ because the first token is already accounted for by TTFT, and TPOT is undefined for a one-token reply.

The four numbers are linked. Sum the gaps from the first token to the last and you get $t_N - t_1 = (N-1)\,\text{TPOT}$, so

$$\text{End to end} = \text{TTFT} + (N-1)\,\text{TPOT}$$

Check it on the request above: $0.50 + 4 \times 0.1375 = 1.05$ s. For a short reply TTFT dominates. For a long one TPOT does.

You can compute all of them from the list of times at which tokens arrived:

```python
import numpy as np

arrival = 0.0
stamps = [0.50, 0.56, 0.62, 0.68, 1.05]       # time of each output token, in seconds

ttft = stamps[0] - arrival
itl = np.diff(stamps)                          # gaps between neighbouring tokens
tpot = (stamps[-1] - stamps[0]) / (len(stamps) - 1)
e2e = stamps[-1] - arrival
print(round(ttft, 3), itl.round(2), round(tpot, 4), round(e2e, 2))
print(round(ttft + (len(stamps) - 1) * tpot, 2))   # e2e = TTFT + (N-1) * TPOT
```

It prints `0.5 [0.06 0.06 0.06 0.37] 0.1375 1.05` and then `1.05`.

### What is inside TTFT

TTFT is a sum of waits, and each one has a different cause:

1. **Network and queue time.** The request travels to the server and may wait for a free slot. This part grows with load.
2. **Prefill.** The model reads the whole prompt in one pass, which costs about $2PT$ floating point operations for $P$ parameters and $T$ prompt tokens. For Llama 3 8B ($P = 8.03 \times 10^9$) on an H100 at its peak of 989 TFLOP/s, a 2,000-token prompt needs at least 32 ms and an 8,000-token prompt at least 130 ms. At half of peak, a more realistic figure, that is 65 ms and 260 ms.
3. **The first decode step**, a few milliseconds more.

At light load, prefill is the whole story and TTFT grows with prompt length. At heavy load, queue time takes over.

_Practice:_ [Compute TTFT, TPOT, ITL, and Token Throughput](problem:inf-batch-serving-metrics-ttft-tpot-itl)

## Throughput, goodput and service targets

**Throughput** is how much work the server finishes per second: requests per second, or output tokens per second. A **service level objective (SLO)** is a latency promise stated with a percentile, for example "P95 TTFT under 500 ms and P95 ITL under 50 ms". **Goodput** counts only the work that met the targets.

Here is a table of ten requests that finished in a 10-second window. The target is TTFT at most 0.5 s and TPOT at most 0.05 s.

| Request | TTFT (s) | TPOT (s) | Tokens | Meets target |
| ------- | -------- | -------- | ------ | ------------ |
| 1       | 0.30     | 0.040    | 200    | yes          |
| 2       | 0.45     | 0.045    | 150    | yes          |
| 3       | 0.80     | 0.040    | 300    | no           |
| 4       | 0.35     | 0.060    | 100    | no           |
| 5       | 0.25     | 0.030    | 250    | yes          |
| 6       | 0.50     | 0.050    | 120    | yes          |
| 7       | 1.40     | 0.070    | 80     | no           |
| 8       | 0.20     | 0.040    | 180    | yes          |
| 9       | 0.40     | 0.050    | 220    | yes          |
| 10      | 0.55     | 0.040    | 160    | no           |

The ten requests produced 1,760 tokens in 10 s: throughput is 1.0 requests and 176 tokens per second. Six met the target and produced 1,120 tokens: goodput is 0.6 requests and 112 tokens per second. The raw token rate says nothing about the four users who waited too long. The mean TTFT is 0.52 s, which looks close to the target.

Goodput also changes how you read a throughput gain. A change that raises throughput by 20% but pushes P95 TTFT over the target lowers goodput. The DistServe paper in the reading list uses goodput to compare serving designs: the highest request rate that still meets both latency limits.

## Little's law and the memory bill

Little's law says: average number of requests in the system $L$ equals arrival rate $\lambda$ times average time in the system $W$.

$$L = \lambda W$$

It needs no assumption about arrival patterns or service order, only that the system is stable over the period you average. A quick reason: each second, $\lambda$ requests arrive and each stays $W$ seconds, which adds $\lambda W$ request-seconds. A system holding $L$ requests accumulates $L$ request-seconds per second, so $L = \lambda W$.

At 20 requests per second and 6 s per reply, $L = 120$ requests are in flight. That number turns into memory. Say each holds 1,200 tokens of prompt and output so far, on Llama 3 8B at 128 KiB of KV cache per token (see the KV cache chapter). Then

$$120 \times 1200 \times 131{,}072 \text{ bytes} = 18.9 \text{ GB} = 17.6 \text{ GiB}$$

The KV cache chapter found room for about 426,800 cache tokens on an H100 after the weights, so 144,000 is 34% of that. Raise the load to 60 requests per second at the same latency and you need 432,000 tokens, which does not fit. The server must queue requests, $W$ rises, and $L$ rises again. This is why memory, not arithmetic, often decides how many users a GPU can hold.

## Why batching helps: the roofline view

At batch size 1 a decode step reads all the weights to produce one token. Batching shares that read. The **roofline** idea from the chapter on prefill and decode gives the numbers. A step takes at least

$$t \ge \max\!\left(\frac{\text{bytes read}}{\text{bandwidth}},\ \frac{\text{FLOPs}}{\text{peak FLOP/s}}\right)$$

For a batch of $B$ sequences, the weights are read once (16.06 GB for Llama 3 8B in 16-bit numbers), plus each sequence's KV cache. The arithmetic is about $2PB$ FLOPs. The weight read takes $16.06 \times 10^9 / 3.35 \times 10^{12} = 4.79$ ms regardless of $B$. The arithmetic takes $2 \times 8.03 \times 10^9 \times B / 989 \times 10^{12}$, which equals 4.79 ms at $B = 295$. That is the ridge point of the H100 (989 TFLOP/s divided by 3.35 TB/s) read as a batch size: below about 295 sequences, the step is limited by memory and a bigger batch is nearly free. For an A100 80GB the same arithmetic gives 156.

The KV cache breaks the free ride. Each sequence adds its own cache to the bytes read. This table takes 1,000 tokens of context per sequence, so 131 MB of cache per sequence, and uses the same bandwidth-only model as the KV cache chapter:

| Batch | Step time | Tokens per second, total | Tokens per second, per user |
| ----- | --------- | ------------------------ | --------------------------- |
| 1     | 4.83 ms   | 207                      | 207                         |
| 8     | 5.11 ms   | 1,566                    | 196                         |
| 32    | 6.05 ms   | 5,293                    | 165                         |
| 64    | 7.30 ms   | 8,769                    | 137                         |
| 128   | 9.80 ms   | 13,058                   | 102                         |
| 256   | 14.81 ms  | 17,285                   | 68                          |

Going from batch 1 to 32 multiplies total throughput by about 25 (5,293 against 207) and costs each user 20% of their speed. Going from 128 to 256 gains only 32% in total and costs each user a third. The weight read is shared, but the cache reads are not, and by batch 256 they are more than two thirds of the step. These are ceilings from a simple model: real kernels reach only part of peak bandwidth.

::figure throughput-vs-latency | Llama 3 8B on an H100 with 1,000 tokens of context. Total tokens per second climbs from 207 at batch 1 to 17,285 at batch 256 and flattens, while each user's speed falls from 207 to 68.

A larger batch raises total tokens per second and lowers each user's speed, so the best batch size depends on your latency targets, not only on the hardware.

## When queues explode

Averages hide the next effect. Even with enough average capacity, requests wait when several arrive together, and the wait grows steeply as the server nears full use. The simplest model is a **queue** with random arrivals at rate $\lambda$, one server that finishes requests at rate $\mu$, and first come first served. Call $\rho = \lambda/\mu$ the utilisation. This is the textbook M/M/1 queue. In it the time a request spends in the system is exponentially distributed with mean $1/(\mu - \lambda)$, so the P99 is $\ln(100)/(\mu-\lambda) = 4.6/(\mu - \lambda)$.

Let the server finish 10 requests per second ($\mu = 10$):

| Utilisation | Arrival rate | Mean time in system | P99 time in system |
| ----------- | ------------ | ------------------- | ------------------ |
| 50%         | 5 per s      | 0.20 s              | 0.92 s             |
| 80%         | 8 per s      | 0.50 s              | 2.30 s             |
| 90%         | 9 per s      | 1.00 s              | 4.61 s             |
| 95%         | 9.5 per s    | 2.00 s              | 9.21 s             |
| 99%         | 9.9 per s    | 10.0 s              | 46.05 s            |

An unloaded request takes 0.1 s. At 90% utilisation the mean is ten times that, and the P99 is 46 times. Going from 90% to 99% load, which sounds like a small change, multiplies the mean wait by 10.

An LLM server is not a one-server queue with exponential service times. Reply lengths vary a lot, and a standard queueing result says mean waiting time grows with the spread of service times. Treat the table as a rough guide to the shape, not a prediction: waits near full load grow steeply, and more variable reply lengths make them worse. Keep utilisation well below 100%, and watch the queue length, not just the average load.

## Dynamic (static-window) batching

Requests arrive one at a time, so the server waits a little to collect them. A batch closes on whichever comes first:

1. it reaches `max_batch_size`, or
2. `max_wait` has passed since its **first** request arrived.

::figure batch-window | Two batches close on the timer and one closes because it is full.

Starting the timer at the first request bounds the added wait. A timer reset by each new arrival could postpone a batch indefinitely under steady traffic.

The wait is a direct trade. A longer window gives fuller batches and adds up to `max_wait` to TTFT. At light load it buys nothing, since no one else arrives, so keep it small or zero there.

How much it buys depends on the arrival rate. With random arrivals at $\lambda$ per second, the window collects about $\lambda \cdot \text{max\_wait}$ requests. A simulation (random arrivals, `max_batch_size` = 8, `max_wait` = 10 ms, 200,000 requests, batch formation only, ignoring the time the batch spends running):

| Arrival rate | Expected in window | Mean batch size | Mean wait added | Closed because full |
| ------------ | ------------------ | --------------- | --------------- | ------------------- |
| 10 per s     | 0.1                | 1.10            | 9.5 ms          | 0%                  |
| 100 per s    | 1                  | 2.00            | 7.5 ms          | 0%                  |
| 300 per s    | 3                  | 3.99            | 6.1 ms          | 3%                  |
| 1,000 per s  | 10                 | 7.76            | 3.4 ms          | 87%                 |

At 10 requests per second the window almost never finds company: the mean batch is 1.1, yet every request pays 9.5 ms. At 1,000 per second batches fill and close early, so the average wait falls to 3.4 ms.

This design suits models that finish in one pass, such as embedding and classification. For generation it has a structural flaw: the batch ends only when its **longest** reply ends.

_Practice:_ [Implement Dynamic (Static-Window) Request Batching](problem:inf-batch-dynamic-request-batching)

## Static batches waste slots

::figure static-batching-waste | Static batching on eight replies of 2 to 12 tokens in four slots. The first batch lasts 12 iterations because A is 12 tokens long, and B, C and D finish at iterations 3, 5 and 4 and then sit idle (hatched). All eight replies take 18 iterations and use 54% of the slot time.

A reply of 20 tokens batched with one of 1,000 holds its slot idle for 980 steps.

Take reply lengths 12, 3, 5, 4 and 2, 6, 3, 4, as drawn in the figure (sum 39). Static batches of four run 12 iterations, then 6. Slot time is $4 \times 18 = 72$ and useful tokens are 39, so utilisation is $39/72 = 54\%$ and the mean finish is 10.9 iterations.

Now let a finished slot take the next waiting request at the very next iteration. The replies finish at 12, 3, 5, 4, 5, 10, 8 and 9. The job takes 12 iterations instead of 18, utilisation is $39/48 = 81\%$, and the mean finish is 7.0. The longest reply sets the 12. This is **iteration-level scheduling**, introduced for serving by the Orca paper and used by most modern engines. Chapter C3 covers it in detail.

## Measuring it yourself

The first choice in a benchmark is how requests are sent.

- **Closed loop.** $N$ clients each send a request, wait for the reply, then send the next. Little's law gives $W = N/\lambda$: with 32 clients on a server that finishes 10 requests per second, $W = 3.2$ s. A closed loop **cannot overload the server**, because the clients slow down when it does. It measures capacity, not what happens when traffic outruns it.
- **Open loop.** Requests arrive at a chosen rate whether or not earlier ones have finished, like real users. Send 12 per second to a server that finishes 10 and the backlog grows by 2 per second. After 60 seconds 120 requests are waiting, and the last one waits 12 s. This test shows where the server breaks.

Use open loop and sweep several rates to find where P95 TTFT crosses your target. A client that waits for each reply before issuing the next quietly turns into a closed loop and underestimates tail latency under load. This flaw is known as coordinated omission, a term from Gil Tene's talks on measuring latency.

Log for each request: arrival time, the time of every output token, prompt length, output length, and how it ended (finished, cut by the length limit, or failed). Report percentiles per metric together with the request rate and the prompt and output lengths, since numbers without them cannot be compared.

What healthy and unhealthy look like on your own data:

- **Healthy:** P95 TTFT not far above the median, queue length near zero most of the time, and ITL P99 close to the ITL median.
- **Unhealthy:** ITL P99 many times the median. Something is stalling streams, such as another request's long prefill or a pause for memory.
- **Unhealthy:** throughput stays flat as you raise the rate while latency keeps rising. You are past saturation, and added load only adds queue.

These are rules of thumb, not standards, and no single number separates healthy from unhealthy. Take a baseline from a run at low load and compare against it.

## In real systems

Serving engines publish these numbers as histograms that Prometheus can scrape, and benchmark tools such as `vllm bench serve` and NVIDIA's GenAI-Perf report TTFT, ITL and throughput at several request rates. Teams set an SLO such as "P95 TTFT under 500 ms and P95 ITL under 50 ms" and measure goodput against it.

The metric names in recent vLLM documentation include `vllm:time_to_first_token_seconds`, `vllm:request_time_per_output_token_seconds`, `vllm:inter_token_latency_seconds` and `vllm:e2e_request_latency_seconds`, which are histograms, and gauges such as `vllm:num_requests_running`, `vllm:num_requests_waiting` and `vllm:kv_cache_usage_perc`. The documentation notes that TPOT and ITL are different measurements. Names change between versions, so read the page for the version you run.

The benchmark command `vllm bench serve` has flags for the request rate (`--request-rate`), the number of requests (`--num-prompts`), a cap on requests in flight (`--max-concurrency`), which percentiles to report (`--metric-percentiles`), which metrics get percentiles (`--percentile-metrics`), and a service target for goodput (`--goodput`). Random prompts of a chosen length come from `--random-input-len` and `--random-output-len`. A request rate alone gives an open-loop test. A concurrency cap alone is closer to a closed loop.

When latency rises, look at the queue and cache gauges first. Waiting requests climbing while the cache is nearly full means memory is the limit. Waiting climbing while the cache has room points to the scheduler's own limits.

## Common mistakes

- **Averaging percentiles** from several servers or time windows. In the example above the average was 1,025 ms against a true 100 ms. Fix: merge raw samples or histograms first.
- **Reporting only the mean.** It describes no real request, and the slow ones are the ones users complain about. Fix: report P50, P95 and P99.
- **Leaving queue time out of TTFT.** The user's clock starts when the request is sent, not when the engine picks it up. Fix: timestamp at arrival.
- **Confusing throughput with goodput.** Tokens per second counts every token. Goodput counts only the requests that met their latency target. Fix: define the target first.
- **A long batching window on a quiet server.** At 10 requests per second the window added 9.5 ms and bought a batch of 1.1. Fix: keep the window small or zero at low load.
- **Histogram buckets that are too coarse.** The same data gave a P99 of 99.5 ms or 990.5 ms depending on bucket limits. Fix: put bucket limits near your targets.
- **Benchmarking with a closed loop only.** The client slows down when the server does, so overload never shows. Fix: use open-loop arrivals at several rates.

## Check yourself

1. With 100 samples, how many slow requests are needed before P99 moves to the slow value?
2. A reply's first token arrives at 0.4 s and its 101st at 2.4 s. What is TPOT?
3. Why measure the window from the first request in the batch?
4. Arrival rate 5 per second, mean time in system 8 s. How many requests are in flight?
5. TTFT is 0.4 s, TPOT is 25 ms, and the reply has 201 tokens. What is the end to end time?
6. A server gets 50 requests per second and each stays 4 s. Each request holds 1,500 tokens at 128 KiB per token. How many GiB of cache are in use?
7. A server finishes 20 requests per second and receives 18 per second (M/M/1 model). What are the mean and P99 time in system?
8. In the roofline view, at what batch size does the arithmetic of an A100 80GB step equal its weight read time? (2.0 TB/s and 312 TFLOP/s, FP16 weights.)
9. Server 1 has P99 100 ms and server 2 has P99 300 ms. Can you compute the P99 of the combined traffic from these two numbers?
10. 200 requests finish in 40 s, and 150 of them meet the latency target. What are throughput and goodput in requests per second?

<details class="answers">
<summary>Show answers</summary>

1. Two. With two slow values both neighbours of rank 98.01 are slow.
2. $2.0 / 100 = 20$ ms.
3. It guarantees that no request waits longer than `max_wait` for its batch to close.
4. 40.
5. $0.4 + 200 \times 0.025 = 5.4$ s.
6. $L = 50 \times 4 = 200$ requests in flight. Tokens: $200 \times 1500 = 300{,}000$. Bytes: $300{,}000 \times 131{,}072 = 3.93 \times 10^{10}$, which is 36.6 GiB.
7. Mean $= 1/(20 - 18) = 0.5$ s. P99 $= \ln(100)/2 = 2.30$ s.
8. The ridge point is $312 \times 10^{12} / (2.0 \times 10^{12}) = 156$, and with 2-byte weights the FLOPs per byte read equal the batch size, so the batch is 156.
9. No. The combined P99 depends on how many requests each server handled and on the whole spread of each one's latencies. It lies somewhere between 100 and 300 ms, but where depends on the mix. Merge the samples or histograms.
10. Throughput is $200/40 = 5.0$ requests per second. Goodput is $150/40 = 3.75$ requests per second.

</details>

## Going deeper

- **Dean and Barroso, The Tail at Scale (2013).** Why rare slow responses dominate when a request fans out, and how to tolerate them. Extends the tail latency section.
- **NVIDIA, LLM Inference Benchmarking: Fundamental Concepts.** Definitions of TTFT, ITL and throughput. Extends the core metrics and measuring sections.
- **Yu et al., Orca: A Distributed Serving System for Transformer-Based Generative Models (2022).** The paper that introduced iteration-level scheduling for generation. Extends the section on wasted slots.
- **Zhong et al., DistServe (2024).** Defines serving quality as goodput under both TTFT and TPOT limits, and shows how prefill and decode interfere. Extends the goodput section.
- **Agrawal et al., Sarathi-Serve (2024).** Shows how long prefills stall other streams and how to split them to protect ITL. Extends the core metrics section on stalls.
- **Prometheus documentation, Histograms and summaries.** How bucket counters merge across servers and how quantiles are estimated from them. Extends the histogram section.
- **vLLM documentation, Metrics.** The metrics a real engine records and how they are defined. Extends the real systems section.
- **vLLM documentation, vllm bench serve.** The benchmark flags for request rate, concurrency and goodput. Extends the measuring section.
- **Little, A Proof for the Queuing Formula (1961).** The original proof of $L = \lambda W$. Extends the Little's law section.
