---
name: lm-top-p-nucleus-sampling
title: Top-p Sampling
tags: [decoding, sampling, top-p]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Sampling from the full distribution occasionally picks a token from the long tail of unlikely, incoherent options, and top-k sampling uses a fixed number of candidates whether the model is certain or unsure. **Nucleus (top-p) sampling** adapts: sort tokens by probability and keep the smallest set whose cumulative probability reaches `p`. When the model is confident the nucleus is a token or two, when it is unsure the nucleus is wide. The kept probabilities are renormalized so they sum to one and sampling proceeds from this truncated distribution.

### From theory to code

Implement `top_p_filter`.

### Constraints

- `probs` is a 1-D probability vector and `0 < p <= 1`. Sort descending (stable, ties by lower index first).
- Keep the smallest prefix of the sorted order whose cumulative probability is `>= p`. At least one token is always kept.
- Return a vector of the same length with the kept tokens renormalized to sum to 1 and every other entry exactly `0`.
- Do not modify `probs`.

### Hints

<details>
<summary>Hint 1</summary>

`np.argsort(-probs, kind='stable')` gives a stable descending order.

</details>

<details>
<summary>Hint 2</summary>

The first index where the cumulative sum reaches `p` (use `np.searchsorted(cum, p - 1e-12)` or compare with a small tolerance) marks the end of the nucleus.

</details>

## Theory

### The simple version

Imagine a model guessing the next word. It gives each word a chance, and the chances add up to 1. Sort the words from most likely to least likely. Then keep words from the top of the list until their chances add up to the target, such as 90%. Drop everything below that point. When the model is sure, one or two words already reach 90%, so the list is short. When the model is unsure, many words are needed, so the list is long.

### The formula

Let $\pi_i$ be the chance of word $i$, and let $p$ be the target, such as $0.9$. The set $V_p$ is the list of kept words. The symbol $\mathbf{1}[i \in V_p]$ equals 1 when word $i$ is kept and 0 when it is dropped.

$$
V_p = \text{smallest set with } \sum_{i \in V_p} \pi_i \ge p, \qquad
\tilde\pi_i = \frac{\pi_i\,\mathbf{1}[i \in V_p]}{\sum_{j \in V_p} \pi_j}
$$

The denominator rescales the kept chances so they add up to 1 again. Sampling then happens only from the kept words.

### Worked example

Take four words with chances $\pi = (0.5,\ 0.3,\ 0.15,\ 0.05)$ and target $p = 0.8$. The list is already sorted. The running totals are $0.5$, then $0.5 + 0.3 = 0.8$, then $0.8 + 0.15 = 0.95$, then $1.0$. The first running total that reaches $0.8$ is the second word, so the first two words are kept. Rescale them:

$$
\tilde\pi_1 = \frac{0.5}{0.8} = 0.625, \qquad \tilde\pi_2 = \frac{0.3}{0.8} = 0.375
$$

The last two words get 0.

Now a confident model, $\pi = (0.95,\ 0.03,\ 0.01,\ 0.01)$ with $p = 0.9$. The first word alone reaches $0.95$, which is at least $0.9$, so only that word is kept. An unsure model, $\pi = (0.3,\ 0.3,\ 0.2,\ 0.2)$ with $p = 0.9$, has running totals $0.3, 0.6, 0.8, 1.0$. None of the first three reaches $0.9$, so all four words are kept.

### Common mistakes

- **Treating $p$ as a word count.** $p$ is a share of the chance, not a number of words. Top-k is the version that uses a fixed count.
- **Forgetting to rescale.** Without rescaling, the kept chances add up to less than 1, and sampling is wrong.
- **Cutting one word too early or too late.** The word that pushes the total past $p$ stays in the list.
- **Mixing up the order of filters.** Applying top-p before or after temperature gives different sets. Pick one order and write it down.

### How this is done in practice

Hugging Face Transformers has a `TopPLogitsWarper` class that does this. It is usually applied after temperature scaling, and often together with top-k. The order of the filters changes the result, so check the order your library uses.

### Where this shows up in real systems

Many model APIs and local tools expose a `top_p` setting. Holtzman and co-authors introduced nucleus sampling because high-likelihood decoding gave dull and repetitive text. Their paper is the original reference for the rule.

### Sources

- [The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751)
- [Hugging Face, Text generation strategies](https://huggingface.co/docs/transformers/main/en/generation_strategies)
- [Min-p Sampling](https://arxiv.org/abs/2407.01082)

## Explanation

Sorting, a cumulative sum and one comparison locate the cut. Because at least one token is always kept, `p` close to 0 degenerates cleanly to greedy decoding.
