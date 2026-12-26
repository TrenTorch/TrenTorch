---
name: research-ouro-q-exit-gating
title: 'Looped Language Models: Q-Exit Gating'
tags: [research-papers, transformers, llm, reasoning]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

An adaptive loop produces an instantaneous stopping hazard `lambda_t` in `(0, 1)` at every iteration `t`. Because those hazards occur conditionally on having reached step `t` without stopping earlier, converting them into a valid categorical distribution requires a **survival product**, followed at test time by Ouro's **Q-exit** cumulative threshold rule.

### From theory to code

Implement `compute_exit_distribution(lambdas, q)`:

- Given `lambdas` of shape `(B, T_max)` and confidence threshold `q` in `(0, 1]`, compute survival probabilities `S_t = prod_{j=1..t} (1 - lambda_j)` starting from `S_0 = 1`.
- Compute the exit PMF `pmf[:, t] = lambdas[:, t] * S` for `t < T_max - 1` and assign all remaining surviving probability `S` to the final step `T_max - 1`.
- Compute `cdf = cumsum(pmf, axis=-1)` and return `(pmf, cdf, exit_steps)` where `exit_steps` is the 1-indexed first step where `cdf >= q`.

### Constraints

- `pmf` rows must sum exactly to `1.0` even when early hazards are all `0.0` or `T_max == 1`.
- Guard cumulative floating rounding near `q = 1.0` (`cdf >= q - 1e-12` and force `cdf[:, -1] = 1.0`).
- Do not mutate `lambdas`; use only `numpy`.

### Hints

<details>
<summary>Hint 1</summary>

Loop `for t in range(t_max - 1):` updating `pmf[:, t] = lambdas[:, t] * survival` and `survival *= (1.0 - lambdas[:, t])`. Afterward set `pmf[:, -1] = survival`, form `cdf = np.cumsum(pmf, axis=-1)` with `cdf[:, -1] = 1.0`, and find `np.argmax(cdf >= q - 1e-12, axis=-1) + 1`.

</details>

## Theory

### The simple version

Survival weighting turns independent coin flips at each loop iteration into an exact stick-breaking probability distribution that always adds up to 1 across `1..T_max`. Raising `q` forces the model to accumulate higher confidence before stopping.

### The formula

$$S_t = \prod_{j=1}^{t}(1 - \lambda_j), \qquad p_\phi(t \mid x) = \begin{cases} \lambda_t S_{t-1} & t < T_{\max} \\ S_{T_{\max}-1} & t = T_{\max} \end{cases}, \qquad t_{\mathrm{exit}} = \min\{m : F_m \ge q\}$$

### How NumPy/PyTorch actually implements this

During batched GPU generation, tokens exit dynamically once their cumulative exit score reaches `q`, saving average loop iterations on straightforward tokens while spending all `T_max` passes on harder reasoning tokens.

## Explanation

Q-exit provides a single continuous knob trading latency against accuracy on a frozen pre-trained checkpoint—connecting early-exit hazard training directly to adaptive compute deployment.
