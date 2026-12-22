---
name: lm-linear-probe
title: Linear Probes
tags: [interpretability, probing, logistic-regression]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Does a model's hidden state _contain_ some property, say whether a sentence is in the past tense or whether a number is even? A **linear probe** answers by training the simplest possible classifier, a logistic regression, on frozen activations. If a linear map can read the property off the hidden state, the model represents it in an easily accessible way. A probe is only as informative as it is simple: a powerful probe could learn the property itself rather than read it, so interpretability work keeps probes linear and compares against a control. You will build the probe from scratch with gradient descent and an L2 penalty.

### From theory to code

Implement `train_linear_probe` and `probe_accuracy`.

### Constraints

- `X` has shape `(n, d)` and `y` holds 0/1 labels. The probe is `p = sigmoid(X @ w + b)`.
- `train_linear_probe(X, y, steps, lr, l2)` starts from `w = 0` and `b = 0` and performs `steps` full-batch gradient-descent updates on the mean cross-entropy plus `0.5 * l2 * ||w||^2` (the bias is not penalized). Return `(w, b)`.
- The gradient of the data term is `X.T @ (p - y) / n` for `w` and `mean(p - y)` for `b`. The penalty adds `l2 * w` to the weight gradient.
- `probe_accuracy(X, y, w, b)` is the fraction of examples where `(X @ w + b > 0)` equals `y`.
- Use a stable sigmoid.

### Hints

<details>
<summary>Hint 1</summary>

The sigmoid of a large negative number overflows `exp`; use `0.5 * (1 + np.tanh(z / 2))`.

</details>

<details>
<summary>Hint 2</summary>

Writing the gradient with the residual `p - y` is the same expression you used for the bigram network.

</details>

## Theory

### The simple version

Suppose you want to know whether a pile of documents is already sorted into two topics, and you do not want to read each one. You try one simple rule: a straight dividing line drawn through the documents, described by a few numbers. If that one line already separates the two topics, the sorting was already in the data. A linear probe does the same thing to a model's hidden state. It asks whether one straight line can tell two classes apart.

### The formula

The probe takes a hidden vector $x$ of length $d$ and outputs a probability that the property is present:

$$
p = \sigma(w^\top x + b), \qquad \sigma(z) = \frac{1}{1 + e^{-z}}
$$

Here $w$ is a weight vector of length $d$, $b$ is a single number called the bias, and $w^\top x$ is the dot product (multiply matching entries and add them up). The sigmoid $\sigma$ squashes any number into the range from 0 to 1. The probe predicts class 1 when $w^\top x + b > 0$, which is the same as $p > 0.5$.

Training minimizes the average cross-entropy (a measure of how wrong the probabilities are) plus an L2 penalty on the weights:

$$
\mathcal{L}(w, b) = -\frac{1}{n}\sum_i \big[y_i \ln p_i + (1-y_i)\ln(1-p_i)\big] + \frac{\lambda}{2}\lVert w\rVert^2, \quad p_i = \sigma(w^\top x_i + b)
$$

Here $n$ is the number of examples, $y_i$ is the 0 or 1 label, and $\lambda$ sets how strongly large weights are punished. The gradients are:

$$
\nabla_w \mathcal{L} = \tfrac{1}{n} X^\top (p - y) + \lambda w, \qquad \nabla_b \mathcal{L} = \tfrac{1}{n}\sum_i (p_i - y_i)
$$

Gradient descent moves each parameter a small step against its gradient: $w \leftarrow w - \eta\,\nabla_w\mathcal{L}$, where $\eta$ is the learning rate. The code calls $\eta$ `lr` and $\lambda$ `l2`. The bias is not penalized, and training starts from $w = 0$ and $b = 0$.

### Worked example

Use three examples with one feature each: $X = [1.0, -1.0, 2.0]$ and labels $y = [1, 0, 1]$. Start from $w = 0$ and $b = 0$, so every prediction is $\sigma(0) = 0.5$. Take one step with $\eta = 0.5$ and $\lambda = 0$.

Residuals $r = p - y$:

$$
r = [0.5 - 1,\; 0.5 - 0,\; 0.5 - 1] = [-0.5,\; 0.5,\; -0.5]
$$

Weight gradient:

$$
\frac{1}{3}\big(1 \times (-0.5) + (-1) \times 0.5 + 2 \times (-0.5)\big) = \frac{-2.0}{3} = -0.6667
$$

Bias gradient:

$$
\frac{1}{3}(-0.5 + 0.5 - 0.5) = -0.1667
$$

Update:

$$
w = 0 - 0.5 \times (-0.6667) = 0.3333, \qquad b = 0 - 0.5 \times (-0.1667) = 0.0833
$$

Check the scores $w x + b$. For $x = 1.0$ the score is $0.4167$. For $x = -1.0$ it is $-0.2500$. For $x = 2.0$ it is $0.7500$. The signs match the labels 1, 0, 1, so the accuracy is 3 out of 3 after one step.

### Common mistakes

- **Treating a high score as proof of use.** A probe only shows that the information is present in the hidden state. The model may never use it. Compare against a control, such as a probe on a randomly initialized model.
- **Using a strong probe.** A deep network can learn the task itself, so high accuracy says nothing about what the model stores. Keeping the probe linear is what makes the result meaningful.
- **Scoring on training data.** Accuracy on the examples used for training is optimistic. Hold out data, as the tests do.
- **Large feature values with a big learning rate.** Gradient steps can overshoot and the weights can blow up. Scale the features down or lower `lr`.
- **Computing the sigmoid naively.** For a large negative $z$, $e^{-z}$ overflows. The stable form $\sigma(z) = \tfrac{1}{2}\big(1 + \tanh(z/2)\big)$ gives the same value without the overflow.

### How this is done in practice

Probing studies often take cached activations from one chosen layer and token position, fit a logistic regression on them, and report held-out accuracy next to a baseline, such as a probe on a randomly initialized model. Scikit-learn's `LogisticRegression` does the same kind of fit with more solvers and options than this lesson's code. Two variants matter in practice. The _difference of means_ direction is the same idea used for steering vectors. _Control tasks_ assign random labels to the same inputs, to estimate how much a probe can memorize on its own.

### Sources

- [Understanding intermediate layers using linear classifier probes](https://arxiv.org/abs/1610.01644)
- [Representation Engineering: A Top-Down Approach to AI Transparency](https://arxiv.org/abs/2310.01405)

## Explanation

Training is plain gradient descent on a convex objective, so it converges to the global optimum for small enough `lr`. The L2 term keeps the weights bounded on perfectly separable data, where the unpenalized solution runs off to infinity.
