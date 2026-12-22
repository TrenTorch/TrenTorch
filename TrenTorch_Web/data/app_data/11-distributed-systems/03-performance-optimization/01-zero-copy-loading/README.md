---
name: perf-zero-copy-batch-loading
title: Zero-Copy Batch Loading
tags: ['perf']
difficulty: Intermediate
---

## Statement

### The problem

A data loader that copies every batch moves the whole dataset through memory again in every epoch. With NumPy it does not have to: a **slice** of an array is a **view** that points into the same memory, so batching a contiguous array costs nothing. Indexing with a list of positions (**fancy indexing**) always makes a copy.

Implement three functions. The signatures are already in the editor.

- `make_batches(data, batch_size)` returns a list of batches of consecutive rows. Every batch must be a **view** of `data` (no copy). The last batch may be smaller. For an empty array return `[]`.
- `is_view_of(batch, data)` returns `True` if `batch` shares memory with `data`.
- `bytes_copied_per_epoch(data, batch_size, zero_copy)` returns how many bytes an epoch copies when batches are cut by a loader: `0` if `zero_copy` is `True`, otherwise `data.nbytes` (every row is copied once).

### Example

```python
data = np.arange(12).reshape(6, 2)
batches = make_batches(data, 4)       # shapes (4, 2) and (2, 2)
is_view_of(batches[0], data)          # True
data[0, 0] = 99
batches[0][0, 0]                      # 99: it is the same memory
is_view_of(data[[0, 1]], data)        # False: fancy indexing copied
```

### Constraints

- `data` is a NumPy array with at least 1 dimension, `batch_size >= 1`.
- Do not call `.copy()`, `np.array(...)` or fancy indexing in `make_batches`.

### Hints

<details>
<summary>Hint 1</summary>

`data[start:start + batch_size]` is a view. The last slice is shorter on its own when it runs past the end.

</details>

<details>
<summary>Hint 2</summary>

`np.shares_memory(a, b)` answers exactly, `np.may_share_memory(a, b)` is a faster check on the memory bounds. Either is fine for the views here.

</details>

## Theory

### The simple version

A library with a reading list. Handing out the books themselves (copying) means printing every book again. Handing out a note saying "shelf 3, books 10 to 14" (a view) costs nothing, and everybody reads the same books.

### Key principles

- A NumPy view stores a pointer into the original buffer plus a shape and strides; no element is touched.
- Copies cost **memory bandwidth** and **allocations**. For large batches that is often the dominant cost of data loading.
- The same idea gives **zero-copy sharing between processes** (`multiprocessing.shared_memory`, memory-mapped files with `np.memmap`) and between libraries (the buffer protocol, DLPack, Arrow).
- Shuffling breaks it: a shuffled batch needs fancy indexing and therefore a copy. A common trick is to shuffle **once per epoch** a list of indices into large contiguous chunks, or shuffle the data in place before batching.
- A view keeps the whole original array alive, and changes made through a view change the original.

## Explanation

`make_batches` walks `range(0, len(data), batch_size)` and appends `data[i:i + batch_size]`. Slices with a step of 1 are always views. `is_view_of` calls `np.shares_memory`. `bytes_copied_per_epoch` returns `0` for the zero-copy loader and the whole `data.nbytes` for a loader that copies each row once.
