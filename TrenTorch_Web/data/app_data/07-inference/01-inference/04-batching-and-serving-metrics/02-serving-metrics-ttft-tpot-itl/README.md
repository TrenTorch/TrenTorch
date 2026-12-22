---
name: inf-batch-serving-metrics-ttft-tpot-itl
title: 'Compute TTFT, TPOT, ITL, and Token Throughput'
tags: [inference, serving-metrics, ttft, throughput]
difficulty: Beginner
---

## Statement

### The problem, from first principles

`[01-latency-percentiles]` measures the SPREAD of latency across requests, but LLM serving has its own vocabulary for what happens WITHIN a single streamed response. Given the timestamps at which each token of a generated response was produced (plus the request's arrival time), compute the four standard LLM serving metrics: time-to-first-token (TTFT), time-per-output-token (TPOT), inter-token latency (ITL) per gap, and overall token throughput.

### From theory to code

```
TTFT = token_timestamps[0] - request_arrival_time
ITL_i = token_timestamps[i] - token_timestamps[i-1]     for i = 1..n-1
TPOT = mean(ITL)
throughput = n_tokens / (token_timestamps[-1] - request_arrival_time)
```

### Constraints

- TTFT is measured from `request_arrival_time`, not from the first token's own generation start.
- ITL is the list of gaps between consecutive token timestamps (length `n_tokens - 1`).
- TPOT is the mean of the ITL list (`None` if fewer than 2 tokens).
- Throughput is total tokens divided by total wall-clock time from arrival to the last token.

### Hints

<details>
<summary>Hint: TPOT excludes the first token by definition</summary>

TPOT is specifically the pace of SUBSEQUENT tokens, which is why it's `mean(ITL)`, not mean including TTFT. Guard the `n_tokens == 1` case: there are no ITLs and TPOT is undefined (return `None` rather than dividing by zero).

</details>

## Theory

### The simple version

LLM serving has its own set of timing numbers. They describe one streamed answer, token by token.

**TTFT** (time to first token) is how long a user waits before anything appears on screen. It is the most visible number. It covers the wait in the queue plus the prefill step, which reads the whole prompt before the first token can be made.

**TPOT** (time per output token) is the average pace after the first token, once the answer is streaming.

**ITL** (inter-token latency) is the gap between each pair of neighboring tokens. TPOT is the average of these gaps. A single gap can spike even when the average looks fine, so serving teams also look at the whole spread of gaps.

**Throughput** counts all tokens over the full time, waiting included.

### The formula

$$
\text{TTFT} = t_0 - \text{arrival} \qquad \text{ITL}_i = t_i - t_{i-1} \quad \text{for } i = 1, \ldots, n-1
$$

$$
\text{TPOT} = \operatorname{mean}(\text{ITL}) \qquad \text{throughput} = \frac{n}{t_{n-1} - \text{arrival}}
$$

Symbols: $t_i$ is the time at which token $i$ was produced, counting from 0. $n$ is the number of tokens. $\text{arrival}$ is the time the request reached the server. $\operatorname{mean}$ is the average.

These four numbers are the vocabulary that LLM serving benchmarks and service level objectives (SLOs) use. A system can look great on throughput and still feel slow, if it makes requests wait a long time in the queue before starting them.

### Worked example

A request arrives at time 0. Its tokens come out at 0.5, 0.7, 0.9, and 1.3 seconds, so n = 4.

- TTFT = 0.5 - 0 = 0.5 s.
- Gaps: 0.7 - 0.5 = 0.2 s, 0.9 - 0.7 = 0.2 s, and 1.3 - 0.9 = 0.4 s.
- TPOT = (0.2 + 0.2 + 0.4) / 3 = 0.8 / 3 = 0.267 s per token.
- Check: (1.3 - 0.5) / 3 = 0.267 s. The gaps add up to the span from the first token to the last, so both ways give the same answer.
- Throughput = 4 / 1.3 = 3.08 tokens per second.

Now a second case. Suppose 20 gaps are 0.05 s each and one gap is a 1.0 s pause. The mean gap is (20 * 0.05 + 1.0) / 21 = 2.0 / 21 = 0.095 s. A 95 ms average looks fine, yet one 1-second pause happened.

### How PyTorch actually implements this

This is plain timestamp arithmetic. No tensor computation is involved, so the same function works no matter which framework produced the timestamps. Benchmark tools for LLM servers report these numbers, but the exact definitions can differ a little from tool to tool. Check which definition a report uses before you compare two reports.

### Common mistakes

- **Starting TTFT at generation start.** Time spent waiting in a queue is part of what the user feels. TTFT starts at arrival.
- **Counting the first token in TPOT.** TPOT covers only the gaps between tokens.
- **Judging a stream by its mean gap alone.** In the second case above, the mean is 0.095 s, but one pause lasted 1.0 s.
- **Mixing per-request and system throughput.** The formula here gives tokens per second for one response. Server throughput is all tokens from all requests, divided by the total time window.
- **Computing TPOT from a single token.** With one token there are no gaps, so TPOT is undefined.

### Where this shows up in real systems

Serving targets are often written as limits on TTFT and TPOT. The DistServe paper splits prefill and decode work onto separate GPUs, so each can be tuned for its own goal.

### Sources

- [DistServe: Disaggregating Prefill and Decoding](https://arxiv.org/abs/2401.09670)
- [Orca: A Distributed Serving System for Transformer-Based Generative Models](https://www.usenix.org/conference/osdi22/presentation/yu)

## Explanation

TPOT computed as `mean(ITL)` and as `(t_last - t_first) / (n-1)` are algebraically the same value, a telescoping sum of consecutive differences collapses to just the two endpoints, so averaging the per-gap ITLs is both the definitionally correct metric and the cheapest way to compute the aggregate pace. This telescoping property is also why `[04-simulate-continuous-batching]`'s scheduler decisions (which can pause a request mid-generation to prioritize another) show up as SPIKES in the individual ITL values without necessarily moving the overall TPOT average much, which is exactly why production systems track full ITL distributions rather than only the mean.
