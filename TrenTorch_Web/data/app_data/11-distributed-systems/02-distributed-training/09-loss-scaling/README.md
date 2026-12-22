---
name: dist-loss-scaling-underflow
title: Loss Scaling for Underflow
tags: ['dist']
difficulty: Intermediate
---

## Statement

### The problem

In `float16`, any number smaller than about `6e-8` becomes exactly `0`. Many gradients in a network are that small, so they **underflow** and the layers stop learning. **Loss scaling** multiplies the loss by a large factor `S` before the backward pass. By the chain rule every gradient is `S` times bigger, so it stays representable. Before the optimizer step the gradients are divided by `S` again.

If `S` is too big, the scaled gradients **overflow** to `inf` or `nan`. A **dynamic** loss scaler handles this: it skips the step and halves `S` when it sees an overflow, and doubles `S` after a stretch of good steps.

Implement the class `LossScaler`. The class and signatures are already in the editor.

- `LossScaler(scale=1024.0, growth_factor=2.0, backoff_factor=0.5, growth_interval=3)` sets `scale` (a public attribute) and a counter of good steps in a row.
- `scale_loss(loss)` returns `loss * scale`.
- `unscale(grads)` returns the gradients (a NumPy array) divided by `scale`, as `float32`.
- `update(grads)` is called with the scaled gradients after the backward pass. It decides what happens with this step:
  - If any entry of `grads` is `inf` or `nan`: **skip the step**, multiply `scale` by `backoff_factor`, reset the good-step counter to 0 and return `False`.
  - Otherwise: add 1 to the counter. When the counter reaches `growth_interval`, multiply `scale` by `growth_factor` and reset the counter to 0. Return `True` (the optimizer may step).

### Example

```python
s = LossScaler(scale=1024.0, growth_interval=2)
s.update(np.array([1.0, 2.0], dtype=np.float16))   # True,  counter 1
s.update(np.array([1.0, 2.0], dtype=np.float16))   # True,  scale grows to 2048.0
s.update(np.array([np.inf], dtype=np.float16))     # False, scale back to 1024.0
```

A gradient of `1e-8` is `0` in `float16`, but `1e-8 * 1024 = 1.02e-5` is not, and `unscale` gets back `1e-8` (to about 1 %).

### Constraints

- Do not change the arrays you are given.
- The scale must never be changed by `scale_loss` or `unscale`.

### Hints

<details>
<summary>Hint 1</summary>

`np.isfinite(grads).all()` is `True` when there is no `inf` or `nan`.

</details>

<details>
<summary>Hint 2</summary>

Convert to `float32` **before** dividing in `unscale`: dividing a `float16` array by `1024` would put you back in the range where small values underflow.

</details>

## Theory

### The simple version

Reading a very faint pencil mark: you hold a magnifying glass over it (scale up), read it, and then divide your reading by the magnification. Too strong a magnifier and the page is a blur (overflow), so you adjust it as you go.

### Key principles

- The range of `float16` is about `6e-8` to `65504`. Training gradients often sit in `1e-8 ... 1e-3`, partly below that range.
- Scaling the **loss** is enough: the chain rule scales all the gradients with it, with no change to the maths (apart from rounding).
- `bfloat16` has the range of `float32`, so it does not need loss scaling. That is a main reason for its popularity.
- A **dynamic** scaler finds the largest safe scale on its own: back off quickly on overflow, grow slowly (here every `growth_interval` good steps).
- An overflow step is **skipped** (no weight update), because the gradients are garbage. A few skipped steps at the start of training are normal.
- With data parallelism, the overflow check must be shared (reduced) across workers so that all of them skip together.

## Explanation

`update` checks `np.isfinite(grads).all()`. On a bad step it multiplies the scale by the back-off factor, zeroes the counter and returns `False`. On a good step it counts, and once the counter reaches `growth_interval` it multiplies the scale by the growth factor and zeroes the counter. `unscale` converts the gradients to `float32` first and then divides, so the small values keep their precision. `scale_loss` is a plain multiplication.
