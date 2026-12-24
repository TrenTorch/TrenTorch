---
name: lm-steering-vectors
title: Steering Vectors
tags: [interpretability, activation-steering, residual-stream]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

If a hidden state contains a direction that encodes a concept, you can push the model along that direction and change its behavior without any training. The standard recipe finds the direction from contrast pairs. Run the model on prompts that show the concept and on matching prompts that do not, record the residual stream at some layer, and take the **difference of the mean activations**. Adding a multiple of that vector to the residual stream at inference time steers generation toward the concept, and subtracting it steers away. The multiplier controls strength: too small does nothing and too large breaks fluency.

### From theory to code

Implement `steering_vector` and `apply_steering`.

### Constraints

- `pos_acts` and `neg_acts` are `(n, d)` and `(m, d)` activation arrays from contrast prompts. `steering_vector(pos_acts, neg_acts, normalize)` returns `mean(pos) - mean(neg)`, divided by its L2 norm when `normalize=True` (and left alone if the norm is zero).
- `apply_steering(resid, v, alpha, positions=None)` returns a copy of `resid` (shape `(T, d)`) with `alpha * v` added at the listed token positions, or at all positions when `positions is None`.
- The input `resid` must not be modified.
- `positions` is a list of integer indices.

### Hints

<details>
<summary>Hint 1</summary>

Slice assignment on a copy: `out[positions] += alpha * v` works for a list of positions without repeats.

</details>

<details>
<summary>Hint 2</summary>

Normalizing makes `alpha` comparable between layers whose activations have different scales.

</details>

## Theory

### The simple version

Imagine a dial in the model's head labelled "formal to casual". Record the model's internal state over many formal sentences and average it. Do the same for casual sentences. The difference between the two averages points along the dial. To turn the dial, add a scaled copy of that difference to the model's state while it runs. No retraining is needed.

### The formula

Let $\bar h_{+}$ be the average activation over prompts that show the concept, and $\bar h_{-}$ the average over matched prompts that do not. The steering vector is the difference of these averages, scaled to length 1:

$$
v = \frac{\bar h_{+} - \bar h_{-}}{\lVert \bar h_{+} - \bar h_{-}\rVert}
$$

The double bars mean length, the square root of the sum of squared entries, so $\lVert v\rVert = 1$. During generation, each token state $h_t$ is changed by a scaled copy of $v$:

$$
h'_t = h_t + \alpha\, v
$$

The number $\alpha$ is the strength. A positive $\alpha$ pushes toward the concept and a negative one pushes away.

The projection $h^\top v$ is one number that says how far the state points along the concept. Because $v^\top v = 1$, adding $\alpha v$ raises that projection by exactly $\alpha$. This is why probing and steering are two sides of one idea: a difference-of-means probe reads the same direction that the steering vector writes into.

### Worked example

Use two-number states. The concept prompts give activations $[2, 0]$ and $[4, 2]$. The matched prompts give $[1, 1]$ and $[1, 1]$.

Averages:

$$
\bar h_{+} = \big(\tfrac{2+4}{2},\; \tfrac{0+2}{2}\big) = (3, 1), \qquad \bar h_{-} = (1, 1)
$$

Difference: $(3 - 1,\; 1 - 1) = (2, 0)$. Its length is $\sqrt{2^2 + 0^2} = 2$, so $v = (2, 0)/2 = (1, 0)$.

Now take one token state $h = [0.5, 0.2]$. Its projection on $v$ is $0.5 \times 1 + 0.2 \times 0 = 0.5$.

Apply $\alpha = 3$: $h' = [0.5 + 3 \times 1,\; 0.2 + 3 \times 0] = [3.5, 0.2]$. The new projection is $3.5$, which is exactly $0.5 + 3$. The second number did not change, because $v$ has no second part.

With $\alpha = -3$, the same state becomes $[-2.5, 0.2]$, which moves it away from the concept.

### Common mistakes

- **Too large an alpha.** Fluency breaks down. Too small and nothing changes. Choose $\alpha$ by testing outputs on held-out prompts.
- **Unmatched contrast prompts.** If the positive and negative prompts also differ in topic or length, the vector picks up those differences too. Keep the pairs as similar as possible apart from the concept.
- **Averaging very few examples.** Two prompts give a noisy direction. Real work uses many.
- **Adding to every position by accident.** Steering all positions also changes how the prompt itself is processed. Pass `positions` when only some tokens should change.
- **Reusing a vector across layers.** Normalizing helps with scale, but a direction found at one layer does not automatically mean the same thing at another.

### How this is done in practice

Methods such as activation addition and representation engineering add the vector with a forward hook at one chosen layer. In PyTorch, `register_forward_hook` attaches a function that runs when a layer produces its output. Layer choice, the set of token positions and $\alpha$ are tuned by experiment, usually against a held-out behavior measure, because no formula picks them in advance.

### Sources

- [Steering Language Models With Activation Engineering](https://arxiv.org/abs/2308.10248)
- [Representation Engineering: A Top-Down Approach to AI Transparency](https://arxiv.org/abs/2310.01405)

## Explanation

The vector is the difference between two centroids and the application is a masked addition. Because addition on a copy touches only the requested positions, the same vector can steer only the prompt, only the generated tokens, or everything.
