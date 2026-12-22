---
name: mlc-view-shape-strides
title: 'Views: Shape, Strides, Offset'
tags: ['mlc']
difficulty: Intermediate
---

## Statement

### The problem

A tensor in memory is one flat buffer. A **view** describes how to read it as an n-dimensional array with three things:

- `shape`: the size of each axis,
- `strides`: how many elements to jump in the buffer for a step of 1 along each axis,
- `offset`: the position of element `(0, 0, ...)` in the buffer.

The flat position of `index` is `offset + sum(index[k] * strides[k])`. Because only these numbers change, operations such as transpose and slicing need **no copying**.

Implement four functions. The signatures are already in the editor.

- `contiguous_strides(shape)`: the strides of a row-major (C order) array. For `(2, 3, 4)` that is `(12, 4, 1)`.
- `solve(shape, strides, offset, index)`: the flat position of `index`. Raise `IndexError` if any coordinate is outside `0 <= i < shape[k]`.
- `transpose(shape, strides, offset, perm)`: the view `(shape, strides, offset)` with the axes reordered: new axis `k` is old axis `perm[k]`.
- `slice_axis(shape, strides, offset, axis, start, stop, step=1)`: the view for `x[start:stop:step]` along `axis`, with `0 <= start <= stop <= shape[axis]` and `step >= 1`. The shape along the axis becomes `ceil((stop - start) / step)`, the stride is multiplied by `step`, and the offset moves by `start * strides[axis]`.

Views are tuples `(shape, strides, offset)`; shapes and strides are tuples.

### Example

```python
contiguous_strides((2, 3, 4))                      # (12, 4, 1)
solve((2, 3, 4), (12, 4, 1), 0, (1, 2, 3))         # 23
transpose((2, 3), (3, 1), 0, (1, 0))               # ((3, 2), (1, 3), 0)
slice_axis((6,), (1,), 0, 0, 1, 6, 2)              # ((3,), (2,), 1): elements 1, 3, 5
```

### Constraints

- 1 to 4 axes, each of size 1 to 100.
- Do not allocate the buffer: all four functions work on numbers only.

### Hints

<details>
<summary>Hint 1</summary>

Row-major strides are computed from the last axis backwards: the last stride is 1 and each earlier stride is the next stride times the next size.

</details>

<details>
<summary>Hint 2</summary>

`ceil((stop - start) / step)` for integers is `(stop - start + step - 1) // step`.

</details>

## Theory

### The simple version

A book and its index cards. The book (the buffer) never changes. A view is a set of instructions on how to walk through it: "start on page 3, then take every 2nd page". Different instructions give different arrays from the same pages.

### Key principles

- NumPy, PyTorch and TinyGrad all store a tensor as **buffer + view**. `x.T`, `x[::2]`, `x.reshape(...)` (when it can) and `x.expand(...)` are O(1): they only change the view.
- A **broadcast** is a stride of 0: the same element is read again and again.
- A view is **contiguous** when its strides equal the row-major strides of its shape; many kernels need that and a copy is made when they do not have it.
- Views are why mutating `x.T` changes `x`: they share memory.
- Strides are counted in elements here. NumPy counts them in bytes (elements times the item size).

## Explanation

`contiguous_strides` builds the tuple from the right with a running product. `solve` checks every coordinate and returns `offset + sum(i * s)`. `transpose` picks `shape[p]` and `strides[p]` for `p` in `perm`, and keeps the offset. `slice_axis` changes one axis: its length is the rounded-up count of selected elements, its stride grows by `step`, and the offset moves to the first selected element.
