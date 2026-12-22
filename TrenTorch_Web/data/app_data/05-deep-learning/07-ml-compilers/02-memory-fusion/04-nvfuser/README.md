---
name: compiler-nvfuser
title: 'NVIDIA Triton/NVFuser'
tags: [compilers]
difficulty: Advanced
---

## Statement

### The problem

Fusion compilers such as NVFuser and Triton do not run a graph op by op: they **generate the source code of one kernel** for a whole group of element-wise operations, and then compile it. In this question you write the code generator, for scalar kernels written in Python.

A program is a list of statements `[out, op, *args]` in the style of a tensor IR. Every name is a variable of the kernel: an input, or the `out` of an earlier statement. Supported ops:

| op     | args     | generated expression |
| ------ | -------- | -------------------- |
| `add`  | `a`, `b` | `a + b`              |
| `sub`  | `a`, `b` | `a - b`              |
| `mul`  | `a`, `b` | `a * b`              |
| `neg`  | `a`      | `-a`                 |
| `relu` | `a`      | `max(a, 0)`          |

Implement two functions. The signatures are already in the editor.

- `solve(program, inputs)` returns the **source text** of a Python function named `kernel` whose parameters are the names in `inputs` (in that order). The body has **one line per statement**, written as `    out = expression` (four spaces), then a final line `    return last_out` for the last statement's `out`. Lines are joined with `\n` and there is no trailing newline. An unknown op raises `ValueError`.
- `compile_kernel(source)` runs the source with `exec` and returns the `kernel` function.

### Example

```python
program = [["t", "mul", "x", "y"], ["u", "add", "t", "x"], ["v", "relu", "u"]]
print(solve(program, ["x", "y"]))
```

```
def kernel(x, y):
    t = x * y
    u = t + x
    v = max(u, 0)
    return v
```

`compile_kernel(source)(2, 3)` is `8`, and `compile_kernel(source)(-2, 3)` is `0`.

### Constraints

- Names are valid Python identifiers and each `out` is assigned once. The program has at least one statement.
- Do not evaluate the program in `solve`: only generate text.

### Hints

<details>
<summary>Hint 1</summary>

Keep a dictionary from the op name to a function that builds the expression text, for example `"add": lambda a, b: f"{a} + {b}"`.

</details>

<details>
<summary>Hint 2</summary>

`namespace = {}` then `exec(source, namespace)` defines `kernel` inside it, and `namespace["kernel"]` is the function.

</details>

## Theory

### The simple version

Instead of a cook following a recipe one step at a time, you write down the whole recipe as one instruction card that a machine can follow at full speed. Writing the card is the "compilation".

### Key principles

- **Code generation** turns the fused graph into a single kernel body: each statement becomes a line, and the intermediate values are plain local variables that the compiler keeps in registers.
- One generated kernel replaces many launches, and there are no intermediate arrays in memory.
- The generated text is compiled by a real compiler (NVRTC for CUDA, LLVM for Triton) and cached by a key built from the source and the options (see the kernel-cache question).
- Generating **text** is simple but fragile (names, quoting, precedence). Real compilers build an AST first, and parenthesise carefully. Here every expression is a single operation on names, so no parentheses are needed.
- Python's `exec` is used here only because the source comes from your own generator. Never `exec` text from an untrusted source.

## Explanation

`solve` builds the header `def kernel(<inputs>):`, then for each statement checks the op, builds the expression text with the argument names, and appends `    out = expression`. It ends with a return line for the last `out`. `compile_kernel` executes the text in a fresh dictionary and returns the `kernel` entry.
