---
name: lm-direct-logit-attribution
title: Direct Logit Attribution
tags: [interpretability, attribution, residual-stream]
difficulty: Advanced
---

## Statement

### The problem, from first principles

The final residual stream is a **sum**: the embedding plus the output of every attention head and MLP layer, each added in turn. The final logits are a linear function of that sum, apart from the normalization scale. That means the logit difference between a correct and an incorrect answer token splits exactly into one contribution per component. Direct logit attribution reads those contributions off: positive for components pushing toward the correct answer, negative for those pushing away. It is the cheapest circuit-finding tool because it needs a single forward pass and no interventions, though it only sees _direct_ effects on the output, not effects mediated by later layers.

### From theory to code

Implement `direct_logit_attribution` and `attribution_total`.

### Constraints

- `components` has shape `(C, d)`: the vectors each component wrote into the final-position residual stream. `W_U` has shape `(d, V)`. `correct` and `wrong` are token ids. `scale` is the scalar final-normalization divisor (the final stream is `sum(components) / scale`).
- `direct_logit_attribution(components, W_U, correct, wrong, scale)` returns a length-`C` array: for each component, `(component @ (W_U[:, correct] - W_U[:, wrong])) / scale`.
- `attribution_total(contributions)` is the sum, which equals the logit difference of the full stream.
- Ignore any normalization gain or bias: the unembedding is exactly `W_U`.

### Hints

<details>
<summary>Hint 1</summary>

First build the direction `W_U[:, correct] - W_U[:, wrong]`, then take one matrix-vector product with the components.

</details>

<details>
<summary>Hint 2</summary>

Because the contributions are linear, they must sum to the logit difference of `components.sum(axis=0) / scale`.

</details>

## Theory

### The simple version

A restaurant bill is the sum of its items. The itemized receipt shows what each dish added to the total, and a dish with a negative price took money off. The receipt does not say why the kitchen cooked each dish. Direct logit attribution reads the receipt for a model's answer. It shows how much each part of the model pushed the correct answer up or down.

### The formula

The final residual stream is a sum. It starts with the token embedding and then adds the output of each attention head and each MLP layer. Call these pieces $x_c$, where $c$ indexes the components. The final stream is $\sum_c x_c$.

The final step divides the stream by a scale $s$ (computed from the input) and then multiplies by the unembedding. Let $u_a$ be the column of $W_U$ for token $a$. The logit difference between answer $a$ and answer $b$ is:

$$
\text{logit}_a - \text{logit}_b = \frac{1}{s}\Big(\sum_{c} x_c\Big)^\top (u_a - u_b) = \sum_c \underbrace{\frac{x_c^\top (u_a - u_b)}{s}}_{\text{DLA}_c}
$$

Each $\text{DLA}_c$ is the part of the logit difference that component $c$ contributes directly. It is positive if the component pushes toward $a$ and negative if it pushes toward $b$. The split is exact only because the same $s$ is used for every component. The real final norm also has a gain $g$ and possibly a bias. The lesson drops both. The gain can be folded into $W_U$, and a bias is a constant that belongs to no single component.

### Worked example

Use $d = 2$. Token $a$ (the correct answer) has unembedding column $u_a = [2, 0]$. Token $b$ (the wrong answer) has $u_b = [0, 1]$. So $u_a - u_b = [2, -1]$. Use scale $s = 2$.

Three components write into the final position:

| Component | Vector $x_c$ | Dot with $[2, -1]$ | Divided by $s = 2$ |
|---|---|---|---|
| Attention head | $[1.0, 0.5]$ | $2.0 - 0.5 = 1.5$ | $0.75$ |
| MLP | $[-0.5, 0.2]$ | $-1.0 - 0.2 = -1.2$ | $-0.60$ |
| Embedding | $[0.5, 0.5]$ | $1.0 - 0.5 = 0.5$ | $0.25$ |

Sum of the contributions: $0.75 - 0.60 + 0.25 = 0.40$.

Check against the full stream. The three vectors add to $[1.0, 1.2]$. Divide by 2 to get $[0.5, 0.6]$. Its logits are $a = 0.5 \times 2 + 0.6 \times 0 = 1.0$ and $b = 0.5 \times 0 + 0.6 \times 1 = 0.6$. The difference is $1.0 - 0.6 = 0.4$, which matches the sum of the contributions.

### Common mistakes

- **Using a different scale per component.** Each piece must be divided by the same $s$. If each part is normalized separately, the parts stop adding up to the total.
- **Reading DLA as cause.** A component with a large contribution may not matter in a causal test. A component with zero direct contribution can still change the output through later layers. DLA only sees direct effects.
- **Treating a negative value as an error.** A negative contribution is correct. It means the component pushes away from the correct answer.
- **Skipping the check.** The contributions must add up to the logit difference of the full stream. If they do not, the vectors or the scale are wrong.
### How this is done in practice

TransformerLens provides `decompose_resid` and `apply_ln_to_stack` to split a cache into a stack of component outputs. Attribution plots over attention heads are a common first step when looking for the heads that matter for a task. Real models add structure per head and per position. A component can also have an attribution near zero and still matter, because its effect on the output runs through later layers, which DLA does not count.

### Sources

- [A Mathematical Framework for Transformer Circuits](https://transformer-circuits.pub/2021/framework/index.html)
- [Locating and Editing Factual Associations in GPT](https://arxiv.org/abs/2202.05262)

## Explanation

One matrix-vector product gives every component's contribution at once. The linearity check, `sum(contributions) == logit_diff(total stream)`, is the best test of both correctness and understanding.
