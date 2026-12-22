---
name: lm-min-p-sampling
title: Min-p Sampling
tags: [decoding, sampling, min-p]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Top-p chooses a fixed probability _mass_, which can keep many junk tokens when the distribution is flat and cut good options when it is peaked at high temperature. **Min-p** instead sets a threshold _relative to the best token_: keep every token whose probability is at least `min_p` times the probability of the most likely token. If the top token has probability 0.8 and `min_p = 0.1`, the cutoff is 0.08. If the model is unsure and the top token has 0.2, the cutoff drops to 0.02. The candidate set therefore scales with the model's confidence, and the rule stays sensible when the temperature is raised for creativity.

### From theory to code

Implement `min_p_filter`.

### Constraints

- `probs` is a 1-D probability vector and `0 <= min_p <= 1`.
- The threshold is `min_p * probs.max()`. Keep every token with `probs >= threshold` (so the top token is always kept).
- Zero all others and renormalize so the result sums to 1. Do not modify `probs`.

### Hints

<details>
<summary>Hint 1</summary>

A boolean mask `probs >= min_p * probs.max()` does the work.

</details>

<details>
<summary>Hint 2</summary>

With `min_p = 0` nothing is removed, with `min_p = 1` only the maximum (and exact ties) remains.

</details>

## Theory

### The simple version

Judge every candidate word against the front-runner. If the leader is far ahead, only a word close to the leader is worth considering. If the race is tight, almost every word is close enough to count. Min-p works this way. It does not fix how many words to keep. It fixes how far below the leader a word may be and still stay in the list.

### The formula

Let $\pi_i$ be the chance of word $i$. Let $\max_j \pi_j$ be the chance of the most likely word. Let $\rho$ be the min-p setting, a number between 0 and 1. The symbol $\mathbf{1}[\text{keep}]$ equals 1 for kept words and 0 for dropped words.

$$
\text{keep } i \iff \pi_i \ge \rho\,\max_j \pi_j, \qquad
\tilde\pi_i = \frac{\pi_i\,\mathbf{1}[\text{keep}]}{\sum_j \pi_j\,\mathbf{1}[\text{keep}]}
$$

The cutoff $\rho \max_j \pi_j$ moves with the model's confidence. The top word always passes, because $\max_j \pi_j \ge \rho \max_j \pi_j$ whenever $\rho \le 1$. The denominator rescales the kept chances so they add up to 1.

### Worked example

**A peaked case.** Chances $\pi = (0.6,\ 0.3,\ 0.07,\ 0.03)$ and $\rho = 0.2$. The cutoff is $0.2 \times 0.6 = 0.12$. The words at 0.6 and 0.3 pass. The words at 0.07 and 0.03 fall below 0.12 and are dropped. The kept total is $0.6 + 0.3 = 0.9$. Rescale:

$$
\tilde\pi_1 = \frac{0.6}{0.9} = 0.6667, \qquad \tilde\pi_2 = \frac{0.3}{0.9} = 0.3333
$$

**A flat case.** Chances $\pi = (0.3,\ 0.3,\ 0.25,\ 0.15)$ and $\rho = 0.5$. The cutoff is $0.5 \times 0.3 = 0.15$. All four words are at least 0.15, so all four stay. Compare this with top-p, which would cut the list at a fixed total share.

**A very peaked case.** Chances $\pi = (0.8,\ 0.1,\ 0.05,\ 0.05)$ with $\rho = 0.5$. The cutoff is $0.5 \times 0.8 = 0.4$. Only the top word passes.

### Common mistakes

- **Reading $\rho$ as a plain probability.** A setting of 0.1 means 10% of the top word's chance, not 10% overall.
- **Forgetting ties.** If two words share the top chance, both pass.
- **Expecting $\rho = 0$ to remove anything.** Every word then passes the cutoff, so nothing is removed.
- **Using a high $\rho$ on a flat distribution.** Most words fall below the cutoff, which can leave very few choices.

### How this is done in practice

Several open-source inference tools offer min-p, including `llama.cpp` and vLLM. It is usually applied after temperature scaling. The min-p paper argues that this keeps text coherent at higher temperatures, where top-p can let many weak words into the list.

### Where this shows up in real systems

People often tune min-p together with temperature. A higher temperature flattens the chances. The relative cutoff then lowers, so more words stay in the list. That adaptive behavior is the reason for the rule.

### Sources

- [Min-p Sampling](https://arxiv.org/abs/2407.01082)
- [The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751)
- [Hugging Face, Text generation strategies](https://huggingface.co/docs/transformers/main/en/generation_strategies)

## Explanation

A threshold relative to the maximum is a single comparison. The tests contrast it with an absolute cutoff to show the adaptation to confidence.
