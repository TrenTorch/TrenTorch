# Attention and Pretraining Objectives

## Attention as a soft lookup

A recurrent encoder squeezes a whole sentence into one state, and early words fade. **Attention** lets every output position look at every input position. Each position makes three vectors. The **query** says what it wants. The **key** says what it offers for matching. The **value** is the content it hands back.

For a query $q$, compute the dot product with every key, scale, and apply softmax:

$$
\text{output} = \operatorname{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right) V
$$

The softmax runs along the last axis, so each query's weights sum to 1. The output is a weighted blend of the values. This is a soft version of a dictionary lookup, which returns one exact match.

The $1/\sqrt{d_k}$ scale has a reason. If the entries of $q$ and $k$ have variance 1, their dot product has variance about $d_k$. Large scores push softmax into a near one-hot shape, where the gradients are almost zero. Dividing by $\sqrt{d_k}$ keeps the variance near 1.

Worked example with $d_k = 2$. Let $q = (1, 0)$, keys $k_1 = (1, 0)$ and $k_2 = (0, 1)$, and values $v_1 = (10, 0)$ and $v_2 = (0, 10)$. The scores are $(1, 0)/\sqrt{2} = (0.7071, 0)$. The weights are $(0.6698, 0.3302)$. The output is $(6.6976, 3.3024)$. Without the scale, the weights would be $(0.7311, 0.2689)$, so the match would look more decisive than it is.

_Practice:_ [Scaled dot-product attention, forward](problem:seq-attention-scaled-dot-product)

## Causal masks

A language model that predicts the next token must not see the tokens after it. During training, the whole target sequence is available, so the model must be blocked from looking ahead. The **causal mask** adds $-\infty$ to every score $(i, j)$ with $j > i$. Softmax turns those entries into exactly 0.

For length 3 the mask is zero on and below the diagonal, and $-\infty$ above it. With equal scores, the attention rows are $[1, 0, 0]$, $[0.5, 0.5, 0]$ and $[1/3, 1/3, 1/3]$. Row $i$ averages only the positions up to $i$. If the mask were missing in training, the model would learn to copy tokens it will never see at inference time.

The softmax itself can be reused for any shape. Reshape the scores to two dimensions, `(-1, last_axis)`, run the old softmax, and reshape back. This is only bookkeeping. The math is unchanged.

_Practice:_ [Causal mask](problem:seq-attention-causal-mask)

_Practice:_ [Softmax (reuses Part 1, the first cross-part reuse)](problem:seq-attention-softmax-last-axis)

## Several heads at once

One attention pattern can only express one kind of relevance. **Multi-head attention** splits the model width $d_{\text{model}}$ into $h$ heads, each of width $d_k = d_{\text{model}} / h$. Each head runs its own attention. For $d_{\text{model}} = 4$ and $h = 2$, an input of shape `(batch, seq, 4)` becomes `(batch, 2, seq, 2)`.

After the heads run, the outputs are concatenated back to width $d_{\text{model}}$. A learned output projection $W_o$ then mixes them. This projection lets the model weight heads differently. Without it, the heads would be stapled side by side with no say over how they combine.

**Grouped-query attention** shrinks the cache used during generation. Each past token stores a key and value per key-value head. With 8 query heads and 2 key-value heads, each key-value head serves 4 query heads, and the cache is 4 times smaller. The query heads stay separate. Llama 3 uses this scheme, as does the 70B Llama 2.

_Practice:_ [Multi-Head Attention: splitting into heads, per-head attention](problem:seq-attention-mha-split-heads)

_Practice:_ [Multi-Head Attention: concatenating heads plus output projection](problem:seq-attention-mha-concat-output-projection)

_Practice:_ [Stretch: Grouped-Query Attention (GQA)](problem:seq-attention-grouped-query-attention)

## Earlier and cross attention

**Additive attention** came first. It scores a decoder query $q$ against an encoder state $k_t$ with a small network, $e_t = v^\top \tanh(W_q q + W_k k_t)$. A softmax over the scores gives the weights, and the context is the weighted average of the states. Dot-product attention replaced it because a matrix multiply runs faster on hardware.

**Cross-attention** takes queries from one sequence and keys and values from another. A translation decoder queries the source sentence this way. The output has the decoder's length, whatever the encoder's length. Encoder padding must be masked to $-\infty$ before the softmax. Otherwise the decoder would spread attention over blank positions.

_Practice:_ [Additive Attention](problem:lm-additive-attention)

_Practice:_ [Cross-Attention & Encoder Masking](problem:lm-cross-attention)

## Masked-token corruption

BERT learns by filling in blanks, using context from both sides. About 15% of the non-special tokens are chosen as targets. Of the chosen tokens, 80% become `[MASK]`, 10% become a random token, and 10% stay unchanged. The loss is computed only on the chosen positions.

Take 20 non-special tokens. Then 3 are chosen. About 2.4 become `[MASK]`, and the rest are random or unchanged. The mixed cases matter. `[MASK]` never appears in real text at fine-tuning time. A model that sees only `[MASK]` could ignore the other tokens, while a model that sometimes sees a real token must represent every token well.

_Practice:_ [Masked-Token Corruption](problem:lm-masked-token-corruption)

## Next-sentence pairs and BIO spans

BERT's original second task was next-sentence prediction. For each pair of consecutive sentences, flip a fair coin. On heads, keep the true pair with label 1. On tails, replace the second sentence with one from a different document and label it 0. Use another document, because a random sentence from the same document might still follow naturally. Later work found this task adds little, so do not rely on it.

Named-entity tagging uses the BIO scheme. `B-X` starts an entity, `I-X` continues it, and `O` is outside. Decoding turns tags into spans. Take the tags `B-PER, I-PER, O, I-LOC, B-LOC`. The `I-LOC` at position 3 has no `B-LOC` before it, so it is malformed. Strict decoding drops it and returns `("PER", 0, 2)` and `("LOC", 4, 5)`. Lenient decoding starts a new span there instead.

_Practice:_ [Next-Sentence Pair Construction](problem:lm-next-sentence-pairs)

_Practice:_ [BIO Tagging & Entity Spans](problem:lm-bio-tag-decoding)

## Pooling a sentence vector

A transformer gives one vector per token. A classifier needs one vector per sentence. Common choices are the `[CLS]` vector, the mean of the tokens, or the element-wise max. A batch pads short sentences, so the mean and max must use only the real tokens.

Take three token vectors $(1, 2)$, $(3, 4)$ and $(0, 0)$, where the last one is padding. The masked mean is $(1 + 3, 2 + 4)/2 = (2, 3)$. Averaging the padding too gives $(1.3333, 2)$, which is biased toward zero and changes with the amount of padding. The masked max is $(3, 4)$.

_Practice:_ [Sentence Pooling](problem:lm-masked-sentence-pooling)

## Common mistakes

- **Leaving out the scale.** Without $1/\sqrt{d_k}$ the softmax saturates for larger $d_k$. Divide the scores by $\sqrt{d_k}$.
- **Masking with zero instead of $-\infty$.** Adding 0 leaves the score in the softmax, so it still gets weight. Add $-\infty$ before the softmax.
- **Averaging padding into a sentence vector.** Multiply by the attention mask and divide by the count of real tokens.
- **Always replacing the chosen token with `[MASK]`.** The model then never learns good representations for ordinary tokens. Use the 80/10/10 split.
- **Scoring BIO tags as tokens.** Evaluate entities as spans, so an entity counts once, not once per token.
- **Treating the head count as free.** Each head has width $d_{\text{model}} / h$, so $d_{\text{model}}$ must divide evenly by $h$.

## Check yourself

1. Why does dividing by $\sqrt{d_k}$ matter when $d_k$ is large?
2. In the causal example, why is the attention row for position 1 equal to $[0.5, 0.5, 0]$?
3. What does the output projection $W_o$ add after the heads are concatenated?
4. With 8 query heads and 2 key-value heads, how much smaller is the KV cache than with full multi-head attention?
5. Why does the masked mean of $(1, 2)$, $(3, 4)$ and a padding row give $(2, 3)$?
6. Why must the 10% random replacements in BERT's corruption exist, if the 80% `[MASK]` replacement already teaches the model?

<details class="answers">
<summary>Show answers</summary>

1. Without the scale, the variance of the scores grows with $d_k$. Large scores push softmax into a near one-hot shape, where the gradients nearly vanish.
2. Position 1 can see positions 0 and 1 only. Their scores are equal, so each gets weight $1/2$, and position 2 is masked.
3. It lets the model learn how to combine the heads, instead of fixing their combination by plain concatenation.
4. It is 4 times smaller, because each key-value head is shared by 4 query heads.
5. The padding row is excluded from the sum and from the count, so the sum is $(1 + 3, 2 + 4)$ divided by 2.
6. `[MASK]` never appears at fine-tuning time. The random and unchanged cases force the model to keep good representations for every token, since any token might be a target.

</details>
