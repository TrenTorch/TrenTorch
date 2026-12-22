---
name: dist-gradient-accumulation-mechanics
title: Gradient Accumulation
tags: ['dist']
difficulty: Intermediate
---

## Statement

### The problem

You want to train with a batch of 256 examples, but your GPU only holds 32 at a time. **Gradient accumulation** gives the same update: run 8 micro-batches of 32, add up their gradients without updating the weights, and take one optimizer step after the 8th.

Implement the class `GradAccumulator`. The class and signatures are already in the editor.

- `GradAccumulator(accum_steps)`: collects the gradients of `accum_steps` micro-batches. `accum_steps >= 1`.
- `backward(grad)`: adds one micro-batch gradient (a float or a NumPy array). It returns `None` for the first `accum_steps - 1` calls. On the `accum_steps`-th call it returns the **average** of the collected gradients (the sum divided by `accum_steps`) and starts over with an empty buffer.
- `pending` (a property): how many micro-batch gradients are in the buffer now.

And the function `effective_batch(micro_batch, accum_steps, workers=1)`, which returns the batch size one optimizer step really sees: `micro_batch * accum_steps * workers`.

### Example

```python
acc = GradAccumulator(3)
acc.backward(1.0)     # None
acc.backward(2.0)     # None
acc.backward(6.0)     # 3.0, the average of 1, 2 and 6
acc.pending           # 0: ready for the next step
effective_batch(32, 8, workers=4)   # 1024
```

### Constraints

- A returned gradient is a new object. Later calls must not change it, and the caller's own arrays must not be changed.
- Gradients added to one accumulator all have the same shape.

### Hints

<details>
<summary>Hint 1</summary>

Do not write `self.total += grad` on an array: that changes the **first** array the caller passed in, because NumPy adds in place. Write `self.total = self.total + grad` (or copy) instead.

</details>

<details>
<summary>Hint 2</summary>

Dividing by `accum_steps` at the end gives the same result as the full-batch mean only when every micro-batch has the same size.

</details>

## Theory

### The simple version

Filling a big water tank with a small bucket. You cannot carry the whole tank at once, but 8 trips with a bucket put the same water in it. The weights are changed only once the tank is full.

### Key principles

- Accumulation trades **time for memory**: the activations of only one micro-batch are alive at any moment.
- For the update to be the same as a large batch, the loss of each micro-batch must be a **mean**, and the sum of micro-batch gradients must be divided by the number of steps (or each loss scaled by `1 / accum_steps`).
- The optimizer step, the learning-rate schedule and the weight decay count in **optimizer steps**, not micro-batches.
- In data parallel training, the effective batch also grows with the number of workers; gradients are averaged across workers (an all-reduce) only once per optimizer step, so the communication is cheaper too.
- Layers that depend on the batch statistics (such as BatchNorm) do not behave exactly the same, because they only see the micro-batch.

## Explanation

The class keeps a `total` (or `None`) and a counter. `backward` adds the gradient with a non-in-place addition, increments the counter and, when the counter reaches `accum_steps`, returns `total / accum_steps` and resets the state. `pending` returns the counter. `effective_batch` multiplies the three numbers.
