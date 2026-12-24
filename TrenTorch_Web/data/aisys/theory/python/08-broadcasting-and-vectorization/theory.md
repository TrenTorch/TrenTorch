# Broadcasting and Vectorization

The fastest NumPy code has no Python loop over the data. It states the operation once, and NumPy runs it over the whole buffer in compiled code. Two ideas make that possible. **Vectorization** applies one operation to every element at once. **Broadcasting** lets arrays of different shapes take part in that operation, without copying the smaller one.

## Broadcasting stretches shapes

Suppose you want to add one row of values to every row of a matrix. Written with a loop, the code is slow and long:

```python
import numpy as np

matrix = np.array([[1, 2, 3], [4, 5, 6]])     # shape (2, 3)
addend = np.array([10, 20, 30])               # shape (3,)

result = np.empty_like(matrix)
for i in range(matrix.shape[0]):
    result[i] = matrix[i] + addend
```

Broadcasting does the same thing without the loop. NumPy treats `addend` as if it were repeated for each row, but it never builds that repeated copy:

```python
print(matrix + addend)
# [[11 22 33]
#  [14 25 36]]
```

## The shape rule, compared from the right

Two shapes are compatible when they are compared from the last dimension backwards, and each pair of sizes is either equal or contains a `1`. A missing dimension counts as `1`. The result takes the larger size at each position.

```text
matrix  (2, 3)
addend     (3,)   treated as (1, 3)
-----------------
result  (2, 3)    3 vs 3 equal; 2 vs 1 stretched
```

Use `keepdims=True` or `np.newaxis` to make the `1` explicit. Per-row normalization needs a `(2, 1)` column of means, not a `(2,)` vector:

```python
data = np.array([[1.0, 2.0, 3.0], [10.0, 20.0, 40.0]])
row_means = data.mean(axis=1, keepdims=True)     # shape (2, 1)
row_stds = data.std(axis=1, keepdims=True)
normalized = (data - row_means) / row_stds
print(normalized.round(3).tolist())
# [[-1.225, 0.0, 1.225], [-1.069, -0.267, 1.336]]
```

With shape `(2,)` the means would align against the trailing `3` and fail. Pairwise differences use the same trick. Two vectors `a` of length 3 and `b` of length 2 give a `(2, 3)` grid:

```python
a = np.array([1, 2, 3])
b = np.array([0, 5])
print((a[np.newaxis, :] - b[:, np.newaxis]).tolist())
# [[1, 2, 3], [-4, -3, -2]]
```

Broadcasting looks only at shapes, never at the total number of elements. `np.ones((6,)) + np.ones((2, 3))` fails, even though both have six values. The error names the two shapes:

```python
try:
    np.ones((6,)) + np.ones((2, 3))
except ValueError as e:
    print("ValueError:", e)
# ValueError: operands could not be broadcast together with shapes (6,) (2,3)
```

_Practice:_ [The Problem Broadcasting Solves](problem:numpy-the-broadcasting-problem)

_Practice:_ [The Broadcasting Rule](problem:numpy-broadcasting-rule)

_Practice:_ [Incompatible Shapes & Errors](problem:numpy-incompatible-shapes-and-errors)

_Practice:_ [Practical Patterns](problem:numpy-practical-broadcasting-patterns)

## Vectorized operations and reductions

Arithmetic, comparisons and math functions all work element by element. `*` multiplies element by element, never as a matrix product. A **ufunc** such as `np.sqrt` or `np.exp` applies one function to every element and returns a new array:

```python
print(np.sqrt(np.array([1.0, 4.0, 9.0])).tolist())   # [1.0, 2.0, 3.0]
arr = np.array([5, 12, 3, 18])
print(((arr > 10) & (arr < 15)).tolist())              # [False, True, False, False]
```

Combine conditions with `&`, `|` and `~`, each in parentheses. Python's `and` raises an error for arrays.

A reduction collapses values. `axis` chooses the direction. With `axis=0` NumPy combines down each column, and with `axis=1` across each row. `keepdims=True` keeps the collapsed axis as size 1, which is what broadcasting needs later:

```python
mm = np.array([[1, 2, 3], [4, 5, 6]])
print(mm.sum(axis=0).tolist())            # [5, 7, 9]
print(mm.sum(axis=1).tolist())            # [6, 15]
print(mm.sum(axis=1, keepdims=True).shape)   # (2, 1)
```

`argmin` and `argmax` return positions instead of values. For `[4, 8, 15, 16, 23, 42]`, `argmin()` is `0`.

_Practice:_ [Element-Wise Operations](problem:numpy-elementwise-operations)

_Practice:_ [Array Comparisons & Conditions](problem:numpy-boolean-comparisons)

_Practice:_ [Aggregation & Axes](problem:numpy-aggregation-axes)

## Why loops are slow

Each iteration of a Python loop does interpreter work for every element. It looks up the values, dispatches the `+` operation, and creates a new object for the result. A vectorized call pays that cost once. The loop runs inside NumPy's compiled code over the contiguous buffer.

A simple cost model makes the trade-off concrete. Let $p$ be the cost of one loop pass, $e$ the cost per element in compiled code, and $c$ the fixed cost of one call. Then:

$$T_{\text{loop}}(n) = n \cdot p \qquad T_{\text{vec}}(n) = c + n \cdot e$$

Vectorization wins once $n$ passes the break-even point $n = \dfrac{c}{p - e}$. With assumed numbers, $p = 100$ ns, $e = 1$ ns and $c = 5{,}000$ ns, that is $\frac{5000}{99} \approx 50.5$. Below about 51 elements, the call overhead dominates.

Measured on one machine, a Python loop that doubled one million integers took about 0.15 seconds. The vectorized `x * 2` took under a millisecond. Your numbers will differ, but the ratio is typically large. Time the code with `time.perf_counter()`, repeat the run, and keep the minimum, because noise only adds time.

_Practice:_ [Interpreter Overhead](problem:python-numpy-bridge-interpreter-mechanics)

_Practice:_ [Why Vectorization Is Faster](problem:numpy-vectorized-vs-loop-speed)

_Practice:_ [Benchmarking Loops vs Vectorization](problem:numpy-measuring-vectorized-vs-loop-performance)

## Strides and contiguity

A **stride** is the number of bytes to step along each axis. For a C-order `(3, 4)` array of 8-byte integers, the strides are `(32, 8)`. Moving down one row skips 32 bytes, and moving right one column skips 8:

```python
arr = np.arange(12, dtype=np.int64).reshape(3, 4)
print(arr.strides)                     # (32, 8)
print(arr[::2].strides)                # (64, 8), every second row
print(arr[::-1].strides)               # (-32, 8), walking backwards
```

A slice only changes strides, which is why it is a view. An array is **C-contiguous** when its elements sit back to back in row order. Rows are contiguous, but a column or a transpose is not:

```python
print(arr[1:3].flags["C_CONTIGUOUS"])     # True, whole rows
print(arr[:, 0].flags["C_CONTIGUOUS"])    # False, one element per row
print(arr.T.flags["C_CONTIGUOUS"])        # False, the layout is column-major
```

Reshaping a non-contiguous array can force a copy. NumPy copies silently when no set of strides can describe the new order. `np.ascontiguousarray` makes one copy only when needed. It returns the same array when the input is already contiguous:

```python
arr2 = np.arange(6).reshape(2, 3)
t = arr2.T
print(t.strides)                                 # (8, 24)
print(np.shares_memory(arr2, t.reshape(6)))      # False, it copied
c = np.ascontiguousarray(t)
print(c.flags["C_CONTIGUOUS"], np.ascontiguousarray(arr2) is arr2)   # True True
```

_Practice:_ [Strides & Contiguity](problem:numpy-strides-contiguity)

_Practice:_ [Silent Copies](problem:numpy-silent-copies-from-non-contiguous-layouts)

## Common mistakes

- **Looping over an array to do arithmetic.** Write the expression on the whole array instead.
- **Using `(n,)` where `(n, 1)` is needed.** Use `keepdims=True` or `newaxis` so the `1` is explicit.
- **Using `and` or `or` with arrays.** Use `&`, `|` and `~` with parentheses.
- **Assuming matching total size means broadcasting works.** Shapes are compared per dimension, not by element count.
- **Timing one run and trusting it.** Repeat the run, take the minimum, and time only the work.
- **Expecting `reshape` to always return a view.** After a transpose it may copy silently. Check with `np.shares_memory`.

## Check yourself

1. What is the result shape of `(2, 1) + (3,)`, and why?
2. Why does `np.ones((6,)) + np.ones((2, 3))` fail?
3. What is `mm.sum(axis=1)` for `mm = [[1, 2, 3], [4, 5, 6]]`?
4. With $p = 100$ ns, $e = 1$ ns and $c = 5{,}000$ ns, what is the break-even size?
5. Why are the strides of `arr[::2]` `(64, 8)` instead of `(32, 8)`?
6. Why does `np.ascontiguousarray(arr2)` return the same object as `arr2`?

<details class="answers">
<summary>Show answers</summary>

1. `(2, 3)`. Compared from the right, `3` matches `3`, and the missing leading dimension of `(3,)` is treated as `1`, so the `(2, 1)` column stretches across the three columns.
2. Shapes are compared per dimension. Aligned from the right, `6` is compared with `3`, and neither is `1`, so the shapes are not compatible.
3. `[6, 15]`. The sum runs across each row.
4. About 51 elements, since $5000 / 99 \approx 50.5$.
5. Taking every second row doubles the step between kept rows, so the stride along axis 0 doubles from 32 to 64 bytes.
6. The array is already C-contiguous, so no copy is needed and NumPy returns the input unchanged.

</details>
