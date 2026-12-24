# Autograd and Backpropagation

Training a network means changing each weight a little in the direction that lowers the loss. To know that direction, you need the gradient: how much the loss changes when one weight changes. Backpropagation is the method that computes all gradients in one backward sweep. Autograd is the software that does it for you. This chapter builds the idea from scratch.

## Why the chain rule is enough

Suppose $y = f(g(x))$. The **chain rule** says the slope of $y$ with respect to $x$ is the slope of $f$ times the slope of $g$: $\frac{dy}{dx} = f'(g(x)) \cdot g'(x)$. A network is a long chain of such functions, so the chain rule gives the gradient of the loss with respect to every weight.

Take $c = a \cdot b + a$ with $a = 2$ and $b = 3$. The forward pass gives $c = 6 + 2 = 8$. The local slopes are: $\partial c / \partial a = b + 1 = 4$ and $\partial c / \partial b = a = 2$. Notice that $a$ is used twice, so its gradient collects two contributions. A finite-difference check confirms both numbers: $(f(2.00001, 3) - f(1.99999, 3)) / 0.00002 = 4.0$, and the same for $b$ gives $2.0$.

Backpropagation is this bookkeeping done in a fixed order. Each operation stores enough from the forward pass to compute its own local slope. Then the backward pass multiplies each local slope by the gradient arriving from above.

_Practice:_ [Gradient Tracking (.requires_grad)](problem:dl-tensor-gradient-tracking)

## Local backward rules for add, multiply and matmul

Every operation needs a **backward rule**: given the gradient of the output, return the gradient of each input.

For addition, $z = a + b$ has local slope 1 with respect to both inputs. So the rule is $(\text{grad}, \text{grad})$. Addition copies the gradient through unchanged.

For multiplication, $z = a \cdot b$ has slopes $b$ and $a$. The rule is $(\text{grad} \cdot b, \text{grad} \cdot a)$. This rule needs the forward values, so the forward pass must keep $a$ and $b$.

For matrix multiplication, $C = AB$ with $A$ of shape $(m, k)$ and $B$ of shape $(k, n)$, the rules are:

$$\frac{\partial L}{\partial A} = \frac{\partial L}{\partial C} B^\top \qquad \frac{\partial L}{\partial B} = A^\top \frac{\partial L}{\partial C}$$

The shapes decide the transposes. The output gradient has shape $(m, n)$. Multiplying by $B^\top$ of shape $(n, k)$ gives $(m, k)$, which matches $A$. Here is a check with $A = [[1, 2], [3, 4]]$, $B = [[0, 1], [1, 0]]$, and an output gradient of all ones:

```python
import numpy as np

A = np.array([[1.0, 2.0], [3.0, 4.0]])
B = np.array([[0.0, 1.0], [1.0, 0.0]])
G = np.ones((2, 2))                      # gradient of the output

gA = G @ B.T
gB = A.T @ G
print(gA.tolist())                       # [[1.0, 1.0], [1.0, 1.0]]
print(gB.tolist())                       # [[4.0, 4.0], [6.0, 6.0]]
```

A numeric check confirms `gA[0, 0] = 1.0`. PyTorch uses these same rules inside `MmBackward0`.

## A graph node that remembers its parents

Calling the rules by hand does not scale. A real engine records, for each value, which operation made it and which values were its inputs. The minimal version is a small class with four fields: `data` (the forward value), `grad` (the accumulated gradient), `_prev` (the parent nodes) and `_backward` (a function that pushes gradient into the parents).

```python
class Value:
    def __init__(self, data, _children=()):
        self.data = data
        self.grad = 0.0
        self._prev = set(_children)
        self._backward = lambda: None

    def __add__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data + other.data, (self, other))
        def _backward():
            self.grad += out.grad        # accumulate, never overwrite
            other.grad += out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data * other.data, (self, other))
        def _backward():
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad
        out._backward = _backward
        return out
```

The `+=` matters. When a value is used in two places, each use adds its own contribution. If the code used `=`, the second use would erase the first.

## Topological order: the order that makes backward correct

Consider $c = a \cdot b + a$ again. The gradient of $a$ is only complete after $c$, then $a \cdot b$ have passed their gradients down. If you call a node's `_backward` before all its users have run, its `grad` is still incomplete. The result is a wrong number, with no error.

A **topological order** lists every node after all of its parents. A post-order depth-first walk gives one. Visit the parents first, then append the node. The output node ends up last. Reversing that list gives the order in which each node is safe to process.

```python
def build_topo(root):
    order, seen = [], set()
    def visit(v):
        if v not in seen:
            seen.add(v)
            for p in v._prev:
                visit(p)
            order.append(v)
    visit(root)
    return order
```

The `seen` set makes a node that is reached twice appear once. Without it, the walk would count its parents again.

## Assembling the engine

With the topological order, `backward` needs only four steps: build the order, set the output gradient to 1, then call every node's `_backward` in reverse order.

```python
def backward(root):
    topo = build_topo(root)
    root.grad = 1.0                      # d(root)/d(root) = 1
    for node in reversed(topo):
        node._backward()
```

Running this on the example gives `c.data = 8.0`, `a.grad = 4.0` and `b.grad = 2.0`. For $y = x + x$ with $x = 5$, the output is 10 and `x.grad` becomes 2.0, which is the sum of two contributions of 1.0. Real frameworks do the same walk over tensors instead of scalars, and they release the graph after one backward pass unless you ask them to keep it.

_Practice:_ [Backward for addition](problem:dl-core-backward-addition), [Backward for multiplication](problem:dl-core-backward-multiplication), [Backward for matmul](problem:dl-core-backward-matmul), [Graph Node](problem:dl-core-graph-node), [Topological sort for backward pass](problem:dl-core-topological-sort) and [Assemble Autograd Engine](problem:dl-core-minimal-autograd-engine)

## Checking gradients with finite differences

A hand-written backward rule can be wrong without any error message. A sign flip or a missing transpose still runs. The cure is a second, slow method that is hard to get wrong. The **central difference** estimates the slope:

$$\frac{f(x + \varepsilon) - f(x - \varepsilon)}{2\varepsilon}$$

Compare the two numbers with a **relative error**, not a raw difference. Divide the gap by the larger magnitude. For $f(x) = x^3$ at $x = 2$, the analytic gradient is $3 \cdot 2^2 = 12$. The central difference with $\varepsilon = 10^{-5}$ gives $12.0$ and a relative error of $1.8 \times 10^{-11}$. A wrong formula $2x = 4$ gives a relative error of $0.6667$, which is an easy catch.

The denominator is floored at $10^{-12}$, so two gradients that are both zero do not divide by zero. PyTorch's `torch.autograd.gradcheck` runs this kind of test on every operation it ships.

_Practice:_ [Numerical Gradient Checking](problem:dl-core-numerical-gradient-checking)

## Common mistakes

- **Using `=` when accumulating gradients.** A node used twice keeps only the last contribution. Use `+=`, and reset gradients to zero before each new backward pass.
- **Calling `_backward` in forward order.** A parent runs before its users have added their gradients. Use the reverse of the topological order.
- **Forgetting the transposes in matmul.** The gradient of $A$ is $\partial L / \partial C \cdot B^\top$, not $B \cdot \partial L / \partial C$. Check each gradient's shape against its input.
- **Treating a finished graph as reusable.** After one `backward`, the saved values may be freed. Call the forward pass again, or keep the graph on purpose.
- **Trusting a backward rule that was never checked.** Compare it with a central difference on a few random inputs before you train with it.

## Check yourself

1. For $c = a \cdot b$ with $a = 4$ and $b = 5$, what are $\partial c/\partial a$ and $\partial c/\partial b$?
2. Why does `Value.__add__` use `+=` on `other.grad` instead of `=`?
3. For $C = AB$ with $A$ of shape (3, 2) and $B$ of shape (2, 4), what are the shapes of $\partial L/\partial A$ and $\partial L/\partial B$?
4. Why must the backward pass run in reverse topological order?
5. For $f(x) = x^2$ at $x = 3$, the central difference with $\varepsilon = 10^{-5}$ gives what value, to four decimal places?

<details class="answers">
<summary>Show answers</summary>

1. $\partial c/\partial a = b = 5$ and $\partial c/\partial b = a = 4$.
2. The same node may be used in several places, so it gets one contribution from each use. Each use adds its own contribution, so the total is the sum. Using `=` would keep only the last one.
3. $\partial L/\partial A$ has shape (3, 2), and $\partial L/\partial B$ has shape (2, 4). Each matches its input.
4. A node's gradient is complete only after every node that uses it has run its backward. Reverse topological order guarantees that.
5. $((3.00001)^2 - (2.99999)^2) / (0.00002) = 6.0000$. The exact slope is $2 \cdot 3 = 6$.

</details>
