# KV Cache and Decoding

## How big is the KV cache

Every layer stores one key and one value vector per KV head per token:

$$\text{bytes per token} = 2 \cdot L \cdot H_{kv} \cdot d_{\text{head}} \cdot b$$

$$\text{total bytes} = B \cdot S \cdot \text{bytes per token}$$

with $b$ bytes per element, $B$ sequences and $S$ tokens each.

| Model       | $L$ | $H_{kv}$ | $d_{\text{head}}$ | FP16 per token | At 128k tokens |
| ----------- | --- | -------- | ----------------- | -------------- | -------------- |
| Llama 3 8B  | 32  | 8        | 128               | 128 KiB        | 16 GiB         |
| Llama 3 70B | 80  | 8        | 128               | 320 KiB        | 40 GiB         |

One long 70B conversation costs 40 GiB, half an H100, before counting any weights. `n_heads` in a model card is the **query** head count. The cache uses `num_key_value_heads`, and confusing the two overestimates by 4× or 8×.

::viz kvcache | KV memory across real model shapes

_Practice:_ [KV Cache Memory Footprint](problem:inf-kv-memory-footprint)

## RoPE at a single decode step

Attention on its own ignores order. **Rotary Position Embeddings** encode position $m$ by rotating each pair of dimensions $(2i, 2i+1)$ of $q$ and $k$ by the angle $m\theta_i$, with $\theta_i = 10000^{-2i/d}$:

$$\begin{pmatrix} x'_{2i} \\ x'_{2i+1} \end{pmatrix} = \begin{pmatrix} \cos m\theta_i & -\sin m\theta_i \\ \sin m\theta_i & \cos m\theta_i \end{pmatrix} \begin{pmatrix} x_{2i} \\ x_{2i+1} \end{pmatrix}$$

Why rotation: write $R_m$ for the whole block-diagonal matrix. Rotations satisfy $R_m^\top R_n = R_{n-m}$, so

$$(R_m q)^\top (R_n k) = q^\top R_{n-m}\, k$$

The score depends only on the **distance** $n-m$, although each side was rotated using only its own absolute position. That is what makes it fit a cache: a key is rotated once, when written, and never touched again.

The early pairs rotate quickly and separate neighbouring tokens. The late pairs rotate very slowly and carry coarse position. A rotation also preserves length, so RoPE changes directions and never magnitudes.

The decode-time bug to watch for is the offset. The new token at step $t$ after a prompt of $P$ tokens has position $P + t$, not 0 and not $t$. Nothing crashes if you get it wrong. The text just degrades.

Libraries disagree on which dimensions form a pair. This chapter and its exercise pair neighbours $(0,1), (2,3)$. Hugging Face Llama pairs dimension $i$ with $i + d/2$. Each is self-consistent, but weights converted between them must be permuted.

_Practice:_ [RoPE at a Single Decode Step](problem:inf-kv-rope-decoding)

## Prefill then incremental decode

Under a causal mask the keys and values of position $i$ depend only on tokens $0 \dots i$. Appending a token cannot change them, so caching is exact: the same numbers you would have recomputed.

::figure kv-growth | Each decode step adds one column and reads all of them.

```python
# prefill: all prompt positions at once
K_cache, V_cache = X_prompt @ W_K, X_prompt @ W_V

# decode: one position
q = x_new @ W_Q
K_cache = np.vstack([K_cache, x_new @ W_K])
V_cache = np.vstack([V_cache, x_new @ W_V])
weights = softmax(K_cache @ q / np.sqrt(d_k))
out = weights @ V_cache
```

No mask appears in the decode step, because the cache holds only the present and the past. Step $t$ now costs $O(t)$ attention work instead of $O(t^2)$, and the projections cost $O(1)$.

`np.vstack` copies the whole cache every step, which is fine for an exercise and wrong for an engine. Engines preallocate blocks and write into the next slot.

_Practice:_ [Autoregressive Decoding with a KV Cache](problem:inf-kv-autoregressive-cache)

## Prefix caching

A thousand requests that begin with the same 2,000-token system prompt produce identical keys and values for those tokens. Prefix caching computes them once.

The cache is split into fixed-size blocks and each block is identified by a **chained** hash, one that covers everything before it:

$$h_k = H(h_{k-1}, \text{tokens in block } k)$$

::figure prefix-cache | The first three blocks are shared. Everything after the first mismatch must be computed.

The chain is required for correctness. A token's key depends on all earlier tokens after layer 0, so the same 16 tokens after a different beginning have different KV tensors. Lookup therefore walks from the start and stops at the first miss.

Only full blocks are cached, so up to `block_size - 1` tokens are recomputed. To benefit, put stable content first: instructions and documents before the user's question, and no timestamp at the top of the system prompt. Where several tenants share a server, caches are often salted per tenant, since response timing can otherwise reveal whether someone else sent the same prefix.

_Practice:_ [Prefix Cache Lookup and Reuse](problem:inf-kv-prefix-cache)

## A worked example: why prefix caching pays

A service gets 1,000 requests, each with the same 2,000-token system prompt and about 100 tokens of its own. Without prefix caching the engine runs prefill on 2,100 tokens per request, which is 2.1 million tokens in total. With it, the shared 2,000 tokens are prefilled once (2,000 tokens, less the last partial block) and each request prefills only its own 100 tokens plus the partial block, about 100,000 to 116,000 tokens in total. That is roughly **18 to 20 times** less prefill work, and the time to first token drops accordingly.

## Common mistakes

- **Using the query head count to size the cache.** The cache uses `num_key_value_heads`.
- **Resetting the position to 0** for each decode step, or forgetting the prompt length. The text degrades without any error.
- **Caching queries.** Only keys and values are reused, because later tokens never need an earlier token's query.
- **Reusing a prefix cache across different models, LoRA adapters or tokenizers.** The keys and values differ.
- **A changing first line.** A timestamp, request ID or user name at the top of the prompt breaks every block after it.

## In real systems

vLLM calls this automatic prefix caching, and SGLang stores prefixes in a radix tree (RadixAttention), which also shares branches of a conversation. Hosted APIs from several providers expose the same idea as prompt caching, usually with cheaper pricing for the cached part. All of them need the stable part of the prompt to come first.

## Check yourself

1. A 32-layer model with 8 KV heads of width 128 at FP16: bytes per token?
2. Why can keys be stored after RoPE has been applied?
3. A system prompt starts with the current time to the second. What happens to the prefix cache hit rate?
4. With a 1,000-token prompt and block size 16, how many prompt tokens can be reused at most, if at least one token must still be computed to get logits?

<details class="answers">
<summary>Show answers</summary>

1. $2 \times 32 \times 8 \times 128 \times 2 = 131{,}072$ bytes, or 128 KiB.
2. A key's rotation depends only on its own position, which never changes, and the score depends only on relative distance.
3. It falls to almost zero, because the first block differs on every request.
4. $\lfloor 999/16 \rfloor \times 16 = 992$.

</details>
