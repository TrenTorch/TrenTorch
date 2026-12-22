---
name: mlc-algebraic-simplification
title: Algebraic Simplification
tags: ['mlc']
difficulty: Intermediate
---

## Statement

### The problem

Before generating code, a compiler rewrites expressions into cheaper, equal ones: `x * 1` becomes `x`, `x + 0` becomes `x`, and `3 + 4` becomes `7`. This is **algebraic simplification** (with constant folding), and it often removes whole kernels.

An expression is one of:

- a number (`int` or `float`), a constant,
- a string, a variable such as `"x"`,
- a tuple `(op, left, right)` where `op` is `"+"`, `"-"` or `"*"`.

Implement `solve(expr)` that returns the simplified expression. Simplify **bottom-up**: first simplify both children, then apply the first matching rule to the result.

| rule                            | result                                 |
| ------------------------------- | -------------------------------------- |
| both children are numbers       | the number computed (constant folding) |
| `a + 0`, `0 + a`                | `a`                                    |
| `a - 0`                         | `a`                                    |
| `a * 1`, `1 * a`                | `a`                                    |
| `a * 0`, `0 * a`                | `0`                                    |
| `a - a` (two equal expressions) | `0`                                    |

If no rule matches, return the tuple with its simplified children. The input must not be modified.

### Examples

```python
solve(("+", "x", 0))                              # "x"
solve(("*", ("+", "x", 0), 1))                    # "x"
solve(("*", "y", ("-", 3, 3)))                    # 0
solve(("+", ("*", 2, 3), "x"))                    # ("+", 6, "x")
solve(("-", ("+", "a", "b"), ("+", "a", "b")))    # 0
```

### Constraints

- Depth up to 5000, so use a loop with an explicit stack, not plain recursion.
- Numbers compare by value: `1.0` counts as `1`.

### Hints

<details>
<summary>Hint 1</summary>

The rules only look at the **already simplified** children, so one bottom-up pass is enough. Each rule produces something smaller or equal, never a new opportunity above it that the pass would miss, apart from the cases the table lists.

</details>

<details>
<summary>Hint 2</summary>

To avoid recursion, run a post-order walk with a stack and keep a second stack of finished results. Or process the tree by pushing `(node, visited)` markers.

</details>

## Theory

### The simple version

Tidying a sum of money: "two coins of 5 plus nothing plus a coin of 1" is just "11". Every step keeps the amount the same but writes it in a shorter way.

### Key principles

- A rewrite is valid only if it keeps the **value** the same for every value of the variables. `x * 0 = 0` is true for numbers (but not for floating point `NaN` or `inf`, which real compilers handle with flags such as `-ffast-math`).
- **Constant folding** does work at compile time so it is not done on every run.
- Applying rules **bottom-up** means every sub-expression is already in simplest form when its parent is considered.
- Production compilers apply a large set of such rewrite rules repeatedly until nothing changes (a **fixed point**). This question's rule set reaches it in one pass.
- Simplification is the basis for dead-code elimination, strength reduction and many other optimisations.

## Explanation

The solution walks the tree post-order with an explicit stack. When both children of a node are done, it applies the rules in the order of the table to the simplified children and pushes the result on a `done` stack. The rule check for `a - a` uses ordinary tuple equality, which compares whole sub-expressions. A constant `0` or `1` is recognised with `isinstance(x, (int, float))` and `x == 0` or `x == 1`.
