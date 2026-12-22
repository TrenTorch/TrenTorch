---
name: inf-batch-chunked-prefill
title: 'Simulate Chunked Prefill Scheduling'
tags: [inference, chunked-prefill, scheduling, serving]
difficulty: Advanced
---

## Statement

### The problem, from first principles

A long prompt's prefill run in one shot can take far longer than a single decode step for other concurrently running requests; those requests effectively stall until the huge prefill finishes, spiking their inter-token latency. Simulate chunked prefill scheduling: a long prompt's prefill is split into fixed-size chunks and interleaved with ongoing decode steps for other requests, instead of running the entire prefill in one uninterrupted burst.

### From theory to code

```
budget_left = token_budget - n_active_decode_requests    -- 1 token-unit per active decode request
chunk_size = min(budget_left, tokens_left_in_prefill)      -- spent on the next prefill request in FIFO order
```

### Constraints

- Requests are given as `(arrival_step, request_id, prefill_tokens)`, after finishing prefill each produces exactly `n_decode_tokens_each` output tokens (a shared constant across all requests) before completing.
- Every step: 1 token-unit budget goes to each already-decoding request; remaining budget is spent, in FIFO arrival order among prefill-phase requests, up to `chunk_size` tokens each.
- A request whose prefill finishes this step starts decoding from the NEXT step onward.
- Return, per request, the step its prefill finished and the step it fully completed.

### Hints

<details>
<summary>Hint: Reserve decode budget first, every step</summary>

Reserve exactly 1 token-unit of budget per currently active decode-phase request BEFORE touching any prefill chunk, every single step. Once a prefill request's remaining tokens hit 0, it transitions to a decode-phase request starting the NEXT step (it does not get a decode token in the same step its prefill finishes).

</details>

## Theory

### The simple version

Picture a print shop with one printer. Small jobs always get their page first. Whatever capacity is left goes to one big print job, a few pages at a time, so the big job does not block every small job until it is finished.

In LLM serving, the small jobs are decode steps. Each running request needs one token of work per step. The big job is the prefill of a long prompt. Chunked prefill splits that big job into pieces, so other requests keep getting their next token on time.

### The formula

Each step follows the same three lines:

```
each step: budget = token_budget
           budget -= 1 per active decode request (always first)
           spend remaining budget on prefill chunks, FIFO order
```

A prefill chunk has size `min(budget_left, prefill_tokens_left)`. `budget_left` is the step budget that is still unspent. `prefill_tokens_left` is how much of the prompt has not been processed yet. A request whose prefill ends in this step starts decoding on the next step, not this one.

This is the same fairness idea as `[04-simulate-continuous-batching]`, applied to the split between prefill work and decode work. Decode work is reserved first, so it can never be starved.

### Worked example

The budget is 3 tokens per step. Request A arrives at step 0 with a 5-token prompt. Request B arrives at step 1 with a 2-token prompt. Each request then needs 2 decode tokens.

- **Step 0.** A has 5 prompt tokens left. Nothing is decoding. Budget 3, so A takes `min(3, 5) = 3` and has `5 - 3 = 2` left.
- **Step 1.** B arrives with 2 prompt tokens left. Nothing is decoding yet. Budget 3, so A takes `min(3, 2) = 2` and has `2 - 2 = 0` left. A's prefill ends at step 1. The budget left is `3 - 2 = 1`, so B takes `min(1, 2) = 1` and has 1 left.
- **Step 2.** A decodes its first token, which uses 1 of the 3 units. That leaves `3 - 1 = 2` for prefill. B takes `min(2, 1) = 1` and has 0 left, so B's prefill ends at step 2.
- **Step 3.** A and B each decode one token, which uses 2 of the 3 units. The last unit is left over because nothing is waiting for prefill. A finishes with its second token. B has one decode token left.
- **Step 4.** B decodes its second token and finishes.

The result is prefill done at steps 1 and 2 for A and B, and completion at steps 3 and 4. The solution code returns the same values.

### Common mistakes

- **Spending the whole budget on prefill first.** That makes the decoding requests wait, which is exactly the stall that chunking is meant to prevent.
- **Letting a request decode in the step its prefill ends.** It starts decoding on the next step.
- **Forgetting that the budget resets every step.** Each step starts again from `token_budget`.
- **Assuming chunking changes the total work.** It only moves the work in time. The total number of prefill tokens is the same as one big prefill.

### How PyTorch actually implements this

The scheduler here is plain Python counters, with no tensor math. A real serving stack makes the same budget decision each step, packs the chosen tokens into one batch, and lets PyTorch or a kernel library do the matrix math on that batch.

### Where this shows up in real systems

SARATHI puts decode tokens into the same batch as prefill chunks. Orca schedules work one generation step at a time, so requests can join and leave a running batch. DistServe runs prefill and decode on different GPUs.

### Sources

- [SARATHI: Efficient LLM Inference by Piggybacking Decodes with Chunked Prefills](https://arxiv.org/abs/2308.16369)
- [Orca: A Distributed Serving System for Transformer-Based Generative Models](https://www.usenix.org/conference/osdi22/presentation/yu)
- [DistServe: Disaggregating Prefill and Decoding](https://arxiv.org/abs/2401.09670)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

Deducting 1 token-unit of budget for every active decode-phase request BEFORE touching the prefill queue guarantees decode requests are never starved, matching the requirement that they always get priority; a request only moves from the prefill set into the decode set after its chunked prefill total reaches exactly 0, which, because chunks are additive and FIFO-ordered, reproduces the same total prefill token count as an unchunked prefill, just spread across more steps. This additivity is what makes chunked prefill a pure scheduling change rather than an approximation: the total compute done is identical to running the prefill in one shot, only its TIMING relative to other requests' decode steps changes.
