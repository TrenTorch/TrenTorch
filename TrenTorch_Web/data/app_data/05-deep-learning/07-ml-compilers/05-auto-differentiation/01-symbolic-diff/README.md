---
name: compiler-symbolic-diff
title: 'Symbolic Differentiation'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

An autodiff system can compute a gradient **numerically** at one point (as in the reverse-mode question), or **symbolically**: it produces a new **expression** for the derivative that you can inspect, simplify, and compile like any other code. Symbolic differentiation applies the rules of calculus to the expression tree.

An expression is one of:

- a number (an `int` or `float`), a constant,
- a string, a variable such as `"x"`,
- a tuple `(op, left, right)` with `op` in `"+"`, `"-"`, `"*"`, or `("^", base, n)` where `n` is a **non-negative integer** (a plain number, not an expression) and the operator is `"^"`.

Implement two functions. The signatures are already in the editor.

- `evaluate(expr, env)` returns the value of the expression, where `env` maps variable names to numbers.
- `solve(expr, var)` returns an expression for the derivative of `expr` with respect to `var`. The rules:
  - `d(c) = 0`, `d(var) = 1`, `d(other variable) = 0`,
  - `d(a + b) = da + db`, `d(a - b) = da - db`,
  - product rule: `d(a * b) = da * b + a * db`,
  - power rule: `d(a ^ n) = n * a ^ (n - 1) * da`, and `d(a ^ 0) = 0`.

The result only has to be **correct**: it does not have to be in the simplest form. But two cases must be exact: the derivative of a constant or of another variable is exactly the number `0`, and the derivative of `var` is exactly the number `1`.

### Example

```python
expr = ("+", ("*", 3, ("^", "x", 2)), ("*", 2, "x"))      # 3*x^2 + 2*x
d = solve(expr, "x")
evaluate(d, {"x": 5})            # 32 = 6*5 + 2
solve("y", "x")                  # 0
solve("x", "x")                  # 1
```

### Constraints

- Depth up to 200 (recursion is fine). Variables not in `env` raise `KeyError`.
- Do not use finite differences or any library for the derivative.

### Hints

<details>
<summary>Hint 1</summary>

Handle each node type in turn: number, string, tuple. The rule for the node needs the derivatives of the children, which are the recursive calls.

</details>

<details>
<summary>Hint 2</summary>

For the power rule, build `("*", ("*", n, ("^", a, n - 1)), da)`. When `n - 1` is 0 you can leave `("^", a, 0)` in: `evaluate` handles it as 1.

</details>

## Theory

### The simple version

A set of recipes for taking a formula apart: "the derivative of a sum is the sum of the derivatives", "the derivative of a product has two terms". You apply the recipe to each part until only simple pieces are left.

### Key principles

- Symbolic differentiation is **mechanical**: a handful of rules cover all the operations.
- The result can grow very large (**expression swell**): the product rule duplicates sub-expressions. Real systems simplify and share common sub-expressions.
- Automatic differentiation (forward or reverse mode) avoids the swell by computing **values** along the way, not expressions.
- Symbolic derivatives are exact and can be differentiated again (higher-order derivatives) or optimised by a compiler.
- Tools such as SymPy and the graph IRs of compilers (JAX's `jaxpr`, XLA) use the same rule set on their own node types.

## Explanation

`evaluate` recurses over the tree. `solve` returns `1` or `0` for leaf nodes, and for a tuple combines the recursive derivatives of the children with the rule of its operator. The power rule uses the integer exponent to build `n * a^(n-1) * da`. Because the rules are applied exactly, the result evaluates to the true derivative for every input.
