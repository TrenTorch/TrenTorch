---
name: inf-attn-scaled-dot-product
title: 'Scaled Dot-Product Attention: the core operation every transformer runs'
tags: [inference, attention, transformers]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Every transformer block, in every model, runs the same core operation to decide "which other tokens should this token pay attention to": score a query against a set of keys, turn those scores into a probability distribution, and use that distribution to mix the corresponding values. Given query, key and value matrices for a single attention head, compute this scaled dot-product attention output.

### From theory to code

Implement `scaled_dot_product_attention(Q, K, V, mask=None)`:

```
scores = Q @ K.T
scaled = scores / sqrt(d_k)
scaled[mask == 0] = -inf          # only if mask is given
weights = softmax(scaled, axis=-1)
output = weights @ V
```

### Constraints

- Scale scores by `1/sqrt(d_k)` where `d_k` is the last dimension of `Q` and `K`.
- Apply an additive mask of `-inf` to positions where `mask == 0`, before the softmax, never after.
- Softmax must be numerically stable (subtract the row max before exponentiating).
- Return both the attention output and the attention weight matrix.

### Hints

<details>
<summary>Hint 1: Why the scale factor</summary>

As the head dimension `d_k` grows, `q . k` grows roughly like `d_k` in magnitude for unit-variance inputs. Large-magnitude scores push softmax into a near one-hot regime, which is brittle. Dividing by `sqrt(d_k)` keeps the pre-softmax variance close to 1 regardless of head size.

</details>

<details>
<summary>Hint 2: Masking order matters</summary>

Do the masking on the SCALED logits, before the softmax; never after. Subtract the row-wise max before exponentiating for numerical stability; it doesn't change the softmax result, since softmax is shift-invariant.

</details>

## Theory

### The simple version

Imagine a librarian (the query) looking for a book. The librarian compares the request with each book's label (the key) and gives each book a relevance score. Those scores are turned into percentages that add up to 100%, which decide how much time to spend on each book. The librarian then reads a blend of the books' contents (the values), weighted by those percentages.

### The formula

Here $Q$, $K$ and $V$ are matrices with one row per token. Each row of $Q$ is a query, each row of $K$ is a key, and each row of $V$ is a value. $d_k$ is the length of one key, meaning how many numbers it holds.

$$
\text{scaled} = \frac{QK^{\top}}{\sqrt{d_k}} \qquad \text{scaled}[\text{mask} = 0] = -\infty \ \ \text{(optional)}
$$

$$
\text{weights} = \operatorname{softmax}(\text{scaled}, \text{axis}=-1) \qquad \text{output} = \text{weights}\, V
$$

Softmax turns each row of scores into positive numbers that add up to 1. Dividing by $\sqrt{d_k}$ keeps the scores from growing as the vectors get longer, so softmax does not become too sharp.

Causal (autoregressive) decoding must never let position $i$ attend to a future position $j > i$. Adding $-\infty$ to those scores before the softmax makes $e^{-\infty} = 0$, so the future positions get exactly zero weight.

### Worked example

Use one query $Q = [1, 0]$, two keys $K = \begin{bmatrix} 1 & 0 \\ 0 & 1 \end{bmatrix}$ and two values $V = \begin{bmatrix} 10 & 0 \\ 0 & 10 \end{bmatrix}$. Here $d_k = 2$.

$$
QK^{\top} = [1, \ 0] \qquad \frac{[1, \ 0]}{\sqrt{2}} = [0.7071, \ 0]
$$

For softmax, $e^{0.7071} = 2.0281$ and $e^{0} = 1$, which sum to $3.0281$. The weights are $[2.0281 / 3.0281, \ 1 / 3.0281] = [0.6698, \ 0.3302]$.

The output is $0.6698 \cdot [10, \ 0] + 0.3302 \cdot [0, \ 10] = [6.698, \ 3.302]$.

The query matches the first key better, so the first value gets more weight. The second value still counts.

### How PyTorch actually implements this

```python
import torch, torch.nn.functional as F

def solve(Q, K, V, mask=None):
    d_k = Q.shape[-1]
    scores = Q @ K.transpose(-2, -1) / d_k**0.5
    if mask is not None:
        scores = scores.masked_fill(mask == 0, float("-inf"))
    weights = F.softmax(scores, dim=-1)
    return weights @ V, weights
```

`torch.nn.functional.scaled_dot_product_attention` computes this same formula in one call. Depending on your hardware, it can use a faster fused kernel, and its results follow the formula above.

### Common mistakes

- Skipping the $1/\sqrt{d_k}$ scale. Large scores push softmax close to a one-hot choice, which is fragile.
- Masking after the softmax. Zeroing weights afterwards leaves rows that no longer add up to 1. Mask the scores before the softmax.
- Softmax over the wrong axis. Each query's weights run across the keys, so use `axis=-1`.
- Skipping the row-max subtraction. For large scores, `exp` can overflow and produce `inf` or `nan`.

### Where this shows up in real systems

Every attention layer in a transformer runs this operation, once per head. FlashAttention computes the same result in tiles, so it never stores the full score matrix in slow GPU memory.

### Sources

- [Attention Is All You Need](https://arxiv.org/abs/1706.03762)
- [FlashAttention](https://arxiv.org/abs/2205.14135)
- [PyTorch scaled_dot_product_attention](https://pytorch.org/docs/stable/generated/torch.nn.functional.scaled_dot_product_attention.html)

## Explanation

The row-max subtraction is a shift-invariance property of softmax (`softmax(x) == softmax(x - c)` for any constant `c`), so it changes nothing mathematically while preventing `exp()` overflow for large scores. `-inf` scores exponentiate to exactly `0`, so masked positions receive exactly zero probability mass; this is what makes additive masking (rather than, say, zeroing out weights after the softmax) the correct way to enforce causality: a post-hoc zero-and-renormalize would still let a masked position influence the normalizer during the softmax itself, subtly leaking information about "how many future positions exist," which the `-inf` approach avoids entirely.
