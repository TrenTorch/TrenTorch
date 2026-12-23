# Training, Decoding and LLM Engineering

## Training and measuring a language model

Training repeats one loop: forward pass, next-token cross-entropy loss, gradient, weight update. The basic exercises train only the output head and treat the block outputs as fixed features. This is linear probing, and it isolates the training machinery.

A raw loss of 2.3 is hard to judge. **Perplexity** is $e^{\text{loss}}$. A uniform guess over a vocabulary of 50,000 has loss $\ln 50{,}000$, so its perplexity is exactly 50,000. A loss of 2.3 gives perplexity $e^{2.3} = 9.97$, which means the model acts as if it were choosing among about 10 equally likely words.

_Practice:_ [Training loop for next-token prediction](problem:txf-lm-training-loop)

_Practice:_ [Perplexity](problem:txf-lm-perplexity)

## Choosing the next token

**Greedy decoding** takes the highest-scoring token at each step. It is deterministic and can miss a better overall sequence. **Temperature** divides the logits by $T$ before softmax. For logits $(2, 1, 0)$, $T = 1$ gives probabilities $(0.6652, 0.2447, 0.0900)$. With $T = 0.5$ they become $(0.8668, 0.1173, 0.0159)$. Low temperature acts like greedy decoding. **Top-k** keeps only the $k$ best tokens before sampling. Setting $k = 1$ recovers greedy decoding.

**Beam search** keeps several partial sequences alive and ranks them by total log-probability. Suppose the first token is $A$ with probability 0.6 or $B$ with probability 0.4. After $A$, the best next token has probability 0.5, so the path $A\,C$ scores $0.6 \times 0.5 = 0.30$. After $B$, the next token has probability 0.9, so $B\,E$ scores $0.4 \times 0.9 = 0.36$. Greedy decoding misses $B\,E$, and beam search with width 2 finds it. Beam width 1 is greedy decoding.

_Practice:_ [Greedy decoding / generation](problem:txf-lm-greedy-decoding)

_Practice:_ [Stretch: temperature + top-k sampling](problem:txf-lm-temperature-topk-sampling)

_Practice:_ [Beam search decoding](problem:txf-lm-beam-search-decoding)

## Cleaning and mixing data

Web corpora contain many near-duplicates, and training on repeats makes a model memorize them. **Deduplication** removes documents whose overlap with a kept document is too high. The Jaccard similarity is $|A \cap B| / |A \cup B|$. For $A = \{a, b, c, d\}$ and $B = \{a, b, c, e\}$, it is $3/5 = 0.6$.

**Contamination** checking applies the same overlap test across a boundary. Any training document that shares an $n$-gram with the evaluation set is removed, so benchmark scores are not inflated.

**Sequence packing** joins short examples end to end before cutting them into full windows. Three examples of lengths 3, 2 and 4, with a window of 5, need 2 windows with 1 pad token. Unpacked, they need 3 windows with 6 pad tokens. Packing must also block attention across document boundaries, or the model learns from context that will never exist at inference.

Mixing sources of different sizes uses **temperature sampling**. Each source of size $n_i$ gets weight proportional to $n_i^{1/T}$. For sizes $10^9$, $10^7$ and $10^5$, $T = 1$ gives $(0.9900, 0.0099, 0.0001)$. With $T = 2$ the weights become $(0.9009, 0.0901, 0.0090)$, so small sources get a larger share.

_Practice:_ [Deduplication](problem:txf-llmeng-deduplication)

_Practice:_ [Data filtering and contamination](problem:txf-llmeng-data-filtering-contamination)

_Practice:_ [Sequence packing](problem:txf-llmeng-sequence-packing)

_Practice:_ [Data Mixture Temperature](problem:lm-temperature-data-mixtures)

## Scaling: how big, how much data

Training compute is about $C \approx 6ND$, for $N$ parameters and $D$ tokens. The factor 6 is 2 operations per parameter per token forward and 4 backward. Counting parameters for a decoder-only model is $N = L(4d^2 + 2 d\, d_{\text{ff}}) + Vd$. For GPT-2 small, with $L = 12$, $d = 768$, $d_{\text{ff}} = 3072$ and $V = 50{,}257$, this gives $123.5$ million, matching the published 124 million.

Chinchilla found that, for a fixed budget, model size and data should grow together. With $N = D$, the budget $C = 6N^2$ gives $N = \sqrt{C/6}$. A budget of $6 \times 10^{18}$ gives $N = D = 10^9$. Doubling the budget multiplies both by $\sqrt{2} \approx 1.41$. Chinchilla itself, with 70B parameters on 1.4T tokens, is about $6 \times 70\text{B} \times 1.4\text{T} = 5.9 \times 10^{23}$ FLOPs by the $6ND$ estimate.

An **IsoFLOP** curve fixes the budget and varies model size. Its minimum gives the best size for that budget. Fitting a line through the minima on log-log axes predicts the optimum for larger budgets. The fitted exponent is near 0.5.

The **critical batch size** marks where bigger batches stop helping. Steps behave roughly like $S(B) = S_{\min}(1 + B_{\text{crit}}/B)$. With $B_{\text{crit}} = 1000$, a batch of 100 needs 11 times the minimum step count, a batch of 1000 needs 2 times, and a batch of 10,000 needs only 1.1 times.

_Practice:_ [Parameter & FLOP Counting](problem:lm-parameter-and-flop-counting)

_Practice:_ [Chinchilla-style scaling laws](problem:txf-llmeng-chinchilla-scaling-laws)

_Practice:_ [Compute-Optimal Scaling Fits](problem:lm-isoflop-scaling-fit)

_Practice:_ [Critical Batch Size & Gradient Noise](problem:lm-critical-batch-size)

## Memory and keeping a run alive

Mixed-precision Adam needs 16 bytes per parameter: bf16 weights and gradients, plus fp32 master weights and two fp32 moments. A 7-billion-parameter model needs 112 GB before activations. **ZeRO** shards this state across $n$ GPUs. At stage 3 with $n = 8$, each GPU holds $16/8 = 2$ bytes per parameter, or 14 GB for 7B.

**Gradient accumulation** simulates a large batch with small ones. Divide each micro-batch loss by the number of micro-batches and call backward on each. The summed gradient equals the full-batch gradient when the micro-batches are equal in size. Summing instead of averaging silently changes the step size.

A run can crash, so you **resume from a checkpoint**. Save the optimizer state too. Restoring only the weights restarts Adam's moments from zero, and the trajectory changes. A **loss curve** monitor flags a spike when a loss exceeds a set multiple of the recent average. For losses $(2.0, 2.0, 2.1, 2.0, 4.5)$ with window 3 and ratio 1.5, the baseline is 2.0333 and the threshold is 3.05, so the final 4.5 is flagged.

The **warmup-stable-decay** schedule warms up linearly, holds the peak, and decays only at the end. With $T = 100$, warmup 10, decay from 80 and a final ratio of 0.1, the learning rate is 0.6 at step 5, 1.0 at step 50 and 0.55 at step 90.

_Practice:_ [Training Memory & ZeRO](problem:lm-training-memory-accounting)

_Practice:_ [Gradient accumulation](problem:txf-llmeng-gradient-accumulation)

_Practice:_ [Resume-from-checkpoint](problem:txf-llmeng-resume-from-checkpoint)

_Practice:_ [Reading a loss curve](problem:txf-llmeng-reading-loss-curves)

_Practice:_ [Warmup-Stable-Decay Schedule](problem:lm-warmup-stable-decay-schedule)

## Architectures for speed and capacity

A **mixture of experts** layer holds many feed-forward experts and routes each token to its top-$k$. Mixtral uses 8 experts with $k = 2$, so each token uses a quarter of the expert parameters. Total parameters grow without growing the compute per token.

**Speculative decoding** lets a small draft model propose several tokens. The large model checks all of them in one forward pass. It keeps the longest prefix it agrees with and corrects the first mismatch. The output matches what the large model would have generated alone, but it needs fewer large-model passes.

The **capstone** wires these pieces into a tiny character-level language model that tokenizes, embeds, runs blocks, trains the output head and generates text.

_Practice:_ [Mixture of Experts](problem:txf-llmeng-mixture-of-experts)

_Practice:_ [Speculative decoding](problem:txf-llmeng-speculative-decoding)

_Practice:_ [Capstone: tiny end-to-end LLM](problem:txf-llmeng-capstone-tiny-llm)

## Common mistakes

- **Treating perplexity as a percentage.** It is $e^{\text{loss}}$, an effective number of choices. Compare it only across the same tokenizer.
- **Assuming greedy is optimal.** Beam search and sampling can find better sequences. Choose the decoder for the task.
- **Forgetting to save optimizer state.** Restoring only weights changes the training trajectory. Save and restore Adam's moments and step count.
- **Scaling data and parameters separately.** Chinchilla scaling grows them together, so doubling compute multiplies each by about 1.41.
- **Accumulating gradients by sum.** Divide each micro-batch loss by the number of micro-batches so the step size does not change.
- **Padding packed sequences without masks.** Packed examples must not attend across document boundaries.

## Check yourself

1. What is the perplexity of a model with loss $\ln 50{,}000$, and what does it mean?
2. Why does beam search find $B\,E$ while greedy decoding does not?
3. Why does the temperature 2 mixture give small sources a larger share than temperature 1?
4. For $N = D$ and $C = 6 \times 10^{18}$, what is $N$, and what happens when $C$ doubles?
5. Why does restoring only the model weights from a checkpoint change training?
6. In the WSD example, why is the learning rate 0.55 at step 90?

<details class="answers">
<summary>Show answers</summary>

1. The perplexity is $e^{\ln 50{,}000} = 50{,}000$. The model acts as if it chooses uniformly among 50,000 words.
2. Greedy picks $A$ first, because 0.6 beats 0.4, then gets only 0.30 total. Beam search keeps $B$ alive, and its total of 0.36 is higher.
3. Raising sizes to the power $1/2$ compresses the gaps between them, so the small sources get a larger share of the total.
4. $N = \sqrt{C/6} = 10^9$. Doubling $C$ multiplies $N$ and $D$ by $\sqrt{2} \approx 1.41$.
5. Adam's moments and step count are reset, so the next updates differ from the uninterrupted run.
6. Step 90 is in the decay phase. The fraction $p = (90 - 80)/(100 - 80) = 0.5$, so the rate is $1 - 0.5 \times 0.9 = 0.55$.

</details>
