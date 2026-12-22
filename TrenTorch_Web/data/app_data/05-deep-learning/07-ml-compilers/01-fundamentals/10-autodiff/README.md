---
name: mlc-reverse-autodiff-graph-ir
title: Reverse-Mode Autodiff over Graph IR
tags: ['mlc']
difficulty: Advanced
---

## Statement

### The problem

Training needs the **gradient** of the loss with respect to every input. A compiler gets it by running the program forward, then walking it **backwards** and applying the chain rule to each operation. This is **reverse-mode automatic differentiation** (backprop).

A program is a list of statements `[out, op, *args]` on scalar (single number) values, in the same style as a tensor IR. Each name is assigned **once** (no name is reused), and an argument is an input name or an earlier `out`. Supported ops:

| op     | args     | value       | derivative              |
| ------ | -------- | ----------- | ----------------------- |
| `add`  | `a`, `b` | `a + b`     | `1`, `1`                |
| `sub`  | `a`, `b` | `a - b`     | `1`, `-1`               |
| `mul`  | `a`, `b` | `a * b`     | `b`, `a`                |
| `exp`  | `a`      | `e ** a`    | `e ** a`                |
| `relu` | `a`      | `max(a, 0)` | `1` if `a > 0` else `0` |

Implement `solve(program, inputs)`. It returns a dict with the **gradient of the last statement's value** with respect to **every name in `inputs`** (a name that is not used has gradient `0.0`).

### Example

```python
program = [["h", "mul", "x", "w"], ["y", "add", "h", "b"]]
solve(program, {"x": 3.0, "w": 2.0, "b": 1.0})
# y = x*w + b  ->  {"x": 2.0, "w": 3.0, "b": 1.0}
```

When a value is used twice, the gradients **add up**: for `y = x * x` the gradient with respect to `x` is `2x`.

### Constraints

- 1 to 1000 statements. An unknown op raises `ValueError`.
- Do not use finite differences, and do not use an autodiff library.
- Use `math.exp`.

### Hints

<details>
<summary>Hint 1</summary>

First run the program forward and store every value in a dictionary. You need these values in the backward pass (`mul` needs both arguments, `relu` the input, `exp` its output).

</details>

<details>
<summary>Hint 2</summary>

Keep a `grad` dictionary that starts as `{last_out: 1.0}`. Walk the statements in **reverse**, and for each one add `grad[out] * local_derivative` to the gradient of each argument. Add rather than assign, because a value can have several users.

</details>

## Theory

### The simple version

A river with many tributaries. To find how much a spring far upstream adds to the flow at the sea, you start at the sea and go back up the river, splitting the blame at each junction.

### Key principles

- The **chain rule**: if `y = f(h)` and `h = g(x)`, then `dy/dx = dy/dh * dh/dx`. Reverse mode multiplies from the output side, so one backward pass gives the gradient with respect to **all** inputs.
- That is why reverse mode is used for training: a network has millions of inputs (weights) and a single scalar output (loss). Forward mode would need one pass per weight.
- A value with several users receives the **sum** of the gradients from all of them.
- The backward pass needs values from the forward pass, so frameworks keep (or recompute) them. This is the memory cost of training.
- Frameworks such as PyTorch and JAX do exactly this on a recorded graph; compilers do it on the IR so the backward graph can also be optimised.

## Explanation

The solution runs a forward pass into `values`, starting with the inputs. It sets `grad[last_out] = 1.0`, then loops over the statements in reverse. For every statement with a non-zero upstream gradient `g`, it adds `g * local_derivative` to each argument: `add` passes `g` through, `sub` passes `g` and `-g`, `mul` passes `g * b` and `g * a`, `exp` passes `g * value`, and `relu` passes `g` when the input was positive. The result contains `grad.get(name, 0.0)` for every input name.
