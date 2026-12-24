# Tokenization and Embeddings

## From text to token ids

A neural network only accepts numbers. So text is first cut into units called **tokens**, and each token gets an integer **id**. The list of known tokens and their ids is the **vocabulary**.

A **whitespace tokenizer** splits on spaces, so each word is one token. But `run`, `runs` and `running` become three unrelated tokens, and an unseen word has no id. A **character tokenizer** makes one token per character. Nothing is unknown, but a five-letter word becomes five tokens.

You build a vocabulary by counting. Keep the tokens that occur at least `min_freq` times, sorted by count. Reserve id 0 for `<unk>`, the fallback for everything else. Take the documents `[["the", "cat", "sat"], ["the", "dog", "sat", "the"]]`. The counts are `the` 3, `sat` 2, `cat` 1 and `dog` 1. With `min_freq = 2` the vocabulary is `<unk>` 0, `the` 1, `sat` 2. The word `cat` encodes as 0.

_Practice:_ [Whitespace/character tokenizer](problem:seq-tokenization-whitespace-char)

_Practice:_ [Vocabulary building + unknown-token handling](problem:seq-tokenization-vocabulary-building)

## Byte-pair encoding

Characters are too fine and whole words are too rigid. **Byte-pair encoding** (BPE) starts from characters. It repeatedly finds the most frequent adjacent pair of tokens and merges every occurrence into one new token.

Worked example. The corpus is the character lists for `bat`, `bat` and `bag`. The pair counts are `ba` 3, `at` 2 and `ag` 1. Merge `b a` into `ba`. The corpus becomes `ba t`, `ba t`, `ba g`. The counts are now `ba t` 2 and `ba g` 1. Merge `ba t` into `bat`, and the first two words are single tokens. The third word, `ba g`, stays split because its pair was rarer.

The full training loop repeats this `num_merges` times and keeps the merges in order. The order matters. Merge 2 may only exist because merge 1 built its first half. To encode new text, replay the saved list in the same order, starting from characters.

_Practice:_ [BPE: single merge step](problem:seq-tokenization-bpe-single-merge)

_Practice:_ [Stretch: BPE, full training loop](problem:seq-tokenization-bpe-full-training-loop)

## Encode, decode and special tokens

**Encode** turns text into ids, and **decode** turns ids back. With whole-word tokens, decoding joins words with spaces, so the exact spacing and any `<unk>` spelling are lost. Subword tokenizers mark word starts instead, so the pieces `un`, `believ` and `able` decode to `unbelievable`.

Chat models also need **special tokens**, such as `<|user|>` and `<|end|>`. Each is one atomic id that the splitter never breaks. When two specials match at the same position, the longest wins. The chat template must match the one used in fine-tuning, or quality drops silently.

_Practice:_ [Encode/decode round-trip](problem:seq-tokenization-encode-decode-roundtrip)

_Practice:_ [Special Tokens & Chat Templates](problem:lm-special-tokens-chat-template)

## Batches of token ids

GPUs need rectangular batches. So short sequences get `<pad>` tokens up to the batch length, and long ones are cut. An **attention mask** marks real tokens with 1 and padding with 0. Training usually pads on the right. Generation pads on the left, so every sequence's last real token sits in the same final column.

For sequences of length 3 and 5, padded to 5, the right-padded masks are `[1, 1, 1, 0, 0]` and `[1, 1, 1, 1, 1]`. The left-padded masks are `[0, 0, 1, 1, 1]` and `[1, 1, 1, 1, 1]`.

Language-model training cuts one long stream of ids into windows of length `block_size`. The target is the same window shifted one token right. Take the stream `[5, 8, 2, 9, 4, 7, 1]` with `block_size = 3` and stride 2. The windows start at 0 and 2. Their inputs are `[5, 8, 2]` and `[2, 9, 4]`, and their targets are `[8, 2, 9]` and `[9, 4, 7]`.

_Practice:_ [Padding, Truncation & Attention Masks](problem:lm-padding-attention-mask)

_Practice:_ [Next-Token Training Windows](problem:lm-next-token-batches)

## Embedding lookup and its gradient

An id is an arbitrary label, so id 47 is not close to id 48. An **embedding table** solves this. It has one learned row per token, with shape `(vocab_size, embed_dim)`. The forward pass picks out rows, adding an `embed_dim` axis to the input shape.

The backward pass is a **scatter-add**. Only the rows that were looked up get any gradient. A token that appears several times in a batch gets the sum of all its occurrences. Take ids `[2, 0, 2]` with output gradients `[0.1, 0.2]`, `[0.3, 0.4]` and `[0.5, 0.6]`. Row 2 gets `[0.6, 0.8]`, which is the sum of the first and third gradients. Row 0 gets `[0.3, 0.4]`, and row 1 gets zeros. If you overwrite instead of adding, the first occurrence of token 2 is silently lost.

_Practice:_ [Token embedding lookup](problem:seq-embeddings-token-embedding-lookup)

_Practice:_ [Embedding backward (scatter-add gradient)](problem:seq-embeddings-embedding-backward)

## Position information

Attention treats its input as a set, so "the dog bit the man" and "the man bit the dog" look the same without position information. The fix is to add a position vector to each token embedding, or to rotate the attention inputs (RoPE).

The **sinusoidal** encoding uses fixed waves. Dimension pair $2i$ and $2i+1$ uses $\sin$ and $\cos$ of $\text{pos} / 10000^{2i/d}$. For $d = 4$ and position 1, the first pair uses angle 1, giving $\sin 1 = 0.8415$ and $\cos 1 = 0.5403$. The second pair uses angle $1/100 = 0.01$, giving $\sin 0.01 = 0.0100$ and $\cos 0.01 = 0.99995$. The vector is $[0.8415,\ 0.5403,\ 0.0100,\ 0.99995]$. A formula can be evaluated at any position.

A **learned** table has one trainable row per position, but no row past its maximum length.

Combining adds the two vectors element-wise.

**RoPE** does not add to the embedding. It rotates each query and key pair by an angle that depends on position. Then the dot product of a query at position $m$ and a key at position $n$ depends only on $m - n$. Check it with $q = (1, 0)$, $k = (0.5, 0.5)$ and a per-step angle of 0.3. The score at $(m, n) = (3, 5)$ and at $(0, 2)$ is the same, 0.130347.

_Practice:_ [Sinusoidal positional encoding](problem:seq-embeddings-sinusoidal-positional-encoding)

_Practice:_ [Learned positional embedding](problem:seq-embeddings-learned-positional-embedding)

_Practice:_ [Combine token and positional embeddings](problem:seq-embeddings-combine-token-positional)

_Practice:_ [RoPE (Rotary Position Embeddings)](problem:seq-embeddings-rope)

## Learning word vectors

In **skip-gram with negative sampling**, the true (centre, context) pair should score high, and $K$ random words should score low. With every vector zero, each sigmoid is one half, so the loss is $(1 + K)\ln 2$. For $K = 5$ that is 4.1589.

**GloVe** counts co-occurrences $X_{ij}$ over the whole corpus. It fits dot products to $\ln X_{ij}$, with each term weighted by $f(x) = \min\big((x/100)^{3/4}, 1\big)$. The weight is 0.1778 at $x = 10$ and 1 at $x = 100$. Rare pairs count for little, and very frequent pairs stop gaining weight.

**Subword embeddings** (fastText) average the vectors of a word's character n-grams. `where` becomes `<where>`, with 3-grams `<wh`, `whe`, `her`, `ere` and `re>`, so an unseen word still gets a vector.

**Analogies** solve $a : b :: c : ?$ by finding the word closest in cosine to $e_b - e_a + e_c$, excluding $a$, $b$ and $c$. Otherwise the nearest word is usually $c$ itself.

_Practice:_ [Skip-Gram with Negative Sampling](problem:lm-skip-gram-negative-sampling)

_Practice:_ [GloVe & Co-occurrence Statistics](problem:lm-glove-weighted-loss)

_Practice:_ [Subword Embeddings](problem:lm-subword-embeddings)

_Practice:_ [Embedding Analogies](problem:lm-embedding-analogies)

## Common mistakes

- **Keeping every token in the vocabulary.** Rare tokens get embeddings that barely train. Set `min_freq` and map the rest to `<unk>`.
- **Overwriting gradients for repeated ids.** Add each occurrence into its row instead of assigning.
- **Replaying BPE merges out of order.** Apply the saved merges in the order they were learned.
- **Padding generation batches on the right.** Pad on the left so the last real token lines up.
- **Rotating values with RoPE.** Only queries and keys are rotated. Values stay unchanged.

## Check yourself

1. Why does a whitespace tokenizer fail on `running` if the training data only has `run`?
2. In the BPE example, why does `ba g` stay split after two merges?
3. Why must the gradient for a repeated token id be summed, not overwritten?
4. For a sequence of length 3 padded to 5 for generation, where does the mask put its zeros?
5. Why does a learned positional table fail on sequences longer than its maximum length, while the sinusoidal formula does not?
6. Why does RoPE make attention scores depend on the distance $m - n$ between positions?

<details class="answers">
<summary>Show answers</summary>

1. `running` is a different word from `run`. Without its own id it falls back to `<unk>`, and the link to `run` is lost.
2. The pair `ba g` appears once, while `ba t` appears twice. BPE merges the most frequent pair, so `ba g` is never chosen.
3. Each occurrence adds its own gradient to the same row. Overwriting keeps only the last one.
4. Generation pads on the left, so the mask is `[0, 0, 1, 1, 1]`.
5. A learned table has no row past its maximum length. The sinusoidal formula works at any position.
6. Rotating $q$ by $m\theta$ and $k$ by $n\theta$ leaves a dot product that depends only on $(n - m)\theta$.

</details>
