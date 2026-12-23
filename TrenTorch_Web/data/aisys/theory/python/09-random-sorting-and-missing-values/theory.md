# Random, Sorting and Missing Values

This chapter covers the array tools that data work uses every day. You will draw reproducible random numbers, put data in order, find values in sorted arrays, handle `NaN` holes, and compute summary statistics. Each tool is a single call on the whole array, and each has a few details that cause silent errors if you miss them.

## Seeded generators are reproducible

Modern NumPy uses an explicit `Generator` object. Each generator has its own state, and every draw advances that state. The same seed always gives the same sequence:

```python
import numpy as np

r1 = np.random.default_rng(7)
r2 = np.random.default_rng(7)
print(np.array_equal(r1.random(3), r2.random(3)))    # True
```

Draws continue in order. Drawing 5 values and then 3 gives the same numbers as drawing 8 at once. Pass the generator into functions, not a new seed, so one generator controls the whole experiment. A generator passed into a function is the same object, so each draw inside it moves the caller's state too.

_Practice:_ [Generators & Seeding](problem:numpy-generators-seeding)

## Sampling and weight initialization

`rng.integers(low, high)` excludes `high`. Use `endpoint=True` for a closed interval. Forgetting this gives an off-by-one error: `integers(1, 6)` never produces a 6, but `integers(1, 6, endpoint=True)` produces 1 to 6. The `size` argument sets the shape, just as `shape` does for arrays.

```python
g = np.random.default_rng(0)
print(g.integers(0, 6, size=10000).max())                     # 5
print(np.random.default_rng(0).integers(1, 6, size=10000, endpoint=True).max())   # 6
```

Normal samples have mean `loc` and standard deviation `scale`. Measured values are close to those targets but never exact, so compare with a tolerance. With 100,000 samples from `normal(0, 2)`, the mean and standard deviation came out at about $-0.009$ and $1.993$.

Weight initialization sets the scale of a layer. For fan-in $n_{\text{in}}$, He initialization draws from a normal distribution with standard deviation $\sqrt{2 / n_{\text{in}}}$. For $n_{\text{in}} = 256$ that is $\sqrt{2/256} \approx 0.0884$, and a sampled $256 \times 128$ weight matrix has a standard deviation close to 0.0884 (for example 0.0882 or 0.0884, depending on the seed). Weights that are too large make activations explode across layers, and weights that are too small make them vanish.

_Practice:_ [Uniform & Integer Arrays](problem:numpy-uniform-and-integer-arrays)

_Practice:_ [Normal Sampling & Weight Initialization](problem:numpy-normal-distribution-and-weight-init)

## Sorting, ranking and stable order

`np.sort` returns a sorted copy. `np.argsort` returns the positions that would sort the array, which is more useful because one ordering can reorder several arrays at once:

```python
a = np.array([30, 10, 20])
print(np.sort(a))                    # [10 20 30]
print(np.argsort(a))                 # [1 2 0]
print(a[np.argsort(a)])              # [10 20 30]
```

Ties need care. A **stable** sort keeps equal elements in their original order. The default sort is not guaranteed to be stable, so pass `kind="stable"` when the order of ties matters. Reversing a stable ascending order reverses the ties too, which is a different result. Sort the negated values instead:

```python
s = np.array([2, 1, 2, 1])
print(np.argsort(-s, kind="stable"))     # [0 2 1 3], ties keep original order
print(np.argsort(s)[::-1])               # [2 0 3 1], ties are reversed
```

The **rank** of each element is the inverse permutation of the sort order. Fill it by position: `rank[order] = np.arange(n)`. For `[30, 10, 20]` the ranks are `[2, 0, 1]`.

Sorting costs $O(n \log n)$ time and $O(n)$ extra memory for the index array.

_Practice:_ [Sorting & argsort](problem:numpy-sort-argsort)

## Unique values and searching sorted arrays

`np.unique` does several jobs at once. For `a = [3, 1, 2, 3, 1, 3]`, the call with all options returns sorted values `[1, 2, 3]`, first positions `[1, 2, 0]`, inverse codes `[2, 0, 1, 2, 0, 2]`, and counts `[2, 1, 3]`. Use `values[inverse]` to rebuild `a`. The most frequent value is `values[np.argmax(counts)]`, which is `3`.

Searching a sorted array uses binary search, which takes $O(\log n)$ per query. `np.searchsorted` returns insertion positions. The `side` argument decides ties:

```python
sa = np.array([10, 20, 20, 30])
print(np.searchsorted(sa, 20, side="left"))     # 1, before the existing 20s
print(np.searchsorted(sa, 20, side="right"))    # 3, after them
print(np.searchsorted(sa, [5, 25, 99]))         # [0 3 4]
```

The number of values in the closed range $[lo, hi]$ is `searchsorted(sa, hi, "right") - searchsorted(sa, lo, "left")`. For `lo = 15` and `hi = 25` that is $3 - 1 = 2$, without scanning. `np.digitize` gives the bin index for each value. With edges `[10, 20, 30]`, the values `5, 10, 15, 25, 30, 35` fall in bins `0, 1, 1, 2, 3, 3`.

_Practice:_ [Unique Values & Counting](problem:numpy-unique-counting)

_Practice:_ [Binary Search, Bins & digitize](problem:numpy-binary-search-bins)

_Practice:_ [Assemble: Leaderboard Queries](problem:numpy-assemble-leaderboard)

## Missing values and clipping

`NaN` means unknown, and it is contagious. `np.array([1.0, np.nan, 3.0]).sum()` is `nan`. The `nan` versions skip the holes: `np.nansum` gives `4.0`, and `np.nanmean` gives `2.0`. Comparing with `NaN` is always false, so test with `np.isnan`.

Counting holes per column uses `np.isnan(m).sum(axis=0)`. Keeping only complete rows uses `m[~np.isnan(m).any(axis=1)]`. For `m = [[1, nan], [3, 4]]`, the holes per column are `[0, 1]`, and the complete row is `[3, 4]`.

`np.where` picks values by condition and returns a new array. Assigning through a mask changes the array in place. `np.clip` limits values to a range. Choosing the limits from percentiles is called winsorising, and it reduces the effect of outliers without dropping rows:

```python
a = np.array([5.0, -2.0, 7.0, -1.0])
print(np.where(a < 0, 0, a).tolist())        # [5.0, 0.0, 7.0, 0.0]
print(np.clip(a, 0, 6).tolist())             # [5.0, 0.0, 6.0, 0.0]
```

`np.select` extends this to several conditions. The first true condition wins, like an `if / elif / else` for a whole array. `np.select([a < 0, a == 0], [-1, 0], default=1)` gives the sign.

_Practice:_ [NaN-aware Reductions](problem:numpy-nan-aware-reductions)

_Practice:_ [Conditional Replacement & Clipping](problem:numpy-conditional-replacement)

## Descriptive statistics and running totals

The $q$-th percentile uses linear interpolation on the sorted data, at position $\frac{q}{100}(n-1)$. For `[1, 2, 3, 4]` the median is $2.5$, and the 25th and 75th percentiles are $1.75$ and $3.25$. The interquartile range is $Q_3 - Q_1 = 1.5$.

A z-score is $(x - \bar{x}) / \sigma$. NumPy's default `std` divides by $n$, so the z-scores of `[1, 2, 3, 4]` are `[-1.342, -0.447, 0.447, 1.342]`, with mean 0 and standard deviation 1. The sample covariance matrix divides by $n - 1$ instead. For columns $X_c$ with the means removed:

$$\Sigma = \frac{1}{n-1} X_c^{\top} X_c$$

For `X = [[1, 2], [2, 4], [3, 7]]` this gives `[[1.0, 2.5], [2.5, 6.333]]`, the same as `np.cov` with `rowvar=False`. Pearson correlation is the covariance of two centred samples divided by the product of their spreads. For the points $x = 1..5$ and $y = 2x$, it is $1$, and for $y$ values that only lie near $2x$ it is a little below $1$.

Cumulative operations are single passes. `np.cumsum([3, 1, 4, 1, 5])` is `[3, 4, 8, 9, 14]`, and `np.maximum.accumulate` gives the running maximum. Moving averages use the cumulative sum $C$, so each window costs $O(1)$ rather than $O(w)$. For `[1, 2, 3, 4, 5, 6]` with $w = 3$, the means are `[2.0, 3.0, 4.0, 5.0]`.

_Practice:_ [Descriptive Statistics](problem:numpy-descriptive-statistics)

_Practice:_ [Cumulative Operations & Moving Windows](problem:numpy-cumulative-windows)

## Common mistakes

- **Trusting `nan` results from `sum` or `mean`.** One hole makes the whole result `nan`. Use the `nan` versions and count the holes first.
- **Using `integers(1, 6)` for a die.** The upper bound is excluded. Use `endpoint=True`.
- **Comparing measured statistics exactly.** Random samples only approximate their targets. Use a tolerance.
- **Assuming the default sort keeps ties in order.** Pass `kind="stable"`.
- **Reversing an argsort to get descending order.** That reverses ties too. Sort the negated values.
- **Using `std` with the wrong `ddof`.** `np.std` divides by $n$ by default, while sample covariance divides by $n - 1$.

## Check yourself

1. What does `np.random.default_rng(0).integers(1, 6)` never produce, and how do you fix it?
2. Why is `a[np.argsort(a)]` sorted, and what does `np.argsort(a)` contain for `a = [30, 10, 20]`?
3. For `s = [2, 1, 2, 1]`, why does `np.argsort(-s, kind="stable")` keep the tied `2`s in order?
4. For `sa = [10, 20, 20, 30]`, how many values lie in $[15, 25]$, and which two `searchsorted` calls give the answer?
5. What does `np.nanmean([1.0, np.nan, 3.0])` return, and why is `a == np.nan` not a valid test?
6. For `[1, 2, 3, 4]`, why does the z-score use $n$ while the sample covariance uses $n - 1$?

<details class="answers">
<summary>Show answers</summary>

1. It never produces `6`, because the upper bound is excluded. Pass `endpoint=True` to include it.
2. `a[np.argsort(a)]` places the values in their sorted order by index. For `[30, 10, 20]` the argsort is `[1, 2, 0]`.
3. Negating the values turns the descending order into an ascending one, and the stable sort keeps tied elements in their original positions.
4. Two. It is `searchsorted(sa, 25, "right") - searchsorted(sa, 15, "left")`, which is $3 - 1 = 2$.
5. It returns $2.0$, the mean of the known values. `NaN` never equals anything, including itself, so use `np.isnan`.
6. The z-score here standardises the sample to a standard deviation of 1 using the population formula with $n$. The covariance estimator is the unbiased one, so it divides by $n - 1$. The two conventions are different on purpose.

</details>
