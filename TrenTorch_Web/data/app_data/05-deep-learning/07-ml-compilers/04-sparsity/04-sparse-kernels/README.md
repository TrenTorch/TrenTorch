---
name: compiler-sparse-kernels
title: 'Sparse Kernels'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

A mostly-zero matrix wastes memory and time if it is stored densely. The **CSR** (compressed sparse row) format stores only the non-zeros, using three lists:

- `data`: the non-zero values, row by row,
- `indices`: the column of each of those values,
- `indptr`: `indptr[r]` is where row `r` starts in `data`, and `indptr[r + 1]` is where it ends. It has `rows + 1` entries.

For `[[5, 0, 0], [0, 0, 0], [1, 0, 2]]` the CSR form is `data = [5, 1, 2]`, `indices = [0, 0, 2]` and `indptr = [0, 1, 1, 3]`.

Implement four functions. The signatures are already in the editor.

- `to_csr(dense)` converts a 2-D NumPy array to the tuple `(data, indices, indptr)` of Python lists. Keep the order of the columns within a row.
- `to_dense(csr, ncols)` converts back to a NumPy array of shape `(rows, ncols)`.
- `spmv(csr, x)` returns the product of the matrix and the vector `x` (a NumPy array), as a NumPy array. It must only touch the **stored non-zeros**.
- `nnz(csr)` returns the number of stored values.

### Example

```python
dense = np.array([[5, 0, 0], [0, 0, 0], [1, 0, 2]])
csr = to_csr(dense)            # ([5, 1, 2], [0, 0, 2], [0, 1, 1, 3])
spmv(csr, np.array([1, 2, 3])) # [5, 0, 7]
```

### Constraints

- Up to `2000 x 2000`, with any number of non-zeros. A row with no non-zeros has `indptr[r] == indptr[r + 1]`.
- `spmv` takes time proportional to `nnz + rows`, not to `rows * cols`.

### Hints

<details>
<summary>Hint 1</summary>

For each row, `np.nonzero(dense[r])[0]` gives the columns, and `len` of that gives how much `indptr` grows.

</details>

<details>
<summary>Hint 2</summary>

`spmv` for row `r`: `sum(data[k] * x[indices[k]] for k in range(indptr[r], indptr[r + 1]))`.

</details>

## Theory

### The simple version

A seating plan of a huge stadium where only a few seats are taken. Instead of a list of every seat, you keep a short list of the occupied ones with their seat numbers. Counting the people is quick.

### Key principles

- Memory drops from `rows * cols` to about `2 * nnz + rows` numbers, which is a win when more than half of the matrix is zero (in practice at 90 % or more, because of the index overhead).
- **SpMV** (sparse matrix times vector) is **memory bound** and has irregular access to `x`, so it runs far below the peak speed of a dense multiply. Sparse kernels win only at high sparsity.
- CSR is good for row operations. **CSC** (by columns) is its mirror, and **COO** (a list of `(row, col, value)`) is simplest to build.
- GPUs add formats such as block-CSR and the 2:4 format of the sparse tensor cores, which regularise the pattern for speed.
- SciPy's `csr_matrix` and PyTorch's `torch.sparse_csr_tensor` are the library versions of this exercise.

## Explanation

`to_csr` scans the rows, appends the non-zero values and their columns, and records the running count in `indptr`. `to_dense` fills a zero matrix from the three lists. `spmv` loops over the rows and for each one sums `data[k] * x[indices[k]]` over that row's slice only. `nnz` is the length of `data`.
