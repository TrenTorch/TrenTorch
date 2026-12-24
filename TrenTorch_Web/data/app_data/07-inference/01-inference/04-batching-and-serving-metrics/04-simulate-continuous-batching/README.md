---
name: inf-batch-continuous-batching
title: 'Simulate Continuous (Iteration-Level) Batching'
tags: [inference, continuous-batching, scheduling, serving]
difficulty: Advanced
---

## Statement

### The problem, from first principles

`[03-dynamic-request-batching]`'s static batching processes one whole batch to completion before forming the next; so if 7 of 8 requests finish quickly but 1 needs 500 more tokens, the other 7 slots sit idle waiting for that straggler. Simulate continuous batching (a.k.a. iteration-level scheduling, as used in vLLM/TGI): at every decode step, any request that has finished is removed from the active batch and any waiting request is admitted into the freed slot immediately.

### From theory to code

```
remaining_tokens[r] -= 1   for every active request r, at each decode step t
active = (active - finished) + admitted_from_queue,  |active| <= max_batch_size
```

### Constraints

- Requests are given as `(arrival_step, request_id, n_tokens_needed)`.
- At each step: decrement remaining tokens for every active request by 1, evict any that reach 0, then admit from the FIFO wait queue (among requests that have arrived by this step) to refill up to `max_batch_size`.
- Simulation ends when every request has been fully generated.
- Return, per request, the step at which it was admitted and the step at which it finished.

### Hints

<details>
<summary>Hint: Evict first, then admit for the next step</summary>

At the end of each step, evict the requests that reached 0 tokens, and only then admit from the queue. The freed slot is filled in time for the NEXT step, so a request that finishes at step `t` is replaced by one that is admitted at step `t + 1`, not one step later than that. Preserve arrival order for the waiting queue (FIFO) when deciding which queued request gets an opening slot first.

</details>

## Theory

### The simple version

A restaurant seats a new party the moment a table becomes free. It does not wait until every table in the current seating round is empty. Static batching is the second approach: it waits for the whole group to finish first.

In LLM serving, one "step" is one decode step, which makes one new token for every active request. Requests need different numbers of tokens. A request that needs 500 more tokens should not hold up the slots of the requests that finished long ago.

### The formula

```
each step: remaining[r] -= 1 for r in active
           evict r where remaining[r] == 0
           admit from queue to refill up to max_batch_size
```

Symbols: $\text{remaining}[r]$ is how many tokens request $r$ still needs. "Evict" means removing a finished request from the active batch. "Admit" means moving a waiting request into the active batch. The batch never holds more than max_batch_size requests.

### Worked example

Set max_batch_size = 2. Three requests all arrive at step 0: A needs 3 tokens, B needs 1 token, and C needs 2 tokens.

Continuous batching:

- Step 0: A and B run. B makes its only token, so B leaves at step 0. Its slot opens, and C enters at step 1.
- Steps 1 and 2: A and C run. A and C both finish at step 2.
- Total: 3 steps. C finishes at step 2.

Static batching, where a batch runs until its longest request is done:

- Steps 0, 1, and 2: A and B run as one batch. B finishes at step 0, but its slot sits idle for steps 1 and 2.
- Steps 3 and 4: C runs alone. C finishes at step 4.
- Total: 5 steps.

The simulation code gives the continuous result: admitted at steps A 0, B 0, C 1, and finished at steps B 0, A 2, C 2, with total_steps = 3. The same workload takes 5 steps under static batching, and C waits twice as long to finish.

### How this is used in practice

This is discrete-event scheduling over plain Python state, dicts and lists of integers. There is no tensor computation to port. The same scheduler sits in front of whichever framework runs the actual per-step forward pass.

### Common mistakes

- **Freeing a slot one step late.** The code evicts finished requests before it admits new ones. The freed slot is used at the very next step, not after the whole batch ends.
- **Breaking FIFO order.** When several requests wait, the one that arrived first gets the free slot first.
- **Admitting a request before it arrives.** A request only counts once its arrival step has passed.
- **Expecting a faster single request.** A request still needs the same number of tokens. Continuous batching shortens the waiting time for each request. It does not make the request's own steps shorter.
- **Assuming it always helps by the same amount.** If every request needs the same number of tokens, static and continuous batching finish at the same time. The gain comes from differences in length between requests.

### Where this shows up in real systems

vLLM and Text Generation Inference (TGI) schedule requests this way at every decode step. The Orca paper introduced iteration-level scheduling, which is the same idea at the level of single generation steps. The PagedAttention paper describes vLLM, a system that uses this kind of scheduling together with efficient KV cache memory.

### Sources

- [Orca: A Distributed Serving System for Transformer-Based Generative Models](https://www.usenix.org/conference/osdi22/presentation/yu)
- [Efficient Memory Management for LLM Serving with PagedAttention](https://arxiv.org/abs/2309.06180)

## Explanation

Running eviction (removing requests whose `remaining_tokens` just hit 0) before the next call to admission logic guarantees a freed slot is visible to admission before the very next decode step, exactly the iteration-level granularity that distinguishes continuous batching from static batching, where slots only reopen once the whole batch completes. This is why continuous batching's throughput advantage grows with generation-length VARIANCE across requests: if every request needed exactly the same number of tokens, static and continuous batching would perform identically (no stragglers to route around), but real workloads have generation lengths varying by 10x or more, which is exactly the gap continuous batching closes.
