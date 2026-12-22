---
name: lm-logit-lens
title: Logit Lens
tags: [interpretability, transformers, residual-stream]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

A transformer's layers write into a shared **residual stream**, and only the final layer's stream is turned into next-token probabilities by the unembedding matrix. But nothing stops us from applying the same unembedding to the stream after _every_ layer. The result, the **logit lens**, shows what the model would predict if it stopped early. Watching the prediction sharpen layer by layer reveals where information about the answer first appears. The final normalization must be applied before unembedding because the real model always applies it, so a lens that skips it reads garbage on streams whose scale differs from the last layer's.

### From theory to code

Implement `logit_lens` and `target_rank_by_layer`.

### Constraints

- `resid` has shape `(L, d)`: the residual stream at one position after each of `L` layers. `W_U` has shape `(d, V)`. `norm_weight` is a length-`d` RMSNorm gain.
- `logit_lens(resid, W_U, norm_weight, eps=1e-6)` applies RMSNorm to each row, `x / sqrt(mean(x ** 2) + eps) * norm_weight`, then multiplies by `W_U`. It returns logits of shape `(L, V)`.
- `target_rank_by_layer(logits, target)` returns an integer array of length `L` giving the rank of token `target` in each row, where rank `0` means it is the top prediction (the number of tokens with a strictly larger logit).
- Do not modify the inputs.

### Hints

<details>
<summary>Hint 1</summary>

RMSNorm is row-wise: `np.mean(resid ** 2, axis=1, keepdims=True)`.

</details>

<details>
<summary>Hint 2</summary>

Rank is `(logits > logits[:, [target]]).sum(axis=1)`.

</details>

## Theory

### The simple version

Picture a detective who reads a case file one page at a time and guesses the culprit after each page. Early pages give a weak guess. Later pages give a sharp one. The page where the right name first becomes the top guess shows where the evidence came together.

The logit lens does this for a transformer. After each layer, we take the model's current internal state and ask, "if the model stopped here, which word would it guess next?" Watching the top guess change from layer to layer shows where the model first works out the answer.

### The formula

Each layer adds to one shared vector called the **residual stream**. Call the stream after layer $\ell$ $h_\ell$. The real model turns only the final stream into word scores. The logit lens applies the same final steps to every layer:

$$
\text{lens}_\ell = \text{RMSNorm}(h_\ell)\, W_U, \qquad
\text{RMSNorm}(x) = \frac{x}{\sqrt{\tfrac{1}{d}\sum_j x_j^2 + \epsilon}}\odot g
$$

Here $d$ is the length of the vector, $x_j$ is its $j$-th entry, and $\epsilon$ is a tiny number such as $10^{-6}$ that prevents dividing by zero. The gain $g$ is a learned vector of length $d$, and $\odot$ means multiply entry by entry. RMSNorm divides the vector by its root mean square, so the entries have a typical size of 1 before the gain is applied. The matrix $W_U$ has one column per vocabulary token. Multiplying by it gives one score, called a **logit**, per token. The **rank** of a token is the number of tokens with a strictly higher logit. Rank 0 means the token is the top guess.

### Worked example

Use a tiny model with vector length $d = 2$ and three tokens. Call them token 0 ("Paris"), token 1, and token 2. The columns of $W_U$ are token 0 = $[1, 0]$, token 1 = $[0, 1]$, and token 2 = $[1, 1]$. Set $g = [1, 1]$ and $\epsilon = 0$ so the numbers are easy to follow.

Layer 1 gives $h_1 = [0.2, 0.1]$.

1. Mean of squares: $(0.2^2 + 0.1^2)/2 = 0.05/2 = 0.025$. Square root: $0.1581$.
2. Divide the stream by $0.1581$: $[1.2649, 0.6325]$.
3. Scores: token 0 = $1.2649$, token 1 = $0.6325$, token 2 = $1.2649 + 0.6325 = 1.8974$.

Token 2 has the top score, so "Paris" has rank 1.

Layer 2 gives $h_2 = [2.0, -0.5]$.

1. Mean of squares: $(4.0 + 0.25)/2 = 2.125$. Square root: $1.4577$.
2. Divide: $[1.3720, -0.3430]$.
3. Scores: token 0 = $1.3720$, token 1 = $-0.3430$, token 2 = $1.3720 - 0.3430 = 1.0290$.

Token 0 is now the top score, so its rank is 0. With $\epsilon = 0$, multiplying a stream by 10 changes nothing after RMSNorm, so the ranks would not change if the stream were scaled.

### Common mistakes

- **Skipping the normalization.** Raw streams grow in size with depth. Without RMSNorm, the logits of early and late layers sit on different scales and cannot be compared fairly.
- **Reading rank as confidence.** Rank 0 only says a token is first. It does not say the model is sure. Two tokens with logits 1.02 and 1.01 give ranks 0 and 1, yet the model is nearly tied.
- **Expecting the lens to be exact early on.** Intermediate streams are not built to match the final unembedding, so early readings can be noisy. That gap is the reason the tuned lens exists.
### How this is done in practice

The idea was popularized as the logit lens and later refined by the _tuned lens_. The tuned lens learns a small affine map (a matrix plus a bias) for each layer, because raw intermediate streams are not perfectly aligned with the final unembedding. Libraries such as TransformerLens expose `model.run_with_cache`, which records the stream at every layer, plus `ln_final` and `unembed`, so the lens takes only a few lines of code.

### Sources

- [interpreting GPT: the logit lens](https://www.lesswrong.com/posts/AcKRB8wDpdaN6v6ru/interpreting-gpt-the-logit-lens)
- [Eliciting Latent Predictions from Transformers with the Tuned Lens](https://arxiv.org/abs/2303.08112)
- [A Mathematical Framework for Transformer Circuits](https://transformer-circuits.pub/2021/framework/index.html)

## Explanation

The lens is normalization followed by a matrix multiplication, applied to all layers at once. The rank function turns the logits into something comparable across layers and models: rank is invariant to the scale of the logits, which grows with depth.
