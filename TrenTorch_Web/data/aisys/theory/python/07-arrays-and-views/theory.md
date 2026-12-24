# Arrays and Views

NumPy arrays are the basic data type of scientific Python and of most machine learning code. A Python list holds references to separate objects. An array holds raw numbers in one block of memory. That layout is why arrays are fast, and it is also why slicing an array behaves differently from slicing a list. This chapter covers creating arrays, selecting from them, and knowing when two arrays share memory.

## Arrays store raw numbers in one block

A list of three integers holds three references, and each integer is a separate object. An ndarray stores its values in one contiguous buffer, with every element the same type. The `dtype` describes that type:

```python
import numpy as np

a = np.array([1, 2, 3])
print(a.dtype, a.shape, a.ndim, a.size)   # int64 (3,) 1 3
print(a.itemsize, a.nbytes)               # 8 24
```

Three integers in an array take 24 bytes of data. The same numbers in a list take more, because the list stores 8-byte references and each int is a separate object of about 28 bytes. Converting between dtypes makes a new array. Going from float to int truncates, so `np.array([1.7, 2.3, 3.9]).astype(np.int64)` gives `[1, 2, 3]`, not rounded values.

## Creating arrays and reading their shape

`np.array` copies values from a list. Nested lists of equal length become a multi-dimensional array, one level per nesting depth. `shape` is a tuple, and `size` is the product of its entries:

```python
m = np.array([[1, 2, 3], [4, 5, 6]])
print(m.shape, m.ndim, m.size)            # (2, 3) 2 6
print(np.zeros((2, 3)).dtype)             # float64
```

`np.zeros`, `np.ones` and `np.full` create filled arrays from a shape. `np.arange(0, 10, 2)` stops before 10. `np.linspace(0, 10, 5)` gives exactly five values and includes 10. Use `arange` when you know the step and `linspace` when you know the count.

_Practice:_ [Arrays vs Lists](problem:numpy-what-an-ndarray-is)

_Practice:_ [Data Types](problem:numpy-dtype)

_Practice:_ [Shape & Dimensions](problem:numpy-shape-ndim-size)

_Practice:_ [Creating Arrays](problem:numpy-array-creation)

_Practice:_ [Numeric Sequences](problem:numpy-arange-and-linspace)

## Indexing, slicing and masks

Single elements work as with lists, and `m[i, j]` is the preferred form for two dimensions. Slices use `start:stop:step` on each axis:

```python
print(m[0, 0], m[-1, -1])                 # 1 6
print(m[0:2, 1:3].tolist())               # [[2, 3], [5, 6]]
print(m[:, 0].tolist())                   # [1, 4]
```

A boolean mask selects by a condition. It returns a copy:

```python
arr = np.array([10, 15, 20, 25, 30])
print(arr[arr > 18])                      # [20 25 30]
print(arr[(arr > 10) & (arr < 25)])       # [15 20]
```

Use `&`, `|` and `~` between conditions, with parentheses around each one. Python's `and` and `or` need one true or false value, and an array has many.

_Practice:_ [Element Access](problem:numpy-basic-indexing)

_Practice:_ [Conditional Selection](problem:numpy-conditional-selection)

_Practice:_ [Selecting With Index Arrays](problem:numpy-fancy-indexing)

## Views share memory, copies do not

A slice of an array is a **view**. It is a new array object over the same buffer. Writing through the view changes the original:

```python
x = np.arange(6)
sl = x[2:5]
sl[0] = 99
print(x)                                  # [ 0  1 99  3  4  5]
```

A selection by index list or by mask is a **copy**. So is any arithmetic result, `.copy()`, and `.flatten()`:

```python
print(np.shares_memory(x, x[2:5]))        # True
print(np.shares_memory(x, x[[0, 2]]))     # False, fancy indexing copies
print(np.shares_memory(x, x > 3))         # False, arithmetic makes a new array
```

`np.shares_memory` is the reliable test. You can also look at `.base`, which points to the array that owns the buffer. In current NumPy, a view of a view usually points straight at that owner, so do not rely on walking a chain of `.base` links. Ask `shares_memory`.

Rule of thumb: a regular pattern of existing values is a view. An irregular selection, or new values, is a copy. Call `.copy()` only where you need independence, such as a region you will change without touching the source.

_Practice:_ [Slicing & Views](problem:numpy-slicing-and-views)

_Practice:_ [Views & Ownership](problem:numpy-views-ownership)

_Practice:_ [Which Operations View or Copy](problem:numpy-view-vs-copy-classification)

_Practice:_ [Shared Memory & Independent Copies](problem:numpy-shared-memory-copies)

## Reshaping, transposing and joining

`reshape` regroups the same values. The product of the new shape must equal `size`, and one `-1` is inferred:

```python
print(np.arange(12).reshape(3, -1).shape)     # (3, 4)
```

Reshape usually returns a view, but not always. A transposed array has a layout that a single reshape can not describe. Then NumPy copies without warning. Check with `np.shares_memory`:

```python
b = np.arange(6).reshape(2, 3)
print(np.shares_memory(b, b.T.reshape(6)))    # False, a silent copy
```

`ravel` returns a view when it can. `flatten` always copies. `.T` always returns a view, because it only changes the strides. Add a size-1 axis with `np.newaxis` and remove one with `squeeze`. Both keep the values and the element count.

`np.concatenate` and `np.stack` always build new arrays. `np.stack` adds a new axis, so `np.stack([[1, 2, 3], [4, 5, 6]])` has shape `(2, 3)`, while `np.concatenate` gives `(6,)`. `np.split` returns views, because a regular split is just regular slices of the input.

_Practice:_ [Reshaping & Flattening](problem:numpy-reshaping)

_Practice:_ [Reordering Axes](problem:numpy-transpose)

_Practice:_ [Joining & Splitting Arrays](problem:numpy-joining-splitting)

_Practice:_ [Adding & Removing Dimensions](problem:numpy-adding-removing-dimensions)

## Common mistakes

- **Changing a slice and expecting the source to stay the same.** A slice is a view. Use `.copy()` if you need independence.
- **Using a mask and expecting the result to write back.** `arr[mask] = 0` writes back, but `sub = arr[mask]; sub[0] = 0` does not.
- **Using `and` or `or` on arrays.** Use `&`, `|` and `~` with parentheses.
- **Assuming `reshape` never copies.** After a transpose it may copy silently. Check with `np.shares_memory`.
- **Using `flatten` when you want a view.** It always copies. Use `ravel` for a view.
- **Trusting `.base` chains.** Use `np.shares_memory` to ask whether two arrays share data.

## Check yourself

1. Why does `x[[0, 2]]` produce an array that does not share memory with `x`?
2. For `x = np.arange(6)`, after `sl = x[2:5]; sl[0] = 99`, what is `x[2]`?
3. What is the shape of `np.stack([[1, 2, 3], [4, 5, 6]])`, and what is the shape of `np.concatenate` on the same two lists?
4. What does `np.arange(12).reshape(3, -1)` infer for the second dimension?
5. Why does `arr[(arr > 10) & (arr < 25)]` need parentheses, and what happens with `and`?
6. Why is `ravel` sometimes a view while `flatten` is never a view?

<details class="answers">
<summary>Show answers</summary>

1. Index-list selection cannot be described as one start, step and count over the buffer, so NumPy allocates a new buffer and copies the values.
2. `99`. The slice is a view over the same buffer, so the write changes `x[2]`.
3. `np.stack` gives `(2, 3)`, because it adds a new axis. `np.concatenate` gives `(6,)`, because it joins along the existing axis.
4. `4`. With 12 elements and 3 rows, the remaining axis must have 4 entries.
5. `&` binds more tightly than comparisons, so each condition needs its own parentheses. `and` asks for one truth value from an array of many, which raises an error.
6. `ravel` returns a view when the memory layout allows the flat order, and copies otherwise. `flatten` is defined to always return a new array.

</details>
