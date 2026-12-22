---
name: inf-kv-prefix-cache
title: 'Prefix Cache Lookup and Reuse'
tags: [inference, kv-cache, prefix-caching, serving]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Many real workloads repeatedly send requests that share a long common prefix, a system prompt, a few-shot template, a long document being asked multiple questions about. Recomputing that shared prefix's KV cache from scratch every request wastes both compute and time-to-first-token. Implement automatic prefix caching: given a store of previously computed KV-cache blocks keyed by the hash of the token sequence they represent, find the longest matching prefix of a new request's tokens already in the store, and report how many tokens (and blocks) of prefill computation can be skipped by reusing it.

### From theory to code

```
hash_i = H(hash_{i-1}, block_i)   with hash_{-1} = SEED   -- chained hash per block
reused_tokens = block_size * (number of leading blocks whose chained hash is a cache hit)
```

### Constraints

- Tokens are grouped into non-overlapping blocks of `block_size` (a trailing partial block never counts as reusable and is not added to the store as a partial hash).
- Use a hash chained across blocks so a match at block `i` requires every earlier block to also match.
- Report the number of tokens/blocks reused from the cache and the exact token ids that still need prefilling.
- After processing, insert the new request's full block hashes into the store for future reuse.

### Hints

<details>
<summary>Hint: Chaining is what makes it a prefix match</summary>

Chain the hash across blocks (`hash_i` depends on `hash_{i-1}`) so a match at block `i` can only happen if every earlier block matched too; this is what makes it a genuine PREFIX match rather than a coincidental match of an isolated block deeper in the sequence.

</details>

<details>
<summary>Hint: Stop at the first miss</summary>

Stop walking forward at the first block whose chained hash is not already in the store; every block after a miss must be treated as new regardless of its own content, since the chaining means a later "match" would be coincidental, not a genuine shared prefix.

</details>

## Theory

### The simple version

Many requests start the same way. A chatbot sends the same system prompt with every user message. Many questions are asked about the same long document. The KV cache for that shared start is the same every time, so a server can save it and reuse it. That saves compute and makes the first word of the answer appear sooner.

The hard part is knowing when a saved piece really matches. Two requests can contain the same paragraph after different opening text. The saved cache for that paragraph is only valid if everything before it also matches. Think of two students who begin their essays with the same paragraph. They can share that paragraph's grading. A matching paragraph later in one essay does not help if the text before it differs.
### The formula

Tokens are split into whole blocks of `block_size` tokens. A trailing partial block is never stored or reused. For each block, a fingerprint is computed. $H$ is a hash function, which turns its input into a short fingerprint. Each fingerprint depends on the fingerprint before it, so the chain starts from a fixed value called $\text{SEED}$.

$$
\text{hash}_i = H(\text{hash}_{i-1}, \text{block}_i), \qquad \text{hash}_{-1} = \text{SEED}
$$

Because of the chain, a fingerprint can only match a stored one if every block before it matched too. The lookup walks forward through the blocks and counts the matches. It stops at the first block whose fingerprint is not in the store.

$$
\text{reused\_tokens} = \text{block\_size} \cdot \text{matched\_blocks}
$$

Everything before the first miss can reuse its saved cache. Only the rest needs prefill, which is the step that computes the cache from scratch. After the request is served, its own fingerprints are added to the store for future requests.

### Worked example

Block size 2. The store already holds the chain for the tokens [1, 2, 3, 4]. That is two blocks, [1, 2] and [3, 4].

New request: [1, 2, 3, 4, 5, 6]. It splits into three whole blocks: [1, 2], [3, 4], [5, 6].
- Block 0, [1, 2]: its fingerprint is in the store. Hit. Matched blocks: 1.
- Block 1, [3, 4]: its chained fingerprint matches the stored chain. Hit. Matched blocks: 2.
- Block 2, [5, 6]: not in the store. Miss. Stop.

So `matched_blocks = 2`, and `reused_tokens = 2 * 2 = 4`. The tokens still to prefill are the ones after the reused part: [5, 6]. Check: 6 total tokens minus 4 reused leaves 2 to prefill.

Second request: [1, 2, 9, 9]. Block [1, 2] hits, and block [9, 9] misses. Only 2 tokens are reused, and [9, 9] is prefilled. If [9, 9] were stored elsewhere after some other prefix, it still would not count here, because its fingerprint depends on the [1, 2] before it.

### How PyTorch actually implements this

This is bookkeeping on Python lists and sets, not tensor math. vLLM's automatic prefix caching uses a similar chained-block scheme.

This lesson uses SHA-256 from `hashlib`, written as a hex string. It gives the same value in every run and on every machine, so a store that is saved and loaded later still matches. Python's built-in `hash` does not: it changes from one run to the next, which would make a saved store useless. The store this function returns is a list of those strings, so it can be passed straight back in as the `cache_store` of the next request.

### Common mistakes

- Matching blocks on their own. A block with the same tokens deep in a prompt is not a prefix match.
- Continuing after the first miss. Blocks after a miss cannot be reused, even if their own tokens match.
- Counting the trailing partial block. It has no full fingerprint and is never reused.
- Forgetting to store the new fingerprints. Later requests then get no benefit.
- Relying on Python's `hash` across runs. Its string values change between runs, so a saved store never matches again. Use a fixed hash such as SHA-256.

### Where this shows up in real systems

Shared system prompts and long documents asked many questions are the common cases.

### Sources

- [SGLang: Efficient Execution of Structured Language Model Programs](https://arxiv.org/abs/2312.07104)
- [Efficient Memory Management for LLM Serving with PagedAttention](https://arxiv.org/abs/2309.06180)

## Explanation

Because each block's hash is computed from `(previous_hash, this_block)`, a hit at block index `i` is only possible if the identical chain of blocks `0..i` occurred in some earlier request, an isolated identical block deeper in the sequence cannot produce a false hit, which is exactly the difference between prefix matching and plain block deduplication. This chaining property is what lets `[04-paged-attention-block-allocation]`'s physical blocks be safely shared between two sequences with a common prefix: because a hash match guarantees the entire prefix leading to it is identical, the underlying KV values are guaranteed byte-identical too, so reusing the physical block (rather than recomputing it) never changes the model's output.
