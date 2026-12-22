---
name: inference-distillation
title: 'Knowledge Distillation'
tags: [inference]
difficulty: Advanced
---

## Statement

### The problem

**Knowledge distillation** trains a small **student** model to imitate a large **teacher**. The student learns from the teacher's full probability distribution, not only from the hard label, because "this is a cat, a little like a dog, nothing like a car" carries more information than "cat".

The teacher's and the student's output **logits** are turned into probabilities with a **temperature** `T`: `softmax(logits / T)`. A higher `T` makes the distribution softer and shows the relations between the classes.

The distillation loss for a batch is

`loss = alpha * T**2 * KL(teacher_T || student_T) + (1 - alpha) * CE(student, labels)`

where `KL` is the mean over the batch of `sum(p * (log p - log q))`, `CE` is the usual cross-entropy of the student's `T = 1` softmax against the true labels (mean over the batch), and `T**2` keeps the gradient scale of the soft term comparable.

Implement four functions. The signatures are already in the editor. Logits are NumPy arrays of shape `(batch, classes)`.

- `softmax(logits, T=1.0)` returns the row-wise softmax of `logits / T`. It must be **numerically stable** (logits like `1000` must not overflow).
- `kl_divergence(p, q)` returns the mean over rows of `sum(p * (log(p) - log(q)))`, treating `0 * log(0)` as `0`.
- `cross_entropy(logits, labels)` returns the mean of `-log softmax(logits)[i, labels[i]]`.
- `solve(student, teacher, labels, T=2.0, alpha=0.5)` returns the distillation loss above.

### Example

When the student's logits equal the teacher's, the KL term is `0` and the loss is `(1 - alpha) * CE`. If `alpha = 0` the loss is the plain cross-entropy.

### Constraints

- `1 <= batch <= 10**4`, `2 <= classes <= 1000`, `T > 0`, `0 <= alpha <= 1`. Do not change the inputs.
- Use `np.log` and `np.exp`; no deep learning library.

### Hints

<details>
<summary>Hint 1</summary>

For a stable softmax subtract the row maximum before `exp`: `z = x - x.max(axis=1, keepdims=True)`.

</details>

<details>
<summary>Hint 2</summary>

`np.where(p > 0, p * (np.log(p) - np.log(q)), 0.0)` avoids `nan` from `0 * log(0)`, but compute `log` on a safe copy such as `np.where(p > 0, p, 1.0)` to avoid warnings.

</details>

## Theory

### The simple version

A student who learns from a teacher's worked solutions, including "this answer is almost right, but the sign is wrong", learns faster than one who only sees which answers were marked correct.

### Key principles

- The softened teacher distribution carries **dark knowledge**: the relative probabilities of the wrong classes show how classes relate.
- A higher temperature spreads the probability, so the small values of the wrong classes get a visible weight in the loss.
- The `T**2` factor compensates for the soft targets' gradients, which shrink by about `1 / T**2`.
- The hard-label term keeps the student anchored to the truth when the teacher is wrong; `alpha` balances the two.
- Distilled models such as DistilBERT keep most of the accuracy with about half of the size and a large speedup, which is why distillation is a main tool for cheaper inference.

## Explanation

`softmax` subtracts the row maximum, exponentiates and normalises. `kl_divergence` sums `p * (log p - log q)` over classes with zeros handled, then averages over the batch. `cross_entropy` takes the log-softmax at the true labels. `solve` computes the temperature softmax of both models, the soft term with `T**2`, and mixes it with the hard term by `alpha`.
