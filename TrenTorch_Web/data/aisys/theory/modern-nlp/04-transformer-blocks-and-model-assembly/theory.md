# Transformer Blocks and Model Assembly

## Normalizing each position

A deep network's activations can drift to very large or very small scales from layer to layer. That makes training unstable. **Layer normalization** fixes the scale of each position's own feature vector. It subtracts the mean and divides by the standard deviation, across the features of one position only, then applies a learned scale $\gamma$ and shift $\beta$. Because it never looks at other positions or other batch items, it works the same for one token or a thousand.

Take $x = (1, 2, 3, 4)$. The mean is 2.5 and the variance is 1.25. The normalized vector is $(-1.3416, -0.4472, 0.4472, 1.3416)$.

**RMSNorm** drops the mean subtraction and the shift. It divides by the root-mean-square alone. For the same $x$, the root-mean-square is $\sqrt{7.5} = 2.7386$, giving $(0.3651, 0.7303, 1.0954, 1.4606)$. It does one statistic instead of two, and Llama-style models use it.

_Practice:_ [Layer Normalization, forward](problem:txf-block-layer-norm-forward) · [Stretch: RMSNorm](problem:txf-block-rmsnorm)

## The block: residuals, feed-forward and gating

Gradients shrink or blow up when multiplied through many layers. A **residual connection** adds the input back: $\text{output} = x + \text{sublayer}(x)$. The gradient has a path that is only addition, so it passes straight through.

Attention mixes information across positions, but it only forms weighted averages. The **feed-forward sublayer** then runs on each position separately. It expands $d_{\text{model}}$ to a larger $d_{\text{ff}}$, applies GELU, and projects back down. The usual choice is $d_{\text{ff}} = 4\,d_{\text{model}}$. **SwiGLU** replaces this with two projections. One goes through Swish and acts as a gate, and it multiplies the other: $\text{hidden} = \operatorname{Swish}(xW_{\text{gate}}^\top) \cdot (xW_{\text{up}}^\top)$. Modern LLMs use SwiGLU, usually with a smaller $d_{\text{ff}}$, near $8/3\, d_{\text{model}}$, to keep the parameter count similar.

A full block is attention, then a residual; then a feed-forward sublayer, then a residual. A model stacks many blocks. Each block has its own weights.

_Practice:_ [Residual/skip connection](problem:txf-block-residual-connection) · [Feed-forward sublayer](problem:txf-block-feedforward-sublayer) · [Stretch: SwiGLU-gated FFN](problem:txf-block-swiglu-ffn)

_Practice:_ [Assemble one full block](problem:txf-block-assemble-full-block) · [Stack multiple blocks](problem:txf-block-stack-blocks)

## Where the normalization goes

The block above puts the normalization before each sublayer. This is **pre-norm**. The residual then adds to the raw input, so the residual stream is never normalized and grows with depth. The original 2017 design was **post-norm**, which normalizes after the residual add. Post-norm can train unstably in very deep stacks without careful learning-rate warmup. Pre-norm is the modern default.

The same block can be arranged three ways. An **encoder** lets every position see every other position, as in BERT. A **decoder** applies a causal mask, so each position sees only the past, as in GPT. An **encoder-decoder** adds cross-attention, where decoder queries attend to encoder keys and values. Most modern LLMs are decoder-only.

_Practice:_ [Pre-norm vs. post-norm](problem:txf-modern-pre-norm-vs-post-norm) · [Encoder vs. decoder vs. encoder-decoder](problem:txf-modern-encoder-decoder-arrangements)

## Long context is expensive

Attention compares every query with every key. The cost is $2\,L^2\,d_{\text{model}}$ for a sequence of length $L$. The feed-forward cost is $2\,L\,d_{\text{model}}\,d_{\text{ff}}$, which grows only linearly with $L$. The two costs are equal when $L = d_{\text{ff}}$. Beyond that, attention dominates.

Three fixes target this from different sides. **FlashAttention** computes the exact same result but in chunks, so the full $L \times L$ matrix is never stored. It uses an online softmax that keeps a running maximum and sum. Check it with scores $(1, 3)$ processed one at a time. The running maximum changes from 1 to 3, and the correction factor $e^{1-3} = 0.1353$ rescales the first partial sum. The final weights are $(0.1192, 0.8808)$, which match the exact softmax. **Sliding-window attention** limits each query to the last $w$ keys, which reduces the real compute. For $L = 6$ and $w = 3$, the pairs drop from 21 to 15.

**ALiBi** adds a penalty of $-\text{slope}_h \cdot (i - j)$ to the scores instead of changing the vectors. With 4 heads, the slopes are $0.25$, $0.0625$, $0.015625$ and $0.0039$. The penalty grows with distance, and it works on sequences longer than those seen in training. **Attention sinks** are the first few tokens, which attract leftover attention weight. Keeping them visible stops quality from collapsing when a sliding window drops them. **RoPE scaling** extends a model past its trained length by dividing positions by $\text{scale} = \text{target} / \text{trained}$. With a trained length of 100 and a target of 400, position 400 maps to 100, inside the range the model already knows.

_Practice:_ [Attention's quadratic complexity](problem:txf-modern-attention-quadratic-complexity) · [Note: FlashAttention](problem:txf-modern-flash-attention)

_Practice:_ [Sliding-window / local attention](problem:txf-modern-sliding-window-attention) · [ALiBi](problem:txf-modern-alibi)

_Practice:_ [Note: attention sinks](problem:txf-modern-attention-sinks) · [RoPE scaling](problem:txf-modern-rope-scaling)

## From hidden state to next-token logits

The output side turns the final $d_{\text{model}}$ vector into one score, a logit, per vocabulary word. This is the **output projection** $\text{logits} = h\,W_o^\top$, with $W_o$ of shape `(vocab_size, d_model)`. The input embedding table has the same shape, so the two can be **tied**. Tying means using one matrix for both. With a vocabulary of 50,000 and $d_{\text{model}} = 768$, tying saves $50{,}000 \times 768 = 38.4$ million parameters.

Logits grow with $d_{\text{model}}$, so the scores can get too sharp. Dividing by $\sqrt{d_{\text{model}}}$ before softmax corrects this. For $d_{\text{model}} = 512$, a logit of 11.3137 becomes $11.3137 / 22.627 = 0.5$.

Training uses next-token cross-entropy. Logits at positions $0$ to $L-2$ predict tokens at $1$ to $L-1$. A length-5 sequence therefore gives 4 prediction pairs. The full forward pass chains embedding, position information, blocks, and the output projection.

_Practice:_ [Untied embeddings](problem:txf-modern-untied-embeddings) · [Logit scaling](problem:txf-modern-logit-scaling)

_Practice:_ [Output projection to vocab logits](problem:txf-lm-output-projection) · [Weight tying](problem:txf-lm-weight-tying)

_Practice:_ [Next-token Cross-Entropy loss](problem:txf-lm-next-token-cross-entropy) · [Full forward pass](problem:txf-lm-full-forward-pass)

## Common mistakes

- **Normalizing across the batch.** Layer normalization works on one position's features. Batch statistics change with batch size and sequence length.
- **Using `n_heads` for the cache size.** Cache size depends on key-value heads, which can be fewer than query heads.
- **Off-by-one in next-token loss.** Predictions at position $t$ score the token at $t + 1$. Shift logits and targets by one position.
- **Expecting the residual stream to stay unit scale.** In pre-norm it is never normalized, so its scale grows with depth.
- **Assuming FlashAttention cuts compute.** It returns the same result with less memory traffic. Sliding windows are what reduce the work.
- **Forgetting to rescale positions.** With RoPE scaling, a position must be divided by the scale factor before the angle is computed.

## Check yourself

1. Why does layer normalization behave the same for one token and for a thousand?
2. At what sequence length do attention and the feed-forward sublayer cost the same, and why?
3. In the online softmax example, why does the first partial sum get multiplied by $0.1353$?
4. For a trained length of 100 and a target of 400, what is the scale factor and where does position 400 land?
5. How many parameters does tying save with a vocabulary of 50,000 and $d_{\text{model}} = 768$?
6. Why does next-token cross-entropy on a length-5 sequence use only 4 pairs?

<details class="answers">
<summary>Show answers</summary>

1. It normalizes one position's own features, so no other position or batch item enters the statistics.
2. At $L = d_{\text{ff}}$, because $2L^2 d_{\text{model}} = 2 L\, d_{\text{model}} d_{\text{ff}}$ when $L = d_{\text{ff}}$.
3. The running maximum rose from 1 to 3, so earlier terms must be rescaled by $e^{1-3} = 0.1353$ to stay consistent with the new maximum.
4. The scale factor is $400 / 100 = 4$. Position 400 maps to $400 / 4 = 100$, which is inside the trained range.
5. $50{,}000 \times 768 = 38{,}400{,}000$ parameters.
6. The last position has no next token to predict, so a length-5 sequence yields $5 - 1 = 4$ pairs.

</details>
