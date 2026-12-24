# Long Context: Position Scaling, Sliding Windows and KV Compression

## Two curves that keep growing

A model with a 128,000-token window can read a long book in one request. Serving it is harder than serving a short chat, for two reasons you have already met.

**Attention work grows with the square of the prompt.** In chapter B2 every token scores itself against every earlier token, about $T^2/2$ pairs per layer and head for a prompt of $T$ tokens. Double the prompt and attention work quadruples. The projections and feed-forward layers grow only in step with $T$, so at some length attention takes over.

**KV cache memory grows linearly, and it is read at every step.** Chapter B3 gave the size: $2 \cdot L \cdot H_{kv} \cdot d_{\text{head}} \cdot b$ bytes per token, which is 128 KiB for Llama 3 8B. A decode step reads the whole cache of its sequence, so a longer context slows every later token.

Two more problems are not about speed. A model trained on 8,192 positions has never seen position 100,000, and its output can fall apart there. And a model that accepts 128,000 tokens may not use them all well. This chapter takes the cost, the position problem, the cache problem and the quality problem in turn. It builds on chapters B2, B3 and C1.

## The bill at 128k tokens

Take Llama 3 8B on one H100 (989 TFLOP/s, 3.35 TB/s): 32 layers, 32 query heads, 8 KV heads, head width 128, hidden size 4096, $P = 8.03 \times 10^9$.

### Prefill: when attention overtakes the rest

The weights cost about $2PT$ FLOPs (chapter A3). Attention adds two products per layer, $QK^\top$ and the weighted sum of values. With a causal mask each has about $T^2/2 \times d_{\text{model}}$ multiply-adds, so over all layers

$$\text{attention FLOPs} \approx 2\,T^2\,d_{\text{model}}\,L$$

Set this equal to $2PT$ and the two match at $T = P/(L\,d_{\text{model}}) = 8.03 \times 10^9/(32 \times 4096) \approx 61{,}000$ tokens. Below that the weights dominate. Above it attention does.

| Prompt tokens | Weights (ms at peak) | Attention (ms at peak) | Attention share |
| ------------- | -------------------- | ---------------------- | --------------- |
| 8,192         | 133                  | 18                     | 12%             |
| 32,768        | 532                  | 285                    | 35%             |
| 65,536        | 1,064                | 1,138                  | 52%             |
| 131,072       | 2,128                | 4,554                  | 68%             |

From 8,192 to 131,072 tokens the weight work grows 16 times and the attention work 256 times. At 128k the prefill needs at least 6.7 s on an H100 even at full peak, and 13 s at half of it. FlashAttention (chapter B2) does not change this. It avoids writing the $T \times T$ score matrix to memory, but the forward pass still does the same multiply-adds.

### Decode: the cache is half the traffic

A decode step reads the weights (16.06 GB) plus the sequence's cache, 128 KiB per token:

| Context | Cache read | Step time at 3.35 TB/s | Ceiling, tokens per second |
| ------- | ---------- | ---------------------- | -------------------------- |
| 1,000   | 0.13 GB    | 4.83 ms                | 207                        |
| 8,192   | 1.07 GB    | 5.11 ms                | 196                        |
| 32,768  | 4.29 GB    | 6.08 ms                | 165                        |
| 131,072 | 17.18 GB   | 9.92 ms                | 101                        |

At 128k the cache is 52% of the bytes read. These are bandwidth-only ceilings, as in chapter B5.

### Capacity: how many long sequences fit

One 128k sequence takes 16 GiB. On an 80 GB H100 at 90% use, with 16.06 GB of weights, there is room for 426,788 cache tokens (chapter B3): 3.26 sequences, so **three**. In FP8 it is six. Llama 3 70B on eight H100s (320 KiB per token, 40 GiB per 128k sequence) holds 1.33 million tokens, so **ten**.

Three users is a tiny batch, and batching is what makes decode efficient (chapter B5). That is the economic problem of long context: the GPU is full in memory and idle in arithmetic.

This script reproduces the prefill table and the cache size:

```python
P, L, d_model, kv_heads, d_head = 8.03e9, 32, 4096, 8, 128
peak = 989e12                                   # H100 BF16 FLOP/s

def prefill_seconds(T):
    linear = 2 * P * T                          # weights times tokens
    attn = 2 * T * T * d_model * L              # causal QK^T plus AV, all layers
    return linear / peak, attn / peak

for T in (8_192, 32_768, 131_072):
    lin, att = prefill_seconds(T)
    print(T, round(lin, 2), round(att, 2), f"{att / (lin + att):.0%}")

kv_per_token = 2 * L * kv_heads * d_head * 2    # bytes, BF16
print(kv_per_token * 131_072 / 2**30, "GiB at 128k")
```

It prints `8192 0.13 0.02 12%`, `32768 0.53 0.28 35%`, `131072 2.13 4.55 68%` and `16.0 GiB at 128k`.

## Why a model breaks past its trained length

Chapter B3 introduced RoPE: each pair of dimensions in a query or key is rotated by $m\theta_i$, with position $m$ and $\theta_i = \text{base}^{-2i/d}$. Low pairs turn fast, high pairs slowly, and the score depends only on distance.

A purely relative scheme should work at any length. It does not, because of the slow pairs. For Llama 3 the base is 500,000 and the head width is 128, so there are 64 pairs. The **wavelength** of pair $i$, the tokens needed for one full turn, is $2\pi \cdot 500000^{2i/128}$. Pair 0 turns every 6.3 tokens. Pair 63 turns every 2.56 million tokens.

Count the pairs that finish at least one turn inside an 8,192-token training window:

```python
import numpy as np

d, base, trained = 128, 500_000.0, 8192
theta = base ** (-2 * np.arange(d // 2) / d)        # one angle per token, per pair
wavelength = 2 * np.pi / theta                      # tokens per full turn
turns = trained / wavelength                        # turns seen during training

print("never turned once:", int((turns < 1).sum()), "of", d // 2)
print("turned 32+ times:", int((turns > 32).sum()))
print("in between:", int(((turns >= 1) & (turns <= 32)).sum()))

s = 16                                              # 8,192 -> 131,072
ramp = np.clip((turns - 1) / (32 - 1), 0, 1)        # 0 = interpolate fully, 1 = leave alone
new_theta = (1 - ramp) * theta / s + ramp * theta
print((theta / new_theta).round(2)[[0, 20, 32, 40, 63]])
print(round(0.1 * np.log(s) + 1, 3))
```

The first three lines print `never turned once: 29 of 64`, `turned 32+ times: 19` and `in between: 16`. So 29 pairs never complete a turn in training. Every training position gives them a different angle, so the angle acts like an absolute tag. Past position 8,192 they show angles the network has never seen. The Position Interpolation paper says that extrapolating beyond the trained positions can lead to catastrophically high attention scores. The fast pairs are fine: they turn many times, so every angle was seen, and they are what separates neighbouring tokens.

The last two lines of the script belong to the next sections.

## Position interpolation

The simplest fix squeezes the new range into the old one. To extend 8,192 to 32,768 tokens, use $s = 4$ and give position $m$ the angle of $m/s$. Position 20,000 is treated as 5,000. Every angle is one the model has seen, only on a finer grid. Chen and colleagues showed LLaMA models from 7B to 65B reaching 32,768 tokens with about 1,000 fine-tuning steps or fewer.

The price is resolution. At $s = 16$, pair 0 turns 0.0625 radians per token instead of 1, so neighbours look much closer together than in training. The model must relearn to tell them apart, which is why fine-tuning is needed. The YaRN paper says fine-tunes based on plain interpolation reached a scale of about 8 before outputs degraded. The serving cost is zero: only the angle table changes.

## NTK-aware scaling, YaRN and what Llama 3.1 ships

Squeezing every pair equally hurts the fast pairs, which did not need it, and the slow pairs need it most. The YaRN paper describes two fixes.

**NTK-aware scaling** changes the base instead of the positions: $b' = b \cdot s^{d/(d-2)}$, with $d$ the head width. For Llama 3 at $s = 16$ that is $500000 \times 16^{128/126} = 8.36$ million. The fastest pair is unchanged, the slowest is slowed by exactly $s$, and the pairs between are slowed smoothly. The paper notes that the best base must be found by trial and that some pairs end up slightly extrapolated.

**NTK-by-parts** decides per pair, using the turns $r$ it makes in the training window:

- If $r > \beta$, leave the pair alone.
- If $r < \alpha$, divide its angle by $s$, as in plain interpolation.
- In between, blend linearly.

For Llama models the paper found $\alpha = 1$ and $\beta = 32$ work well. With $s = 16$ on Llama 3 8B the script prints the slowdown per pair: 1.0 for pair 0, 1.46 for pair 20, 11.36 for pair 32, and 16.0 for pairs 40 and 63. The 19 fast pairs are untouched, the 29 slowest fully interpolated, and 16 blended.

**YaRN** is NTK-by-parts plus a constant on the attention logits. The paper scales both query and key by $0.1 \ln s + 1$, so the logits grow by its square. For $s = 16$ that is 1.277, a logit factor of 1.63. The idea is that stretched positions flatten attention and the constant sharpens it again. It is folded into the rotation table, so it costs nothing at run time. YaRN reports extending Llama 2 (4k trained) to 128k with 400 steps at $s = 16$ and 200 more at $s = 32$. Its abstract says this needs 10 times fewer tokens and 2.5 times fewer training steps than earlier methods.

**What Llama 3.1 ships.** The Llama 3 paper raised the RoPE base to 500,000, citing earlier work showing it works up to 32,768 tokens. It then describes long-context pretraining in six stages from 8K to 128K, about 800B tokens. The Hugging Face config of Llama 3.1 8B carries a `rope_scaling` entry (newer Transformers versions call it `rope_parameters`) with type `llama3`, factor 8, `low_freq_factor` 1, `high_freq_factor` 4 and `original_max_position_embeddings` 8192. Hugging Face's code leaves pairs with wavelength below 8192/4 alone, divides the frequency by 8 for wavelengths above 8192, and blends in between. On the 8B shape that leaves 29 pairs unchanged, divides 29 by 8 and blends 6. Note that 8 times 8,192 is 65,536, not 131,072. The scaling is one ingredient and the long-context training does the rest.

::figure rope-slowdown-by-pair | At a scale of 16, position interpolation slows every pair by 16 and NTK-aware scaling slows pair 63 by 16 and pair 0 by 1. YaRN leaves the 19 fastest pairs alone, divides the 29 slowest by 16 and blends the 16 between.

## Sliding windows and sink tokens

Position scaling lets the model accept long inputs. It does not shrink the cache. Another route is to stop attending to everything.

A **sliding window** limits each token to the last $W$ tokens, so the cache is capped at $W$ entries per layer. Mistral 7B uses $W = 4096$ on the same layer and head shapes as Llama 3 8B, so its cache is at most $4096 \times 128$ KiB $= 512$ MiB. The 128k cache on that shape is 16 GiB, 32 times larger. The Mistral paper stores keys and values in a **rolling buffer**: position $i$ goes in slot $i \bmod W$ and overwrites the oldest entry. It also notes that information travels further than $W$ through the layers: after $k$ layers the reach is up to $W \times k$, which for 32 layers is 131,072 tokens, a theoretical attention span of about 131K. It is a bound on where information can come from, not a promise of good retrieval.

A plain window fails sharply. The StreamingLLM paper found that when the first tokens leave the window, quality collapses, though those tokens carry no special meaning. Softmax weights must sum to 1, so a head with nothing useful to attend to still puts its weight somewhere, and models learn to put it on the first tokens, which all later tokens can see. The authors call these **attention sinks**. Their training-free fix keeps the KV of about four initial tokens plus the recent window, and assigns positions by place in the cache rather than in the text. Models then ran stably on streams of up to about 4 million tokens, with up to 22.2 times speed-up over recomputing a sliding window.

The limit is that this is forgetting, not memory. Whatever scrolls out is gone. A windowed model can write fluently forever and still fail to answer a question about a sentence 10,000 tokens back. It suits chat that needs recent turns, not "find the clause in this contract".

## Shrinking the cache: quantization and eviction

If every token must stay, make each token cheaper. Both families below trade quality for memory and bandwidth, and both need testing on your tasks.

### Quantization

Store keys and values in fewer bits, as for weights in chapters B6 and C2. FP8 halves the cache. Smaller formats need per-group scales, which add overhead: with groups of 32 values and a 16-bit scale and offset per group, the cost is $32/32 = 1$ extra bit per value.

| Format             | Effective bits per value | Cache at 128k | Compared with BF16 |
| ------------------ | ------------------------ | ------------- | ------------------ |
| BF16               | 16                       | 16.0 GiB      | 1.0x               |
| FP8                | 8                        | 8.0 GiB       | 2.0x smaller       |
| INT4, group of 32  | 5                        | 5.0 GiB       | 3.2x smaller       |
| 2 bit, group of 32 | 3                        | 3.0 GiB       | 5.3x smaller       |

The group size of 32 is a choice for this example. Larger groups cost less overhead and lose more precision.

The KIVI paper found that the key cache should be quantized per channel (grouped along the hidden dimension) and the value cache per token. That is a finding about how the values are spread, so test it before copying it to another model. With 2-bit storage it reports almost the same quality on Llama, Falcon and Mistral models, 2.6 times less peak memory including weights, and 2.35 to 3.47 times more throughput, since the freed memory allows bigger batches.

On the 8B shape and one H100, an FP8 cache holds 853,577 tokens, 6.5 sequences of 128k instead of 3.3. The decode step at 128k falls from 9.92 ms to 7.36 ms, because the cache read halves. INT4 with groups of 32 gives 10.4 sequences and a 6.40 ms step.

### Eviction

The other family keeps full precision and drops tokens. The H2O paper observed that a small set of tokens contribute most of the attention weight, called them **heavy hitters**, and keeps those plus the recent tokens. Keeping 20% of 128k tokens leaves 3.2 GiB, and 20% in FP8 leaves 1.6 GiB, a tenfold cut.

Eviction is a bet, since you cannot know which tokens a future question needs. A question about a sentence that drew little attention earlier can fail. Scores-based methods also need attention weights, which fast kernels do not normally return (chapter B2).

Both families stack with savings built into the model. Llama 3 already uses grouped-query attention with 8 KV heads instead of 32, a 4 times saving already in the numbers above. Multi-head latent attention (chapter C1) caches one small latent per token, but it changes the attention weights, so the model has to be trained that way. It is not a serving setting you can switch on for an existing Llama checkpoint.

## Prefix caching and chunked prefill at long lengths

### Prefix caching revisited

Chapter B3 showed that a repeated prefix is computed once. At long lengths the stakes rise. A 100,000-token document costs about 4.3 s of prefill at peak on the 8B shape (8.5 s at half of peak). Cached, it costs nothing.

The catch is the size. Its cache is 12.2 GiB, and the H100 here has room for about four such documents. When the cache fills, an older document's blocks are evicted and the next question on it pays the full prefill. Quantized storage stretches the memory. Moving cold blocks to host memory trades GPU space for transfer time: at about 64 GB/s (PCIe Gen 5 x16, nominal), 100,000 tokens take about 0.2 s to bring back against 4 to 9 s to recompute. Some engines can offload cache blocks to host memory, so check whether yours does. Put the stable document first and the question last, and keep the document identical between requests, since one changed token invalidates all blocks after it.

### Chunked prefill

Chapter C3 gave each iteration a token budget $M$: running decoders take one token each and a waiting prompt gets the rest. For a 131,072-token prompt, $M = 2048$ and 32 decoders, that is $\lceil 131072/(2048-32) \rceil = 66$ iterations. With $M = 512$ it is 274 and with $M = 8192$ it is 17.

A chunk's cost is not constant. Chunk $j$ attends to every earlier chunk, so attention work grows with $j$. At peak on the 8B shape, a 2,048-token chunk costs:

| Tokens already in cache | Weights (ms) | Attention (ms) | Iteration (ms) |
| ----------------------- | ------------ | -------------- | -------------- |
| 0                       | 33.3         | 1.1            | 34.4           |
| 32,768                  | 33.3         | 36.7           | 69.9           |
| 65,536                  | 33.3         | 72.3           | 105.5          |
| 129,024                 | 33.3         | 141.2          | 174.4          |

Only the first chunks fit a 50 ms inter-token target. By 32,768 tokens of context an iteration takes 70 ms, and every decoder waits for the whole iteration. A fixed $M$ protects other users at the start of a long prefill and not at the end. With $M = 512$ the last chunk costs 44 ms, and with $M = 8192$ it costs 684 ms, so engines that want a steady ITL shrink the chunk as context grows.

The total is conserved: 64 chunks of 2,048 tokens add to 6.68 s, the same as one pass. Re-reading the weights each iteration adds 4.79 ms times 64, about 0.3 s, small next to 6.7 s. Chunking helps other users. The long request's own first token still takes at least 6.7 s.

## Lost in the middle

Suppose all of this works. Does the model use the 128k tokens? Measurements say not evenly.

The "Lost in the Middle" paper paired a question with about 20 documents (around 4K tokens), one of which held the answer, and moved that document around. Accuracy was highest when it came first or last and dropped in the middle, a U-shaped curve. For GPT-3.5-Turbo, accuracy with the answer in the middle fell below its accuracy with no documents at all (56.1%). Models with longer windows did not use the context better than their short-window versions.

The RULER benchmark tested 17 models that claimed 32K tokens or more and found only about half kept satisfactory performance at 32K. Models pass the plain needle-in-a-haystack test and degrade on harder ones, such as tracing a chain of facts or aggregating many.

So **window size is a capacity, not a promise**. Do not assume that stuffing in everything beats choosing the right few. A 4,000-token prompt costs 69 ms of prefill at peak, 16,000 tokens cost 328 ms (4.7 times more) and 128,000 tokens cost 6.4 s (93 times more), so a retrieval step that picks the best 4,000 tokens may be both cheaper and more accurate. Put key material first or last, repeat the question at the end, and test at your real lengths.

## In real systems

vLLM exposes `--max-model-len` (longest prompt plus output admitted), `--kv-cache-dtype` (for example `fp8`), `--enable-prefix-caching` and `--gpu-memory-utilization`. Its quantized KV cache page says that without calibration all scales are 1.0, and it recommends calibrating with llm-compressor for the best quality. Chunked prefill is on by default in recent versions where possible, with `max_num_batched_tokens` as the per-iteration budget: smaller values favour inter-token latency, larger ones time to first token. Defaults change between releases, so read the docs for yours.

In Hugging Face Transformers, RoPE scaling lives in the model config (as `rope_scaling` in current Llama 3.1 repositories, and as `rope_parameters` in newer library versions), with a `rope_type` of `linear` (position interpolation), `dynamic` (NTK-aware scaling by rescaling the base), `yarn`, `longrope` or `llama3`. It changes only the angle table. Serve a model with the setting it was fine-tuned with, and test short prompts too, since a scaled table shifts attention on every input. llama.cpp sets the context with `-c` (`--ctx-size`), allocates the cache for it at start-up and can store keys and values in lower precision with `--cache-type-k` and `--cache-type-v` (default f16).

## Measuring it yourself

1. **TTFT against prompt length.** Send 1k, 4k, 16k, 32k, 64k and 128k-token prompts one at a time to an idle server. The curve is nearly straight at first, and a rising slope means attention is taking over. Compare with your FLOP estimate to get your efficiency.
2. **Inter-token latency against context.** Decode 200 tokens after prompts of different lengths. Step time should grow like (weights + cache) over bandwidth. Faster growth points at the attention kernel or cache layout.
3. **Cache fill and preemptions under load.** A few long requests can fill the cache, and then everyone waits. Log cache usage, the waiting count and preemptions.
4. **Retrieval at depth.** Hide a fact at 10%, 50% and 90% of the prompt at several lengths. Healthy is flat. A dip in the middle is lost-in-the-middle, and a collapse past some length means the position scaling does not suit that checkpoint.
5. **Rerun the same set after any change** to cache dtype or RoPE settings. Both are silent: nothing crashes, scores drift.

## A back of the envelope recipe

1. **Cache per token:** $2 \cdot L \cdot H_{kv} \cdot d_{\text{head}} \cdot b$, using `num_key_value_heads`.
2. **Concurrent long sequences:** $(0.9 \times \text{memory} - \text{weights}) / (\text{cache per token} \times T)$. Below 4, expect poor batching.
3. **Prefill time:** $(2PT + 2T^2 d_{\text{model}} L)/(\text{peak} \times \text{efficiency})$, with efficiency 0.4 to 0.6 as a first guess.
4. **Decode ceiling for one user:** $\text{bandwidth}/(\text{weights} + \text{cache per token} \times T)$.
5. **Pull levers by risk.** First prefix caching and a tighter `max-model-len`. Then an FP8 cache (test it). Then chunk size tuned to your ITL target. Only then eviction or lower-bit caches, which can change answers.
6. **Scale positions** only if you must go past the trained length. Prefer a checkpoint trained for the length you need.

## Common mistakes

- **Sizing the cache with the query head count.** Llama 3 8B has 32 query heads and 8 KV heads, so 32 gives 64 GiB at 128k instead of 16. Fix: use `num_key_value_heads`.
- **Ignoring the quadratic term.** Prefill as $2PT$ gives 2.1 s at 128k, but the floor is 6.7 s. Fix: add $2T^2 d_{\text{model}} L$.
- **Counting group scales as free.** A 4-bit cache with groups of 32 and a 16-bit scale and offset costs 5 bits, so it saves 3.2 times, not 4. Fix: add the overhead.
- **Treating a sliding window as memory.** Tokens outside it are lost. Fix: use windows for streams, not for questions about early content.
- **Dropping the sink tokens.** Evicting the first tokens breaks the model. Fix: keep about four, and position by cache slot as StreamingLLM does.
- **Changing RoPE scaling without a short-prompt check.** The scaled table shifts attention on every input. Fix: test short and long.
- **Trusting the advertised window.** RULER found models failing well below their claim. Fix: measure on your task at your length.
- **Putting the key document in the middle.** Accuracy dips there. Fix: first or last, and repeat the question at the end.

## Check yourself

1. At what prompt length does causal attention FLOPs equal the weight FLOPs for Llama 3 8B?
2. How many 128k-token sequences fit in the cache of Llama 3 70B on eight H100s (90% memory use, 141.1 GB of weights, 320 KiB per token)?
3. A model trained on 8,192 positions is extended to 32,768 by position interpolation. What is $s$, where does token 20,000 map, and how fast does the fastest RoPE pair (1 radian per token) turn afterwards?
4. What base does NTK-aware scaling give for base 500,000, $s = 4$ and head width 128?
5. Why is a per-pair rule better than dividing every pair by $s$?
6. What is the YaRN logit multiplier for $s = 4$?
7. How large is the cache of a 32,768-token sequence on Llama 3 8B in BF16, and with INT4 in groups of 32 (16-bit scale and offset)?
8. A Mistral-style model has 32 layers, 8 KV heads, head width 128 and a window of 2,048. What is its BF16 cache in MiB, and its theoretical reach?
9. Why does a plain sliding window break when the first tokens leave it, and what does StreamingLLM keep?
10. A 100,000-token prompt is chunked with a budget of 4,096 and 64 running decoders. How many iterations does prefill take, and why is the last longer than the first?

<details class="answers">
<summary>Show answers</summary>

1. $T = P/(L\,d_{\text{model}}) = 8.03 \times 10^9/(32 \times 4096) \approx 61{,}264$ tokens.
2. Free memory is $0.9 \times 640 - 141.1 = 434.9$ GB. At 327,680 bytes per token that is 1.33 million tokens, and divided by 131,072 it is 10.1, so **10** sequences.
3. $s = 32768/8192 = 4$. Token 20,000 maps to $20000/4 = 5{,}000$. The fastest pair turns $1/4 = 0.25$ radian per token.
4. $500000 \times 4^{128/126} = 2.04$ million.
5. Fast pairs already saw every angle they need and carry the order of nearby tokens, so slowing them loses local detail for nothing. Slow pairs never finished a turn in training and must be interpolated. The per-pair rule touches only those.
6. The factor on query and key is $0.1\ln 4 + 1 = 1.139$, so the logits are multiplied by $1.139^2 = 1.296$.
7. BF16: $32768 \times 131072/2^{30} = 4.0$ GiB. INT4 with groups of 32 costs $4 + 32/32 = 5$ bits per value, so $4.0 \times 5/16 = 1.25$ GiB.
8. $2048 \times 131072/2^{20} = 256$ MiB. The theoretical reach is $2048 \times 32 = 65{,}536$ tokens.
9. Softmax weights must sum to 1, so heads dump spare weight on the first tokens as sinks, and removing them changes every later token's attention. StreamingLLM keeps about four initial tokens plus the recent window, and positions by cache slot.
10. $\lceil 100000/(4096-64) \rceil = 25$ iterations. Each chunk attends to everything before it, so later chunks carry more attention work, and every running decoder waits for the longer iteration.

</details>

## Going deeper

- **Chen et al., Extending Context Window of Large Language Models via Positional Interpolation (2023).** The squeeze-the-positions method and the argument that extrapolation is unstable. Extends the position interpolation section.
- **Peng et al., YaRN (2023).** The NTK-aware and NTK-by-parts derivations, the attention temperature and the training recipe. Extends the NTK-aware and YaRN section.
- **Xiao et al., Efficient Streaming Language Models with Attention Sinks (2023).** Why the first tokens matter and how to keep them. Extends the sliding window section.
- **Jiang et al., Mistral 7B (2023).** Sliding window attention, the rolling buffer cache and chunked prefill using the window as chunk size. Extends the sliding window section.
- **Liu et al., KIVI (2024) and Zhang et al., H2O (2023).** Asymmetric low-bit cache quantization and heavy-hitter eviction. Extend the section on shrinking the cache.
- **Liu et al., Lost in the Middle (2023) and Hsieh et al., RULER (2024).** How models use long input and how to test it. Extend the lost-in-the-middle section.
- **Llama Team, The Llama 3 Herd of Models (2024).** The RoPE base change and the staged long-context training. Extends the Llama 3.1 part of the NTK-aware and YaRN section.
- **vLLM documentation, Quantized KV Cache.** Cache dtype options, scales and calibration. Extends the real systems section.
- **Hugging Face Transformers, Rotary embeddings utilities, and the vLLM Optimization and Tuning page.** The RoPE types and parameters, and the chunked prefill budget. Extend the real systems section.
