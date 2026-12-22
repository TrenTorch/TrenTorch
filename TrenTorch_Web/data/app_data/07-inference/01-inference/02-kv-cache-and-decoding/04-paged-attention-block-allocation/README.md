---
name: inf-kv-paged-attention
title: 'PagedAttention Block Allocation (as used in vLLM)'
tags: [inference, kv-cache, paged-attention, memory-management]
difficulty: Advanced
---

## Statement

### The problem, from first principles

Naively, each sequence's KV cache is pre-allocated as one contiguous buffer sized for the maximum sequence length, wasting huge amounts of memory whenever actual generations are shorter than the max, extremely common. PagedAttention (as used in vLLM) borrows the operating-system idea of paged virtual memory: the KV cache is divided into fixed-size physical blocks, and each sequence gets a logical-to-physical block table it appends to as it grows, allocating new physical blocks on demand and freeing them when the sequence finishes.

### From theory to code

```
n_blocks_needed = ceil(L / block_size)     -- L = sequence length so far
used_bytes = (sum of allocated_blocks over live sequences) * bytes_per_block
```

### Constraints

- Process a list of events in order: `('append', seq_id)` adds one token to that sequence (allocating a new block only if the current last block is full or the sequence has none yet), and `('free', seq_id)` releases all of that sequence's blocks back to the free pool.
- Report an out-of-memory condition if an append needs a new block but none are free, stop processing further events at that point.
- Return, after processing all events: each live sequence's logical block table (ordered list of physical block ids) and the number of free blocks remaining.

### Hints

<details>
<summary>Hint: When exactly to allocate</summary>

Only allocate a new physical block when the sequence's current block is full AND it needs to grow further, don't allocate ahead of need. A sequence needs a fresh block exactly when its token count is an exact multiple of `block_size` (its current last block just filled up, or it has none yet).

</details>

<details>
<summary>Hint: A simple free list is enough</summary>

Track a free list (e.g. a list of unused block ids). Popping/pushing from it is all "allocate"/"free" really do; no more complex data structure is needed for this simplified version.

</details>

## Theory

### The simple version

A language model's KV cache holds the keys and values of every token so far. The simplest server reserves one large block of GPU memory for each request, sized for the longest answer the model might write. Most answers are much shorter than that limit, so much of the reserved memory sits empty.

PagedAttention fixes this with the same idea an operating system uses for RAM. An operating system gives each program small pages of memory on demand, not one large reserved region. PagedAttention cuts the KV cache into small fixed-size blocks. Each block holds `block_size` tokens. A request gets a new block only when its last block is full. It keeps a block table, which is a list saying which physical block holds each stretch of its tokens. When the request finishes, its blocks go back to a free pool.

### The formula

Let `L` be the number of tokens stored so far. The symbol $\lceil x \rceil$ means x rounded up to the next whole number. So the number of blocks needed is:

$$
n_{\text{blocks\_needed}}(L) = \left\lceil \frac{L}{\text{block\_size}} \right\rceil
$$

A new block is taken from the free pool exactly when the number of tokens already stored is a multiple of the block size. The check uses the count before the new token is added. This includes the very first token, when there is no block yet (the count is 0).

$$
\text{current\_token\_count} \bmod \text{block\_size} = 0 \implies \text{take one new block}
$$

Blocks are taken one at a time, only when needed. So memory tracks the real length of each answer, not the longest answer the server allows. A block freed by a finished request can serve a new request at once.
### Worked example

Block size 4 tokens. The pool has 8 blocks, with ids 0 to 7. One request adds 9 tokens, one at a time.

| Tokens stored before this add | Multiple of 4? | What happens | Block table |
|---|---|---|---|
| 0 | yes | take block 0 | [0] |
| 1, 2, 3 | no | write into block 0 | [0] |
| 4 | yes | take block 1 | [0, 1] |
| 5, 6, 7 | no | write into block 1 | [0, 1] |
| 8 | yes | take block 2 | [0, 1, 2] |

After 9 tokens the request holds $\lceil 9 / 4 \rceil = \lceil 2.25 \rceil = 3$ blocks. The pool has $8 - 3 = 5$ free blocks. If the request then finishes, all three blocks return to the pool, and all 8 blocks are free again.

If the pool had only 2 blocks, the 9th token would need a third block. None is free, so the lesson code reports an out-of-memory error at that event and stops.

### How PyTorch actually implements this

This is a memory-management simulation over Python lists and dictionaries. It has no tensor math, so there is nothing to port to PyTorch. A real vLLM-style server uses the same bookkeeping to index into one large `torch.Tensor` that holds the KV cache pool, instead of a Python list. The block table logic does not depend on the framework.

### Common mistakes

- Allocating ahead of need. Taking a block before the last one is full wastes memory and defeats the purpose.
- Checking after the count goes up. The test is `n % block_size == 0` on the count before the add. Testing the count after the add gives the wrong moment.
- Forgetting to free. A finished request must return its blocks, or the pool slowly runs dry.

### Where this shows up in real systems

vLLM uses this paged design for its KV cache. The main gain is less wasted memory, so more requests can share one GPU at the same time.

### Sources

- [Efficient Memory Management for LLM Serving with PagedAttention](https://arxiv.org/abs/2309.06180)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

A sequence only ever needs a fresh block exactly when its token count is an exact multiple of `block_size` (its current last block just filled up, or it has none yet), checking `n % block_size == 0` before incrementing `n` captures precisely that moment, so blocks are allocated lazily one at a time rather than reserved up front. This lazy-allocation property is exactly what makes PagedAttention's memory usage track actual generation length instead of a worst-case maximum: a sequence that finishes after 5 tokens with `block_size=16` only ever holds 1 block, never the many blocks a naive pre-allocation scheme sized for the maximum possible length would have reserved.
