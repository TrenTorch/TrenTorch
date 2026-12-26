---
name: research-ouro-recurrent-step-forward
title: 'Looped Language Models: Recurrent Step Forward'
tags: [research-papers, transformers, llm, reasoning]
difficulty: Beginner
---

## Statement

### The problem, from first principles

Standard transformers add reasoning capacity by adding distinct layers, multiplying stored parameters. **Ouro** (Zhu et al., 2025) replaces extra unique depth with recurrent iteration: the exact same `L`-layer causal stack is invoked `T_max` times in latent space, stabilized with **Sandwich RMSNorm** and monitored after each pass by an exit gate.

### From theory to code

Implement `recurrent_loop_forward(h0, layers, w_gate, b_gate, t_max, eps=1e-6)`:

- Starting from `h = h0` of shape `(B, D)`, repeat `t_max` times over the list `layers`.
- Inside each layer update `u = _rmsnorm(h, layer['norm_in'])`, evaluate SwiGLU `ff = (silu(u @ w_gate) * (u @ w_up)) @ w_down`, and apply post-branch normalization: `h = h + _rmsnorm(ff, layer['norm_out'])`.
- Record each step's final hidden state `states[:, step, :] = h` and exit hazard `lambdas[:, step] = sigmoid(h @ w_gate + b_gate)`.

### Constraints

- Do not mutate `h0`, `w_gate`, or arrays in `layers`.
- Return `(states, lambdas)` with shapes `(B, t_max, D)` and `(B, t_max)`.
- Use only `numpy`.

### Hints

<details>
<summary>Hint 1</summary>

Copy `h0` into working state `h = np.asarray(h0, dtype=float).copy()`, pre-allocate `states` and `lambdas`, loop `for step in range(t_max):` then `for layer in layers:`, applying `_rmsnorm` both before and after SwiGLU before adding `h`.

</details>

## Theory

### The simple version

Repeating shared transformer blocks many times can cause residual stream norms to blow up under standard pre-norm. Sandwich RMSNorm wraps every residual branch on both entry and exit so iterative states stay well-conditioned across arbitrary loop depths.

### The formula

$$h^{(t)} = \mathcal{M}^L\bigl(h^{(t-1)}\bigr), \qquad \lambda_t = \sigma\bigl(h^{(t)} w_{\text{gate}} + b_{\text{gate}}\bigr)$$

### How NumPy/PyTorch actually implements this

Ouro executes its shared 24-layer (1.4B) or 48-layer (2.6B) PyTorch `nn.ModuleList` inside a `for t in range(T_max):` loop, enabling full backpropagation through time during pre-training and truncated/KV-shared execution at test time.

## Explanation

Weight-tied looping decouples stored parameter memory from total effective depth (`L * T_max`), allowing a 1.4B model with `24 * 4 = 96` effective layers to compete with dense 4B models on mathematical and logical reasoning.
