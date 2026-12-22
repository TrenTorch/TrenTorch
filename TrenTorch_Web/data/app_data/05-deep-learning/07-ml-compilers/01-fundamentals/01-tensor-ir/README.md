---
name: mlc-numpy-interpreter-tensor-ir
title: NumPy Interpreter for Tensor IR
tags: ['mlc']
difficulty: Beginner
---

## Statement

### The problem

A machine learning compiler does not run Python code directly. It first turns a model into a small **intermediate representation (IR)**: a flat list of tensor operations. The simplest way to check that an IR means what you think is to write an **interpreter**: a function that runs the list one statement at a time with NumPy.

Implement `solve(program, inputs)`. The signature and docstring are already in the editor.

- `program` is a list of statements `[out, op, *args]`: compute `op` on the named `args` and store the result under the name `out`.
- `inputs` is a dict from a name to a NumPy array.
- A name used as an argument is either an input or the `out` of an **earlier** statement. A later statement may reuse an `out` name and replace its value.
- Return the value produced by the **last** statement.

Supported ops:

| op                  | args     | result                                 |
| ------------------- | -------- | -------------------------------------- |
| `add`, `sub`, `mul` | `a`, `b` | element-wise, with NumPy broadcasting  |
| `matmul`            | `a`, `b` | matrix product `a @ b`                 |
| `relu`              | `a`      | `max(a, 0)` element-wise               |
| `transpose`         | `a`      | `a.T` (2-D)                            |
| `sum`               | `a`      | the sum of **all** elements (a scalar) |

An unknown op, or a name that has no value yet, raises `ValueError`.

### Example

```python
program = [
    ["h", "matmul", "x", "w"],
    ["a", "add", "h", "b"],
    ["y", "relu", "a"],
]
# inputs: x (4, 3), w (3, 2), b (2,)
solve(program, {"x": x, "w": w, "b": b})   # same as np.maximum(x @ w + b, 0)
```

### Constraints

- The program has 1 to 1000 statements.
- Do not change the arrays in `inputs`.

### Hints

<details>
<summary>Hint 1</summary>

Keep one dictionary `env` that starts as a copy of `inputs`. Each statement reads its arguments from `env` and writes its result back under `out`.

</details>

<details>
<summary>Hint 2</summary>

A dictionary from the op name to a small function (`"add": lambda a, b: a + b`) keeps the loop free of a long `if` chain and makes the "unknown op" case a simple lookup failure.

</details>

## Theory

### The simple version

A recipe written as numbered steps: "multiply these two, add that, clamp at zero". The interpreter is the cook that follows the steps in order and writes each result on a labelled plate for later steps to use.

### Key principles

- A compiler IR is a **data structure**, not code. Because it is plain data, it can be inspected, rewritten (fused, tiled, simplified) and then run on any backend.
- Statements are in **topological order**: every argument is defined before it is used, so one pass from top to bottom is enough.
- An interpreter is slow (it has Python overhead per statement) but it is the **reference semantics**. Real compilers test their optimised kernels by comparing them with such an interpreter.
- Keeping an environment dictionary mirrors how real IRs name intermediate values (`%t1`, `%t2`, ...).

## Explanation

The solution copies `inputs` into `env`, so the caller's dictionary is never modified, and keeps a table of op implementations. For each statement it looks up the op, fetches every argument from `env` (raising `ValueError` for a missing name), computes the result and stores it under `out`. After the last statement it returns that statement's value.
