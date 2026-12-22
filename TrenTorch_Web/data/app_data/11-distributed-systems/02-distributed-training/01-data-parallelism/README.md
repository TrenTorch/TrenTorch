---
name: dist-data-parallelism-gradient-avg
title: 'Data Parallelism: Gradient Averaging'
tags: ['dist']
difficulty: Intermediate
---

## Statement

### The problem

In **data parallel** training every worker holds a full copy of the model but sees a different slice of the batch. Each worker computes the gradient on its own slice, and then the workers **average** their gradients so that all copies take the same step and stay identical.

Take a linear model `prediction = X @ w` with the mean squared error loss

`loss = mean((X @ w - y) ** 2)`

whose gradient on a batch of `n` rows is `(2 / n) * X.T @ (X @ w - y)`.

Implement two functions. The signatures are already in the editor.

- `local_gradient(w, X, y)` returns the gradient on the rows it is given.
- `solve(w, X, y, workers)` splits the rows into `workers` **contiguous, equal** shards, computes `local_gradient` on each shard, and returns the average of the shard gradients. If `len(X)` is not divisible by `workers`, raise `ValueError`.

The result must equal the gradient of the loss on the whole batch.

### Example

```python
X = np.arange(8.0).reshape(4, 2)
y = np.array([1.0, 2.0, 3.0, 4.0])
w = np.array([0.5, -0.5])
solve(w, X, y, workers=2)       # same as local_gradient(w, X, y)
```

### Constraints

- `X` has shape `(n, d)`, `y` shape `(n,)`, `w` shape `(d,)`; `1 <= workers <= n`.
- Return a NumPy array of shape `(d,)`. Do not change the inputs.

### Hints

<details>
<summary>Hint 1</summary>

`X[k * m:(k + 1) * m]` is shard `k` when each shard has `m = n // workers` rows.

</details>

<details>
<summary>Hint 2</summary>

Averaging works only because the shards have **equal size**: the mean of the shard means is the mean of the whole batch. With unequal shards you would have to weigh each gradient by its size.

</details>

## Theory

### The simple version

Four friends each mark one quarter of the exams, then compare the average mistakes they found. If every friend marked the same number of exams, the average of the four averages is the average of all exams.

### Key principles

- Data parallelism scales the **batch size** with the number of workers: each worker does the same work on less data.
- After averaging, all replicas apply the same update, so the weights stay identical without ever being sent around.
- The communication is one **all-reduce** of the gradients per step (see the all-reduce question). It is the main cost, and frameworks overlap it with the backward pass.
- The result is mathematically the same as training on one machine with the full batch, apart from floating point rounding.
- It stops scaling when the model no longer fits on one device (then you need model parallelism or ZeRO) or the batch becomes too large for the training to work well.

## Explanation

`local_gradient` evaluates `(2 / n) * X.T @ (X @ w - y)` on the rows it gets. `solve` checks divisibility, slices `X` and `y` into `workers` consecutive blocks of the same size, calls `local_gradient` on each block and returns the mean of the gradients. Because each block's gradient is the mean over its own rows, and all blocks have the same size, the mean of them equals the mean over all rows.
