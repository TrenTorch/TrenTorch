---
name: lm-repetition-diversity-metrics
title: Repetition & Diversity Metrics
tags: [decoding, evaluation, diversity]
difficulty: Beginner
---

## Statement

### The problem, from first principles

Tuning decoding settings needs numbers, not impressions. Two simple metrics describe a generated text. **Distinct-n** is the fraction of its n-grams that are unique: a text that repeats itself has a low value, and a text with no repeated n-gram has distinct-n equal to 1. The **repetition rate** is the fraction of n-gram positions that repeat an earlier one, which is simply `1 - distinct-n` for one text. For a _set_ of samples from the same prompt, distinct-n computed over all samples pooled together measures **diversity across samples**: low values mean the model keeps writing the same thing every time.

### From theory to code

Implement `distinct_n` and `corpus_distinct_n`.

### Constraints

- `tokens` is a list of tokens. `distinct_n(tokens, n)` is `unique n-grams / total n-grams`, or `0.0` if there are no n-grams.
- `corpus_distinct_n(samples, n)` pools the n-grams of every sample (n-grams never span two samples) and returns `unique pooled n-grams / total pooled n-grams`, or `0.0` if there are none.
- Return Python floats.

### Hints

<details>
<summary>Hint 1</summary>

Build n-grams as tuples with `zip(*[tokens[i:] for i in range(n)])` or a slice comprehension.

</details>

<details>
<summary>Hint 2</summary>

Sets of tuples count the uniques.

</details>

## Theory

### The simple version

A writer whose paragraphs reuse the same phrases scores low. A team of five writers who each produce the same story also scores low as a group, even if each story reads well on its own.

An n-gram is a run of $n$ tokens in a row. When $n = 1$ it is a single token. When $n = 2$ it is a pair of tokens, which is called a bigram.

### The formula

Let $\#\text{n-grams}$ be the total number of n-gram positions in the text. Let $|\{\text{n-grams}\}|$ be the number of different n-grams among them. Then:

$$
\text{distinct-}n = \frac{|\{\text{n-grams}\}|}{\#\text{n-grams}}, \qquad \text{repetition rate} = 1 - \text{distinct-}n
$$

A value of 1 means no n-gram repeats. A value near 0 means the text keeps repeating itself.

### Worked example

Take the text `a b a b a`, which has 5 tokens.

- **Single tokens, $n = 1$.** There are 5 positions: a, b, a, b, a. The different ones are a and b, so there are 2. Distinct-1 $= 2 / 5 = 0.4$.
- **Pairs, $n = 2$.** There are $5 - 2 + 1 = 4$ bigrams: ab, ba, ab, ba. The different ones are ab and ba, so there are 2. Distinct-2 $= 2 / 4 = 0.5$.

Now pool two samples, each equal to `a b a b a`, and use $n = 2$. The pooled count is $4 + 4 = 8$ bigrams, and only 2 are different. Pooled distinct-2 $= 2 / 8 = 0.25$. The average of the two per-sample scores would be $0.5$. The pooled value is lower because the two samples repeat each other.

### Common mistakes

- **Comparing texts of different lengths.** A longer text has more chances to repeat, so its distinct-n falls on its own. Compare settings using texts of similar length.
- **Calling a high score good by default.** Random word salad scores 1.0.
- **Averaging per-sample scores when you want the pooled value.** As the example shows, the two numbers differ.
- **Forming n-grams across two samples.** Each sample must be kept separate before its n-grams are counted.

### How this is done in practice

Distinct-n and self-BLEU are common quick checks for dialogue and story generation. They show a usual trade-off. Lowering the temperature usually makes text more coherent and less varied. These metrics ignore meaning, so two different phrasings of one idea still count as distinct.

### Where this shows up in real systems

When you tune temperature or top-p, you run the same prompts many times and compare the scores. The Curious Case paper describes how high-likelihood decoding falls into repetition loops. Repetition rate is the number these tests measure.

### Sources

- [The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751)
- [Hugging Face, Text generation strategies](https://huggingface.co/docs/transformers/main/en/generation_strategies)

## Explanation

Counting unique tuples is the entire algorithm. The pooled version shows why the same function applied to a collection of samples measures something different from the per-sample average.
