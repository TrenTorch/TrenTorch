---
name: inf-attn-multi-head
title: 'Multi-Head Attention: splitting into independent heads'
tags: [inference, attention, transformers, multi-head]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

`[01-scaled-dot-product-attention]` computes one single attention pattern per call. But a single pattern can only capture one type of relationship per layer (e.g. "attend to the previous token"). Multi-Head Attention (MHA) splits a model-dimension input into `n_heads` independent attention heads, runs scaled dot-product attention in each head in parallel, then concatenates the head outputs and projects them back to the model dimension; so each head can learn a different attention pattern cheaply.

### From theory to code

Implement `multi_head_attention(X, W_Q, W_K, W_V, W_O, n_heads, mask=None)`:

```
Q_h = X @ W_Q[h],  K_h = X @ W_K[h],  V_h = X @ W_V[h]     for h = 1..n_heads
head_h = softmax(Q_h K_h^T / sqrt(d_head)) @ V_h
output = concat(head_1, ..., head_H) @ W_O
```

### Constraints

- `d_model` must be evenly divisible by `n_heads`; `d_head = d_model // n_heads`.
- Each head gets its own Q/K/V weight slice, all packed into single `(d_model, d_model)` matrices `W_Q`, `W_K`, `W_V`.
- Apply scaled dot-product attention (scale by `sqrt(d_head)`) independently per head.
- Concatenate heads in head order, then apply the output projection `W_O` of shape `(d_model, d_model)`.

### Hints

<details>
<summary>Hint 1: Splitting into heads without a loop</summary>

Reshape `(seq_len, d_model)` into `(seq_len, n_heads, d_head)` by splitting the last axis, then transpose to `(n_heads, seq_len, d_head)`. This is exactly equivalent to slicing `n_heads` separate weight matrices out of one big projection, and lets you do the whole thing as one batched matmul instead of a Python loop over heads.

</details>

<details>
<summary>Hint 2: Reassembling after attention</summary>

After computing `(n_heads, seq_len, d_head)` head outputs, transpose back to `(seq_len, n_heads, d_head)` and reshape to `(seq_len, d_model)` before the final `W_O` projection; this must invert exactly the split you did going in, in head order.

</details>

## Theory

### The simple version

One reader can only focus on one thing at a time, such as who the subject of a sentence is. Multi-head attention gives the same text to several readers at once. Each reader looks for something different, such as syntax, which earlier word a pronoun refers to, or position. At the end, all their notes are combined into one summary.

### The formula

Here $X$ holds one row per token. $W_Q^{(h)}$, $W_K^{(h)}$ and $W_V^{(h)}$ are the query, key and value weight matrices for head $h$. Each head works with $d_{\text{head}} = d_{\text{model}} / n_{\text{heads}}$ numbers per token.

$$
Q_h = X W_Q^{(h)}, \quad K_h = X W_K^{(h)}, \quad V_h = X W_V^{(h)} \qquad \text{for } h = 1, \ldots, n_{\text{heads}}
$$

$$
\text{head}_h = \operatorname{softmax}\!\left(\frac{Q_h K_h^{\top}}{\sqrt{d_{\text{head}}}}\right) V_h \qquad \text{output} = \operatorname{concat}(\text{head}_1, \ldots, \text{head}_H)\, W_O
$$

Here $\operatorname{concat}$ joins the head outputs side by side, and $W_O$ mixes them back to the full model width.

At inference time, MHA is also the most memory-hungry attention variant: every head keeps its own full-size K/V cache. This is exactly the problem Multi-Query and Grouped-Query Attention (later questions in this track) exist to solve.

### Worked example

Take two tokens with $d_{\text{model}} = 4$ and $n_{\text{heads}} = 2$, so $d_{\text{head}} = 2$. Let $X = \begin{bmatrix} 1 & 0 & 1 & 0 \\ 0 & 1 & 0 & 1 \end{bmatrix}$, and use identity matrices for all three weight matrices. Then $Q = K = V = X$.

Head 1 uses columns 1 and 2, so its $Q = K = V = \begin{bmatrix} 1 & 0 \\ 0 & 1 \end{bmatrix}$. Its scores are $QK^{\top} / \sqrt{2} = \begin{bmatrix} 0.7071 & 0 \\ 0 & 0.7071 \end{bmatrix}$. Softmax on each row gives weights $[0.6698, \ 0.3302]$ and $[0.3302, \ 0.6698]$. So head 1 outputs $\begin{bmatrix} 0.6698 & 0.3302 \\ 0.3302 & 0.6698 \end{bmatrix}$.

Head 2 uses columns 3 and 4, which hold the same numbers here, so it gives the same output. Joining the two heads gives $\begin{bmatrix} 0.6698 & 0.3302 & 0.6698 & 0.3302 \\ 0.3302 & 0.6698 & 0.3302 & 0.6698 \end{bmatrix}$. With $W_O = I$, that is the final output.

### How PyTorch actually implements this

```python
import torch, torch.nn.functional as F

def solve(X, W_Q, W_K, W_V, W_O, n_heads, mask=None):
    seq_len, d_model = X.shape
    d_head = d_model // n_heads
    Q, K, V = (t.view(seq_len, n_heads, d_head).transpose(0, 1) for t in (X @ W_Q, X @ W_K, X @ W_V))
    scores = Q @ K.transpose(-2, -1) / d_head**0.5
    if mask is not None:
        scores = scores.masked_fill(mask == 0, float("-inf"))
    heads = F.softmax(scores, dim=-1) @ V
    concat = heads.transpose(0, 1).reshape(seq_len, d_model)
    return concat @ W_O
```

`torch.nn.MultiheadAttention` implements this computation, with the $W_Q$, $W_K$ and $W_V$ matrices packed into one `in_proj_weight` matrix internally.

### Common mistakes

- Scaling by $\sqrt{d_{\text{model}}}$ instead of $\sqrt{d_{\text{head}}}$. The scale depends on the size of one head.
- Splitting the heads in the wrong order. Reshape to `(seq_len, n_heads, d_head)` first, then transpose. A wrong order gives wrong numbers without any error message.
- Forgetting $W_O$. The joined heads are not the final output until they are multiplied by $W_O$.

### Where this shows up in real systems

Most transformer language models use some form of multi-head attention. During generation, each head stores its own keys and values, so the cache grows with the number of heads. For the GPU side of this cost, see the NVIDIA course chapter in the sources below.

### Sources

- [Attention Is All You Need](https://arxiv.org/abs/1706.03762)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

Reshaping the last axis of a `(seq_len, d_model)` matrix into `(seq_len, n_heads, d_head)` and transposing to `(n_heads, seq_len, d_head)` is exactly equivalent to slicing `n_heads` separate weight matrices out of a single big projection; it's the standard trick that lets frameworks implement MHA as one batched matmul instead of a Python loop over heads. Because the split-then-transpose and transpose-then-merge steps are exact inverses of each other, doing the whole computation in `n_heads` batched calls produces byte-identical results to running `n_heads` separate single-head attention calls and concatenating them by hand; the batching is purely a performance optimization, never an approximation.
