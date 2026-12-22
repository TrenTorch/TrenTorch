---
name: compiler-unstructured-sparsity
title: 'Unstructured Sparsity'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

**Unstructured** (fine-grained) sparsity sets individual weights to zero wherever they are least important, with no pattern. It reaches the highest compression for a given accuracy, but the zeros are scattered, so speed needs sparse formats (next questions) and high sparsity (typically above 90 %) to pay off.

The simplest importance score is the **magnitude** `|w|`. **Global magnitude pruning** removes the smallest weights across the whole array.

Implement three functions. The signatures are already in the editor. `w` is a NumPy array of any shape.

- `sparsity(w)` returns the fraction of entries that are exactly `0`.
- `magnitude_mask(w, target)` returns a boolean array (same shape) that is `True` for the weights to **keep**. It removes `k = int(target * w.size + 1e-9)` weights: the `k` with the smallest absolute value. If two weights have the same absolute value, the one with the **lower flat index** is removed first.
- `solve(w, target)` returns a new array with the removed weights set to `0`.

### Example

```python
w = np.array([[0.5, -0.1, 2.0], [0.05, -3.0, 0.2]])
sparsity(w)                  # 0.0
magnitude_mask(w, 0.5)       # removes 3 weights: 0.05, -0.1, 0.2
solve(w, 0.5)                # [[0.5, 0.0, 2.0], [0.0, -3.0, 0.0]]
```

### Constraints

- `0 <= target <= 1`. `w` has up to `10**6` entries. The input is not modified.
- If `target` is `0` nothing is removed; if it is `1` everything is.

### Hints

<details>
<summary>Hint 1</summary>

`np.argsort(np.abs(w).ravel(), kind="stable")` lists the flat indices from the smallest magnitude, with ties in index order. The first `k` of them are the ones to remove.

</details>

<details>
<summary>Hint 2</summary>

Make a flat boolean array of `True`, set the removed indices to `False`, and `reshape` it back to `w.shape`.

</details>

## Theory

### The simple version

Pruning a hedge: you cut the weakest, thinnest branches anywhere on the whole hedge. You can cut a lot before the shape suffers, but the result is ragged, not a clean square.

### Key principles

- Large networks have many near-zero weights, so a lot of them can be removed with a small loss in accuracy (the **lottery ticket** observation).
- **Global** pruning ranks all the weights together, so layers with small weights lose more. **Layer-wise** pruning removes the same fraction from each layer.
- Magnitude is a cheap proxy for importance. Better scores use gradients or second-order information.
- A dense matrix multiply with zeros in it is not faster. Speed needs a sparse format and a kernel for it, and only wins at high sparsity.
- After pruning, the network is usually **fine-tuned** with the mask fixed.

## Explanation

`sparsity` is the mean of `w == 0`. `magnitude_mask` computes `k`, sorts the flat indices by magnitude with a stable sort, and marks the first `k` as removed. `solve` multiplies by the mask. The `1e-9` guards against a product such as `0.7 * 10` giving `6.999999`, which would remove one weight too few.
