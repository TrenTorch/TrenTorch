# Batching and Serving Metrics

## Tail latency: P50, P95 and P99

A percentile $p$ is the value below which $p$ percent of observations fall. With sorted data $x_0 \dots x_{n-1}$ and linear interpolation:

$$r = \frac{p}{100}(n-1), \qquad v_p = x_{\lfloor r \rfloor} + (r - \lfloor r \rfloor)\,(x_{\lceil r \rceil} - x_{\lfloor r \rfloor})$$

Take 99 requests at 40 ms and one at 4,000 ms. The mean is 79.6 ms, a latency that no request had. P50 is 40 ms. P99 has $r = 98.01$ and is also **79.6 ms**: one slow request in a hundred is just outside what P99 can see.

::viz percentiles | Add slow requests one at a time and watch which percentile notices

Three rules for reading dashboards:

- Percentiles from different servers cannot be averaged. Merge the raw samples or histograms, then compute.
- With few samples a high percentile is mostly the maximum. P99 over 50 requests says very little.
- A page that makes 20 model calls hits at least one P95-slow call with probability $1 - 0.95^{20} = 64\%$. Tail latency of parts becomes typical latency of the whole.

_Practice:_ [Calculate P50, P95, and P99 Inference Latency](problem:inf-batch-latency-percentiles)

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

Throughput and latency connect through Little's law: average requests in flight $=$ arrival rate $\times$ average time in system. At 20 requests per second and 6 s per reply, about 120 requests are being served at once, and the KV cache must hold all of them.

_Practice:_ [Compute TTFT, TPOT, ITL, and Token Throughput](problem:inf-batch-serving-metrics-ttft-tpot-itl)

## Dynamic (static-window) batching

At batch size 1 a decode step reads all the weights to produce one token. Batching shares that read. Requests arrive one at a time, so the server waits a little to collect them. A batch closes on whichever comes first:

1. it reaches `max_batch_size`, or
2. `max_wait` has passed since its **first** request arrived.

::figure batch-window | Two batches close on the timer and one closes because it is full.

Starting the timer at the first request bounds the added wait. A timer reset by each new arrival could postpone a batch indefinitely under steady traffic.

The wait is a direct trade. A longer window gives fuller batches and adds up to `max_wait` to TTFT. At light load it buys nothing, since no one else arrives, so keep it small or zero there.

This design suits models that finish in one pass, such as embedding and classification. For generation it has a structural flaw: the batch ends only when its **longest** reply ends.

::viz scheduler | Static batching on replies of unequal length, then switch the policy

A reply of 20 tokens batched with one of 1,000 holds its slot idle for 980 steps. Chapter C3 fixes this by scheduling at every iteration.

_Practice:_ [Implement Dynamic (Static-Window) Request Batching](problem:inf-batch-dynamic-request-batching)

## Common mistakes

- **Averaging percentiles** from several servers or time windows. Merge the raw samples or histograms first.
- **Reporting only the mean.** It describes no real request, and the slow ones are the ones users complain about.
- **Leaving queue time out of TTFT.** The user's clock starts when the request is sent, not when the engine picks it up.
- **Confusing throughput with goodput.** Tokens per second counts every token. Goodput counts only the requests that met their latency target.
- **A long batching window on a quiet server.** It adds delay and buys no batching.

## In real systems

Serving engines publish these numbers as histograms: vLLM exposes time to first token and time per output token through a metrics endpoint that Prometheus can scrape, and benchmark tools such as `vllm bench serve` and NVIDIA's GenAI-Perf report TTFT, ITL and throughput at several request rates. Teams then set a service level objective such as "P95 TTFT under 500 ms and P95 ITL under 50 ms" and measure goodput against it.

## Check yourself

1. With 100 samples, how many slow requests are needed before P99 moves to the slow value?
2. A reply's first token arrives at 0.4 s and its 101st at 2.4 s. What is TPOT?
3. Why measure the window from the first request in the batch?
4. Arrival rate 5 per second, mean time in system 8 s. How many requests are in flight?

<details class="answers">
<summary>Show answers</summary>

1. Two. With two slow values both neighbours of rank 98.01 are slow.
2. $2.0 / 100 = 20$ ms.
3. It guarantees that no request waits longer than `max_wait` for its batch to close.
4. 40.

</details>
