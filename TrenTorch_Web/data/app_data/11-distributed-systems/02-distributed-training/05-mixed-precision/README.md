---
name: dist-mixed-precision-training
title: Mixed-Precision Training
tags: ['dist']
difficulty: Intermediate
---

## Statement

### The problem

Half precision (`float16`) halves the memory and speeds up the maths, but it only has about 3 decimal digits. Near `1.0`, the gap between two neighbouring `float16` numbers is about `0.001`, so an update of `0.0001` is **rounded away** and the weight never changes.

**Mixed-precision training** fixes this: the forward and backward passes use `float16` copies, but the optimizer keeps a **master copy of the weights in `float32`** and applies the updates there.

Implement two functions. The signatures are already in the editor.

- `solve(master, grads, lr)` performs one mixed-precision SGD step. `master` is a `float32` array, `grads` a `float16` array of the same shape (as produced by the half precision backward pass). Compute `master - lr * grads` **in `float32`** (convert `grads` to `float32` first). Return `(new_master, half)`: the new `float32` master weights, and their `float16` copy for the next forward pass.
- `naive_fp16_step(weights, grads, lr)` is the version without a master copy. `weights` and `grads` are `float16`: compute `weights - lr * grads` and return it **as `float16`** (every step is rounded to half precision).

### Example

```python
w = np.array([1.0], dtype=np.float32)
g = np.array([0.1], dtype=np.float16)
for _ in range(100):
    w, half = solve(w, g, 0.001)       # each step moves w by 0.0001
w[0]                                   # about 0.99 (100 small steps added up)

h = np.array([1.0], dtype=np.float16)
for _ in range(100):
    h = naive_fp16_step(h, g, 0.001)
h[0]                                   # still 1.0: every update was rounded away
```

### Constraints

- Inputs have the same shape and are not modified.
- `new_master` has dtype `float32`, `half` and the naive result have dtype `float16`.
- `lr` is a Python float.

### Hints

<details>
<summary>Hint 1</summary>

`np.asarray(x, dtype=np.float32)` or `x.astype(np.float32)` converts. Convert `grads` **before** multiplying by `lr`, otherwise the product is rounded to half precision.

</details>

<details>
<summary>Hint 2</summary>

`new_master.astype(np.float16)` makes the half precision copy. Round the _master_ weights, never update the half copy.

</details>

## Theory

### The simple version

Keeping accounts in whole pounds while paying in pennies: each purchase is "rounded to nothing" and your balance never changes. The fix is to keep the exact ledger (the master copy) in pennies and only show the rounded figure on the statement.

### Key principles

- `float16` has a 10-bit mantissa (about 3 to 4 decimal digits) and a narrow range (about `6e-8` to `65504`). `bfloat16` keeps the range of `float32` but with an even shorter mantissa.
- Tensor cores run matrix multiplies in half precision at many times the speed of `float32`, and activations take half the memory.
- The **master weights** (and the optimizer state, such as Adam's moments) stay in `float32`, because updates are much smaller than the weights themselves.
- The gradient is computed in half precision and can **underflow** (become 0): that is what loss scaling fixes (next questions).
- Frameworks call this **AMP** (automatic mixed precision): they choose which ops run in half precision and which stay in `float32` (for example softmax, normalisation and loss computation).

## Explanation

`solve` converts the half precision gradient to `float32`, computes `master - np.float32(lr) * grads32` and returns it with its `float16` conversion. The master copy accumulates the tiny updates, and the half precision copy is re-created from it each step. `naive_fp16_step` does the whole update in half precision, so a result closer than half a spacing from the old value rounds back to it.
