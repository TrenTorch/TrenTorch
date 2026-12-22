---
name: dist-gradient-accumulation
title: 'Gradient Accumulation'
tags: [distributed]
difficulty: Advanced
---

## Statement

### The problem

Gradient accumulation sums the gradients of several micro-batches before one optimizer step. If every micro-batch has the **same** size, the plain average of their gradients equals the gradient of the big batch. If the micro-batches have **different sizes** (the last batch of an epoch, or sequences of different length), the plain average is **wrong**: a micro-batch of 1 sample would count as much as one of 31.

Each micro-batch gradient is the **mean** over its own samples. The correct combination weighs each gradient by the number of samples that produced it.

Implement three functions. The signatures are already in the editor.

- `solve(grads, sizes)` returns the gradient of the whole batch: the average of `grads` weighted by `sizes`, `sum(g_i * n_i) / sum(n_i)`. Gradients are floats or NumPy arrays of the same shape. The result is a new object.
- `scale_loss(loss, accum_steps)` returns the loss divided by `accum_steps`, which is what you call `backward()` on when all micro-batches have the same size, so that the accumulated gradient is already the average.
- `optimizer_steps(micro_batches, accum_steps)` returns how many optimizer steps are made in one epoch of `micro_batches` micro-batches, if a step is taken after every `accum_steps` micro-batches **and** after the final, possibly shorter, group.

### Example

```python
solve([1.0, 4.0], [1, 3])     # (1*1 + 4*3) / 4 = 3.25  (the plain average would be 2.5)
scale_loss(8.0, 4)            # 2.0
optimizer_steps(10, 4)        # 3: steps after micro-batches 4, 8 and 10
```

### Constraints

- At least one micro-batch, all sizes positive. Inputs are not modified.
- `accum_steps >= 1`, `micro_batches >= 0`.

### Hints

<details>
<summary>Hint 1</summary>

Do not accumulate in place with `+=` on the first array you were given: that changes the caller's data. Start from `grads[0] * sizes[0]`, which makes a new object.

</details>

<details>
<summary>Hint 2</summary>

`optimizer_steps` is a ceiling division: `(micro_batches + accum_steps - 1) // accum_steps`.

</details>

## Theory

### The simple version

Averaging exam results of classes of different sizes. The average of the class averages is not the school average, unless every class has the same number of students. You must weigh each class by its size.

### Key principles

- The gradient of a **mean** loss over a batch is the mean of the per-sample gradients, so combining micro-batches means weighting by sample count.
- With the mean over a micro-batch of `n_i` samples, `g_i = (1 / n_i) * sum of per-sample gradients`, so `n_i * g_i` is the sum of the per-sample gradients, and the total sum divided by the total count is the exact full-batch gradient.
- For language models the "size" is the number of **tokens** that count in the loss, not the number of sequences.
- Dividing the loss by `accum_steps` is a shortcut valid only for equal sizes; for unequal sizes use the weighted form, or divide by the total token count of the step.
- The optimizer, learning rate schedule and gradient clipping all count **optimizer steps**, not micro-batches.

## Explanation

`solve` accumulates `g * n` for every micro-batch into a new object and divides by the total size. `scale_loss` is a plain division. `optimizer_steps` rounds `micro_batches / accum_steps` up, because the last, shorter group still produces a step.
