---
name: inf-batch-dynamic-request-batching
title: 'Implement Dynamic (Static-Window) Request Batching'
tags: [inference, batching, scheduling, serving]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Processing one request at a time under-utilizes an accelerator (GPUs are efficient at large matmuls, not many tiny ones); waiting to accumulate a large batch before running anything hurts latency for early-arriving requests. Implement a dynamic (static-window) batching policy: incoming requests are grouped into a batch either once `max_batch_size` requests have arrived, or once `max_wait_time` has elapsed since the oldest currently-waiting request arrived, whichever happens first.

### From theory to code

```
close_time = min(t0 + max_wait_time, time at which the batch reaches max_batch_size)
```

where `t0` is the oldest unbatched request's arrival time.

### Constraints

- Process arrivals in chronological order (already sorted by arrival time).
- A batch closes (and a new one starts) the instant it reaches `max_batch_size`.
- If a batch hasn't reached `max_batch_size`, it closes at `batch_start_time + max_wait_time` even if a new request would otherwise have joined later.
- Return the list of batches (each a list of request ids) and each batch's close time.

### Hints

<details>
<summary>Hint: Check timeout before admitting</summary>

Track the current open batch's start time (the first request's arrival in that batch). Every subsequent request either joins if the batch isn't full yet and hasn't timed out, or starts a new batch. A request arriving exactly at the timeout boundary should be treated as arriving after closure (`>=`), to avoid an off-by-one ambiguity.

</details>

## Theory

### The simple version

Think of an elevator. It leaves the moment it is full. It also leaves after a set maximum wait, even if it is only half full. The first person who got on does not wait forever for the car to fill up.

Batching works the same way. A server gathers incoming requests into a group. It runs the group when the group is full, or when the oldest request has waited long enough. Whichever happens first wins.

### The formula

$$
\text{close\_time} = \min\big(\text{batch\_start\_time} + \text{max\_wait\_time},\ \text{moment batch reaches max\_batch\_size}\big)
$$

Symbols: $\text{batch\_start\_time}$ is the arrival time of the oldest request in the open batch. $\text{max\_wait\_time}$ is the longest that oldest request is allowed to wait. "Moment batch reaches max_batch_size" is the arrival time of the request that fills the batch. The $\min$ picks whichever of the two happens first.

This static-window scheme is the simplest form of request batching. `[04-simulate-continuous-batching]` and `[05-chunked-prefill-scheduling]` build on it. They avoid the head-of-line blocking a static window can still cause, where one request in a batch runs much longer than the others and holds the rest back.

### Worked example

Set max_batch_size = 2 and max_wait_time = 1.0 s. Three requests arrive: a at 0.0 s, b at 0.3 s, and c at 0.4 s.

1. a arrives at 0.0 and opens a batch. Its deadline is 0.0 + 1.0 = 1.0 s.
2. b arrives at 0.3. That is before the deadline and the batch has room, so b joins. The batch now holds 2 requests, which is the maximum, so it closes at 0.3 s.
3. c arrives at 0.4 and opens a new batch with deadline 0.4 + 1.0 = 1.4 s. No more requests come, so the batch closes at its deadline, 1.4 s.

Result: batches [[a, b], [c]] with close times [0.3, 1.4].

A second case: max_batch_size = 10 and max_wait_time = 0.5 s. Requests arrive at 0, 0.6, and 1.3 s. The deadline of a is 0.5 s, and it passes before b arrives at 0.6, so [a] closes at 0.5. b opens a batch with deadline 1.1 s. c arrives at 1.3, after that deadline, so [b] closes at 1.1 s. c opens its own batch, which closes at its deadline, 1.8 s. Result: [[a], [b], [c]] with close times [0.5, 1.1, 1.8].

### How PyTorch actually implements this

This is scheduling and queueing logic on plain Python values, timestamps and ids. There is no tensor computation to port to PyTorch.

### Common mistakes

- **Timing the wait from the newest request.** The deadline comes from the oldest request in the batch.
- **Forgetting the deadline on the last batch.** A batch can still be open when the input ends. It still closes at its deadline.
- **Off-by-one at the deadline.** This code treats an arrival exactly at the deadline as arriving after the close, so it starts a new batch.
- **Assuming a longer wait is always better.** A longer wait fills batches more often, but it adds delay to the first request in each batch.

### Where this shows up in real systems

Inference servers usually expose a maximum queue delay setting for batching. NVIDIA Triton Inference Server's dynamic batcher works this way. Static windows are a good starting point, but LLM requests have very different output lengths. That is why the continuous batching note is the next step.

### Sources

- [Orca: A Distributed Serving System for Transformer-Based Generative Models](https://www.usenix.org/conference/osdi22/presentation/yu)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

Checking the timeout condition BEFORE admitting each new arrival (rather than only at fixed clock ticks) correctly closes a stale batch exactly at `current_start + max_wait_time` even when the next arrival comes in much later, while the `len(current_batch) == max_batch_size` check immediately after admission closes a batch the instant it's full, together the two checks implement "whichever trigger fires first" without needing a real-time event loop. This event-driven (rather than tick-based) simulation style is what `[04-simulate-continuous-batching]` also uses, just checked at every decode step instead of at every arrival.
