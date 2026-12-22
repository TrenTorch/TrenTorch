---
name: inference-batching
title: 'Dynamic Batching'
tags: [inference]
difficulty: Advanced
---

## Statement

### The problem

A GPU does far more work per second when it processes **many requests together**, but a request that waits for company is delayed. A **dynamic batcher** balances the two with two limits: a batch is sent when it has `max_batch` requests or when the **oldest** request in it has waited `max_wait` seconds, whichever happens first.

Implement two functions. The signatures are already in the editor. `arrivals` is a list of request arrival times in seconds, **sorted** in increasing order; requests are numbered by their position.

- `solve(arrivals, max_batch, max_wait)` returns a list of batches `(close_time, indices)`, in order. A batch is **opened** by the first request that is not in an earlier batch, at its arrival time `t0`. It takes the following requests whose arrival time is at most `t0 + max_wait`, up to `max_batch` requests in total. It **closes** at the arrival time of its last request if it is full (`max_batch` requests), and at `t0 + max_wait` otherwise.
- `latencies(arrivals, batches, service_time)` returns the latency of every request, in request order: `close_time + service_time - arrival`.

### Example

```python
arrivals = [0.0, 0.01, 0.02, 0.5, 0.51]
solve(arrivals, 3, 0.05)
# [(0.02, [0, 1, 2]), (0.55, [3, 4])]
```

The first batch fills at `0.02` (3 requests). The second opens at `0.5`; the `0.51` request joins it, and with 2 of 3 places taken it closes after the wait limit at `0.55`.

### Constraints

- `1 <= max_batch`, `max_wait >= 0`, up to `10**5` requests. `service_time >= 0`.
- A request arriving exactly at `t0 + max_wait` can still join.

### Hints

<details>
<summary>Hint 1</summary>

Walk through the requests with an index `i`. Start a batch at `i`, then keep adding while the next request exists, the batch is not full and its arrival is `<= t0 + max_wait`.

</details>

<details>
<summary>Hint 2</summary>

After the loop the batch is full if its size equals `max_batch`: close at the arrival of its last request. Otherwise close at `t0 + max_wait`.

</details>

## Theory

### The simple version

A shuttle bus that leaves when it is full or after five minutes, whichever comes first. A bigger bus is cheaper per passenger, but the first passenger may wait the whole five minutes.

### Key principles

- Batching raises throughput because the weights are loaded from memory once for the whole batch, and the matrix multiplies become bigger and more efficient.
- `max_batch` is limited by memory and by where the throughput stops improving. `max_wait` is the latency budget you spend on waiting.
- At low traffic a batch rarely fills, so every request waits for `max_wait`: latency is worst when the system is idle. At high traffic batches fill fast and the wait vanishes.
- **Continuous batching** (used for LLMs) adds and removes requests in the middle of a running batch at every token, which avoids waiting for the slowest request.
- Triton Inference Server, TorchServe and vLLM all implement some form of this.

## Explanation

`solve` opens a batch at the first unassigned request and adds later requests while they arrive within the wait window and the batch has room. A full batch closes at the arrival of its last member, and a partial one at `t0 + max_wait`. `latencies` looks up the closing time of the batch of each request and adds the service time.
