---
name: inf-kv-rope-decoding
title: 'Rotary Position Embeddings at a single decode step'
tags: [inference, rope, positional-encoding, decoding]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Rotary Position Embeddings (RoPE) encode position by rotating each 2D sub-pair of a query/key vector by an angle that grows with position. During training, a whole sequence's rotations are usually applied at once. At inference time, decoding one token at a time, a new token arrives at exactly ONE absolute position (the current cache length); only that single query/key vector needs to be rotated, not a whole sequence. Implement rotary embeddings applied at a single (or batched) position, the setting that actually matters for autoregressive decoding.

### From theory to code

Implement `apply_rope(x, position, base=10000.0)`:

```
theta_i = base^(-2i/d)                              for i = 0..d/2-1
x'_2i   = x_2i * cos(m*theta_i) - x_2i+1 * sin(m*theta_i)
x'_2i+1 = x_2i * sin(m*theta_i) + x_2i+1 * cos(m*theta_i)
```

### Constraints

- `d` (vector length) must be even.
- `theta_i = base^(-2i/d)` for `i` in `0..d/2-1`.
- Rotate every consecutive pair `(x[2i], x[2i+1])` by angle `position * theta_i`.
- Support batched input of shape `(seq_len, d)` with a matching list/array of positions, and also a single 1D vector with a scalar position.

### Hints

<details>
<summary>Hint: Vectorize with even/odd slicing</summary>

`theta_i` only depends on the pair index `i` and `d`, not on position, compute the theta vector once, then multiply by position `m` to get the per-pair angle. `x[0::2]` and `x[1::2]` give you the two halves of every pair without a Python loop.

</details>

## Theory

### The simple version

Think of each 2D pair of numbers in the vector as a tiny clock hand. RoPE turns that hand by an angle that depends on the token's position. Token 5's hand is turned further than token 2's. When two vectors are compared with a dot product, the result depends on the angle between their hands. That angle is the difference in their positions, not their absolute positions.

### The formula

Here $m$ is the token's position, and $x_{2i}$ and $x_{2i+1}$ are the two numbers in pair $i$. The vector length $d$ must be even.

$$
\theta_i = \text{base}^{-2i/d}, \quad i = 0, \ldots, d/2-1
$$

$$
x'_{2i} = x_{2i}\cos(m\theta_i) - x_{2i+1}\sin(m\theta_i) \qquad x'_{2i+1} = x_{2i}\sin(m\theta_i) + x_{2i+1}\cos(m\theta_i)
$$

Writing each pair as a complex number $z = x_{2i} + i x_{2i+1}$, the update is exactly $z' = z \cdot e^{i m \theta_i}$, a rotation by angle $m\theta_i$. The dot product of two rotated vectors depends only on their relative position $m - n$, not on $m$ and $n$ separately. So attention becomes position-relative without a separate lookup table of relative positions.

### Worked example

Take the smallest case, a vector $x = [1, 0]$ with one pair, so $d = 2$. With base $10000$ and $i = 0$, we get $\theta_0 = 10000^{0} = 1$. At position $m = 1$, the rotation angle is 1 radian:

$$
x' = [\cos 1, \ \sin 1] = [0.5403, \ 0.8415]
$$

Now the relative-position check. Take $q = [1, 0]$ and $k = [1, 0]$. Rotate $q$ to position 5 and $k$ to position 2. Then rotate them to positions 9 and 6. In both cases the difference is 3:

$$
q_{5} \cdot k_{2} = \cos 5 \cos 2 + \sin 5 \sin 2 = \cos 3 = -0.9900
$$

$$
q_{9} \cdot k_{6} = \cos 9 \cos 6 + \sin 9 \sin 6 = \cos 3 = -0.9900
$$

Both dot products match, as the rule predicts.

### How PyTorch actually implements this

```python
def apply_rope(x, position, base=10000.0):
    import torch
    single = x.dim() == 1
    if single:
        x, position = x.unsqueeze(0), [position]
    positions = torch.tensor(position, dtype=torch.float32)
    seq_len, d = x.shape
    half = d // 2
    theta = base ** (-2.0 * torch.arange(half) / d)
    angles = positions[:, None] * theta[None, :]
    cos, sin = torch.cos(angles), torch.sin(angles)
    x_even, x_odd = x[:, 0::2], x[:, 1::2]
    out = torch.empty_like(x)
    out[:, 0::2] = x_even * cos - x_odd * sin
    out[:, 1::2] = x_even * sin + x_odd * cos
    return out.squeeze(0) if single else out
```

During decoding, each new token arrives at one absolute position $m$, which is the current cache length. Only that one query or key vector needs rotating. This is cheap, and it fits a growing KV cache (`[02-autoregressive-decoding-kv-cache]`).

### Common mistakes

- Rotating the wrong pairs. The pairs are consecutive numbers: $(x_0, x_1)$, $(x_2, x_3)$, and so on, which is what the even and odd slicing in the code does.
- Using an odd vector length. Each pair needs two numbers, so $d$ must be even.
- Rotating the values. RoPE rotates queries and keys only. Values stay unchanged.
- Using position 0 for every new decoded token. Each new token needs its own absolute position, which is the number of tokens before it.

### Where this shows up in real systems

Many recent open language models use RoPE, including the Llama family. The original transformer added position signals to its inputs. RoPE instead rotates the queries and keys inside attention.

### Sources

- [RoFormer: Enhanced Transformer with Rotary Position Embedding](https://arxiv.org/abs/2104.09864)
- [Attention Is All You Need](https://arxiv.org/abs/1706.03762)

## Explanation

Because rotation by `m*theta_i` then by `-n*theta_i` composes into rotation by `(m-n)*theta_i`, a dot product between a query rotated by `m` and a key rotated by `n` depends only on `m - n`; this relative-position property is exactly why RoPE, unlike a learned absolute position embedding table, generalizes cleanly to positions never seen with that exact absolute value during training (only the relative offsets matter). At position `m=0`, every rotation angle is `0`, so RoPE reduces to the identity transform, which is why the first token in any sequence is always unaffected by it.
