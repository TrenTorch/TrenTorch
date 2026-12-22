---
name: lm-sparse-autoencoder
title: Sparse Autoencoders
tags: [interpretability, sparse-autoencoder, features]
difficulty: Advanced
---

## Statement

### The problem, from first principles

Individual neurons in a language model are hard to read because the model packs many more concepts into its activations than it has dimensions (**superposition**), so each neuron responds to a mixture. A **sparse autoencoder** (SAE) tries to unpack them. It maps an activation vector up into a much wider layer of feature activations, keeps only a few of them active through a sparsity penalty, and reconstructs the original activation from those few features. If it works, each feature fires on one recognizable concept. The training objective is a trade-off: reconstruct well, but explain each activation with as few features as possible.

### From theory to code

Implement `sae_forward` and `sae_loss`.

### Constraints

- `x` has shape `(n, d)`. The encoder is `f = relu((x - b_dec) @ W_enc + b_enc)` with `W_enc` of shape `(d, m)`. The decoder is `x_hat = f @ W_dec + b_dec` with `W_dec` of shape `(m, d)`.
- `sae_forward(x, W_enc, b_enc, W_dec, b_dec)` returns `(x_hat, f)`.
- `sae_loss(x, x_hat, f, l1_coeff)` returns `mse + l1_coeff * l1` where `mse` is the mean over examples of the **sum** over dimensions of `(x - x_hat) ** 2`, and `l1` is the mean over examples of the sum of `|f|` over features. Return a Python float.
- `m > d` is expected (an overcomplete dictionary).

### Hints

<details>
<summary>Hint 1</summary>

Subtracting the decoder bias before encoding centres the input and is a common design choice that makes `b_dec` the model's estimate of the mean activation.

</details>

<details>
<summary>Hint 2</summary>

`f` is non-negative after the ReLU, so `|f|` is just `f`.

</details>

## Theory

### The simple version

Think of a paint shop with a large shelf of tins. Almost any color can be mixed from only a few tins at a time. The sparsity penalty is a small fee each time a tin is opened, so the mixer uses as few tins as it can. The tins that end up matching recognizable colors are the features.

### The formula

Given an activation vector $x$ of length $d$, a sparse autoencoder with $m$ features (where $m > d$) computes:

$$
f = \text{ReLU}\big((x - b_d) W_e + b_e\big), \qquad \hat x = f W_d + b_d
$$

$W_e$ is a $d \times m$ encoder matrix, $b_e$ is the encoder bias, $W_d$ is an $m \times d$ decoder matrix, and $b_d$ is the decoder bias. The ReLU sets any negative value to zero: $\text{ReLU}(z) = \max(z, 0)$. The vector $f$ holds the feature activations, and $\hat x$ is the reconstruction of $x$.

Training balances two goals in one loss:

$$
\mathcal{L} = \mathbb{E}\lVert x - \hat x\rVert_2^2 + \lambda\,\mathbb{E}\lVert f\rVert_1
$$

The first term penalizes reconstruction error, where $\lVert v\rVert_2^2$ is the sum of squared entries. The second term is the L1 norm, the sum of the absolute values of the features. Because the features are not negative after the ReLU, this is just their sum. L1 is a smooth stand-in for counting how many features are active. The coefficient $\lambda$ sets the balance: larger values give sparser features and worse reconstructions. The symbol $\mathbb{E}$ means an average over the examples.

Many training recipes also keep each decoder row at unit length, so the penalty cannot be dodged by shrinking $f$ and growing $W_d$. The lesson's code does not enforce this.

### Worked example

Use $x = [1, 2]$ with $m = 3$ features and zero decoder bias. The encoder bias is $b_e = [0, 0, -5]$. Each feature has one column of encoder weights: feature 1 uses $[1, 0]$, feature 2 uses $[-1, 1]$, and feature 3 uses $[0, 1]$.

Pre-activations, before the ReLU:

- Feature 1: $1 \times 1 + 2 \times 0 = 1$.
- Feature 2: $1 \times (-1) + 2 \times 1 = 1$.
- Feature 3: $1 \times 0 + 2 \times 1 - 5 = -3$.

After the ReLU: $f = [1, 1, 0]$. Feature 3 is switched off.

Each feature writes a direction into the reconstruction. Feature 1 writes $[1, 0]$, feature 2 writes $[0, 1]$, and feature 3 writes $[1, 1]$. So:

$$
\hat x = 1 \times [1, 0] + 1 \times [0, 1] + 0 \times [1, 1] = [1, 1]
$$

The reconstruction error is $x - \hat x = [0, 1]$, with squared sum $0^2 + 1^2 = 1$. With one example, the mean is 1, so the reconstruction term is $1$.

The sparsity term is $|1| + |1| + |0| = 2$.

With $\lambda = 0.1$ the loss is $1 + 0.1 \times 2 = 1.2$.

Feature 3 costs nothing for this input because the ReLU turned it off. That is the sparsity effect the loss is trying to produce.

### Common mistakes

- **Forgetting the decoder bias before encoding.** The code subtracts $b_d$ first, so the encoder sees a centered input. Leaving that step out changes which features fire.
- **Treating L1 as an exact count.** L1 adds up the sizes of the features, so one large feature can cost more than several small ones. It is a stand-in for counting, not a count.
- **Tuning only for sparsity.** A very large $\lambda$ gives clean-looking features but a poor reconstruction. Check both numbers.
- **Assuming one feature equals one neuron.** Features are directions in activation space. They are usually spread across many neurons, which is the reason sparse autoencoders are used at all.
### How this is done in practice

Several labs and open-source projects train SAEs on residual stream or MLP activations of large models, then label each feature by the text that activates it most strongly. Some recent versions replace the L1 penalty with a TopK rule that keeps only the $k$ largest feature activations.
### Sources

- [Towards Monosemanticity](https://transformer-circuits.pub/2023/monosemantic-features/index.html)
- [Sparse Autoencoders Find Highly Interpretable Features in Language Models](https://arxiv.org/abs/2309.08600)

## Explanation

The forward pass is two affine maps with a ReLU between them. The loss separates the two competing goals so their balance is a single coefficient, which is the main knob when training a real SAE: raise it for sparser, more interpretable features and lower it for better reconstruction.
