---
name: research-ouro-entropy-exit-loss
title: 'Looped Language Models: Stage I & II Losses'
tags: [research-papers, transformers, llm, reasoning]
difficulty: Advanced
---

## Statement

### The problem, from first principles

Training an adaptive exit gate naively fails: early in pre-training it collapses onto step `1` (under-training deeper loops), while later it has no grounded signal for when extra computation has stopped paying off. Ouro resolves both phases cleanly via a **Stage I entropy-regularized loss** and a **Stage II marginal-improvement BCE objective**.

### From theory to code

Implement two scalar objective functions:

1. `stage1_entropy_loss(step_losses, lambdas, beta=0.05)`: compute the survival exit PMF `p` from `lambdas`, take the expected loss `sum_t p_t * ell_t`, and subtract `beta * H(p)` where `H(p) = -sum_t p_t log(p_t)` (equivalent up to constant `beta * ln(T_max)` to KL regularization toward a uniform prior). Return the batch mean scalar `float`.
2. `stage2_adaptive_loss(step_losses, lambdas, k=50.0, gamma=0.005)`: compute non-negative step improvements `I^(t) = max(0, ell^(t-1) - ell^(t))` for `t = 2..T_max`, soft continuation targets `w^(t) = sigmoid(k * (I^(t) - gamma))`, and mean binary cross-entropy comparing `lambdas[:, 1:]` against stop target `1.0 - w`.

### Constraints

- Guard all `np.log` calls with `eps = 1e-12` and mask `pmf > 0` in entropy so deterministic exit distributions (`pmf = [1, 0, ...]`) never produce `NaN`.
- Return Python `float`s; do not mutate inputs; use only `numpy`.

### Hints

<details>
<summary>Hint 1</summary>

In Stage I, `np.where(pmf > 0, pmf * np.log(np.clip(pmf, 1e-12, 1.0)), 0.0)` cleanly avoids `0 * -inf`. In Stage II, slice `step_losses[:, :-1] - step_losses[:, 1:]` for `I^(t)`, compute continuation probability `w = _sigmoid(k * (I - gamma))`, and score `stop_target = 1.0 - w` against `lambdas[:, 1:]`.

</details>

## Theory

### The simple version

During pre-training (Stage I), Ouro pays an entropy bonus so every loop step keeps receiving gradient signal rather than collapsing early. Once the backbone freezes (Stage II), the gate simply learns: if taking another loop didn't reduce cross-entropy by at least `0.005` nats, emit a high stop probability.

### The formula

$$\mathcal{L}_{\mathrm{I}} = \sum_{t=1}^{T_{\max}} p_\phi(t)\,\ell^{(t)} - \beta H(p_\phi), \qquad w^{(t)} = \sigma\bigl(k(\max(0, \ell^{(t-1)} - \ell^{(t)}) - \gamma)\bigr)$$

### How NumPy/PyTorch actually implements this

Ouro anneals `beta = 0.1` (`T_max = 8`, 3T tokens) to `beta = 0.05` (`T_max = 4`, 3T tokens) in Stage I, then detaches all backbone gradients (`I_{stop}`) in Stage II with `k = 50.0, gamma = 0.005` to calibrate adaptive Q-exit thresholds cleanly.

## Explanation

These two coupled losses separate *depth exploration* (learning useful representations across every loop step during pre-training) from *calibrated halting* (stopping once latent computation hits diminishing returns).
