---
name: perf-cython-vs-python
title: Cython vs Python Performance
tags: ['perf']
difficulty: Intermediate
---

## Statement

### The problem

Moving a hot loop from pure Python to **Cython** (or NumPy, Numba or C) can make it 10 to 100 times faster. But a claim like "my version is 50x faster" is worth something only if you **measure** it fairly, and only if the two versions give the **same answer**. Compiling Cython needs a C compiler, so here you build the part that is the same for every language: the **benchmark harness**.

Implement `solve(slow_fn, fast_fn, args=(), repeats=5, timer=time.perf_counter)`. It must

1. Call `slow_fn(*args)` once and then `fast_fn(*args)` once as a **warm-up**. These calls are **not timed** and give the two results to compare.
2. Time `slow_fn(*args)` `repeats` times and then `fast_fn(*args)` `repeats` times. For each run, call `timer()` before and after the call and take the difference. The measurement of a function is the **minimum** over its runs (the minimum is the least disturbed by other work on the machine).
3. Return a dict with
   - `"slow"`: the best time of `slow_fn`,
   - `"fast"`: the best time of `fast_fn`,
   - `"speedup"`: `slow / fast`, or `float("inf")` if `fast` is `0`,
   - `"same_result"`: `True` if the two warm-up results are equal. Use `np.array_equal` when either result is a NumPy array, and `==` otherwise.

### Example

With a fake clock that returns `0, 3, 10, 12, 20, 25` for the three slow runs (the differences are `3, 2, 5`) and `30, 31, 40, 40.5, 50, 51` for the fast runs (`1, 0.5, 1`):

```python
solve(slow, fast, repeats=3, timer=fake_clock)
# {"slow": 2, "fast": 0.5, "speedup": 4.0, "same_result": True}
```

### Constraints

- `repeats >= 1`. `timer` is called exactly twice per timed run, and not at all during the warm-up.
- Each function is called `1 + repeats` times in total.

### Hints

<details>
<summary>Hint 1</summary>

Write a small helper `best_time(fn)` that loops `repeats` times, reads `timer()`, calls the function, reads `timer()` again and keeps the smallest difference.

</details>

<details>
<summary>Hint 2</summary>

Comparing NumPy arrays with `==` gives an array, and using that in an `if` raises an error. `np.array_equal(a, b)` returns one `bool`.

</details>

## Theory

### The simple version

Racing two cars: you let each do a practice lap (warm-up), then time several laps and take the best, and you check that they both drove the same track. A time without the second check could mean one car skipped half the course.

### Key principles

- Python is slow in loops because every operation is dynamically dispatched and every number is an object. Cython adds **static types** so the loop becomes plain C. NumPy and Numba reach the same goal differently.
- Always check **correctness before speed**: a fast function with a different result is just a bug.
- Always **warm up**: the first call can include compilation, imports or cache effects (`numba` compiles on the first call).
- Report the **minimum** (or the median) of several runs, not the mean: noise only ever makes a run slower.
- The speedup depends on the work: loops over numbers gain a lot, code that spends its time in already compiled library calls gains little. Profile first, optimise the hot spot, and measure again.

## Explanation

The solution runs the two warm-up calls and keeps their results. A helper takes the minimum of `timer() - start` over `repeats` calls of a function. It is used for the slow function first and the fast function second, which is the order in which the fake clock of the example is consumed. The speedup is the ratio of the two minima, with a guard for a time of zero, and `same_result` uses `np.array_equal` for arrays and `==` for everything else.
