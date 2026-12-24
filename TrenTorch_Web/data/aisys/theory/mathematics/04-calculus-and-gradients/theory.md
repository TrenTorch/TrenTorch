# Calculus and Gradients

Training a model means changing its weights so that the loss goes down. Calculus tells you which way to change each weight and by how much. This chapter builds that idea step by step: the derivative, the chain rule for nested functions, the gradient and its relatives, and finally gradient descent itself. A short section on series comes first, because Taylor series explains why a small step in the right direction works at all.

## The derivative as a limit

The derivative of $f$ at $x$ is the rate of change at that exact point:

$$f'(x) = \lim_{\varepsilon \to 0} \frac{f(x + \varepsilon) - f(x)}{\varepsilon}$$

A computer cannot take a true limit, so it uses a small $\varepsilon$. For $f(x) = x^2$ at $x = 3$, with $\varepsilon = 0.001$, the quotient is $6.001$. As $\varepsilon$ shrinks, the value approaches $6$, which is the exact derivative $2x$ at $x = 3$.

Use the symmetric form $\frac{f(x+\varepsilon) - f(x-\varepsilon)}{2\varepsilon}$ when you check code. Its error shrinks faster as $\varepsilon$ falls.

## The chain rule

A composed function $h(x) = f(g(x))$ has derivative

$$h'(x) = f'(g(x)) \cdot g'(x)$$

Multiply the local rates along the chain. Take $h(x) = (3x + 1)^2$, with inner function $g(x) = 3x + 1$ and outer function $f(u) = u^2$. At $x = 2$, $g = 7$, $g' = 3$, and $f'(7) = 14$. So $h'(2) = 14 \cdot 3 = 42$. A numerical check with a small step gives about $42.0000$, which agrees.

Backpropagation is this rule applied from the output back to the weights, one layer at a time. Each layer multiplies the incoming gradient by its own local derivative.

## Partial derivatives and the gradient

A loss depends on many weights at once. A **partial derivative** $\partial f / \partial x_j$ changes one input and holds the others fixed.

For $f(x, y) = x^2 y$ at $(3, 2)$:

- $\partial f / \partial x = 2xy = 12$
- $\partial f / \partial y = x^2 = 9$

The **gradient** collects these into a vector, $\nabla f = [12, 9]$. It points in the direction of steepest increase. The length of the gradient is the steepest slope.

A **directional derivative** gives the slope along any unit vector $u$: $D_u f = \nabla f \cdot u$. For $f = x^2 + y^2$ at $(1, 2)$ the gradient is $[2, 4]$. Along $u = [3, 4]/5$ the slope is $(2 \cdot 3 + 4 \cdot 4) / 5 = 4.4$. Along the axis $[1, 0]$ it is only $2$, so direction matters.

## Jacobian and Hessian

When a function has many outputs, the gradient of each output forms a row. The stack of rows is the **Jacobian** $J_{ij} = \partial f_i / \partial x_j$. For $f(x, y) = (xy,\; x + y^2)$ at $(2, 3)$:

$$J = \begin{pmatrix} y & x \\ 1 & 2y \end{pmatrix} = \begin{pmatrix} 3 & 2 \\ 1 & 6 \end{pmatrix}$$

The **Hessian** collects second derivatives: $H_{ij} = \partial^2 f / \partial x_i \partial x_j$. It describes how the slope itself bends. For $f = x^2 + 3xy + 2y^2$ the Hessian is $\begin{pmatrix} 2 & 3 \\ 3 & 4 \end{pmatrix}$ everywhere. Its eigenvalues are about $-0.162$ and $6.162$. Mixed signs mean a saddle point. A gradient of zero alone cannot tell a minimum from a saddle, and the Hessian can. The definiteness tests from the previous chapter apply directly.

_Practice:_ [Limit Definition](problem:math-derivatives-first-principles)

_Practice:_ [Chain Rule](problem:math-chain-rule)

_Practice:_ [Partial Derivatives](problem:math-partial-derivatives)

_Practice:_ [Jacobian Matrix](problem:math-jacobian)

_Practice:_ [Hessian Matrix](problem:math-hessian)

_Practice:_ [Directional Derivatives](problem:math-directional-derivatives)

## Series: sums that approach a limit

A **geometric series** multiplies by a fixed ratio $r$ each time: $a + ar + ar^2 + \cdots$. The sum of the first $n$ terms is $a\,(1 - r^n) / (1 - r)$. With $a = 1$, $r = \tfrac{1}{2}$ and $n = 5$, that is $1.9375$. If $|r| < 1$, the infinite sum is $a / (1 - r) = 2$.

A **telescoping series** has terms $f(k) - f(k+1)$, so the middle cancels. For $\sum_{k=1}^{9} \frac{1}{k(k+1)}$, each term equals $\frac{1}{k} - \frac{1}{k+1}$. The total is $1 - \frac{1}{10} = 0.9$, which matches a direct sum.

A **Taylor series** approximates a smooth function near a point $a$:

$$f(x) \approx f(a) + f'(a)(x - a) + \frac{f''(a)}{2}(x - a)^2 + \cdots$$

For $e^{0.1}$, the second-order polynomial gives $1 + 0.1 + 0.005 = 1.105$. The true value is $1.1051709$, an error of about $0.00017$. Near a point, a gradient step is the first-order term of this expansion.

A **Fourier series** writes a periodic signal as a sum of sines and cosines. `np.fft.fft([1, 0, -1, 0])` returns $[0, 2, 0, 2]$. The energy sits in bins 1 and 3, which together describe one cosine. This is why spectra are useful: a signal that looks messy in time can be simple in frequency.

A **moment generating function** packs a distribution into one function, $M_X(t) = \mathbb{E}[e^{tX}]$. For a fair coin $X \in \{0, 1\}$, $M_X(t) = 0.5 + 0.5 e^{t}$. Its derivative at $t = 0$ is $0.5$, which is the mean. The derivatives at zero give the moments.

_Practice:_ [Geometric Series](problem:math-geometric-series)

_Practice:_ [Telescoping Series](problem:math-telescoping-series)

_Practice:_ [Taylor Series](problem:math-taylor-series)

_Practice:_ [Fourier Series & Transforms](problem:math-fourier-series-transforms)

_Practice:_ [Moment & Probability Generating Functions](problem:math-generating-functions)

## Gradient descent

Gradient descent moves against the gradient: $x_{t+1} = x_t - \eta \nabla f(x_t)$. The learning rate $\eta$ sets the step size.

Take $f(x) = x^2$, with gradient $2x$. The update becomes $x_{t+1} = x_t - 0.1 \cdot 2x_t = 0.8 x_t$. Starting at $x_0 = 1$, after five steps $x_5 = 0.8^5 = 0.32768$. Each step shrinks $x$ toward the minimum at $0$. A learning rate of $1$ would give $x_1 = -1$, which oscillates, and a rate above $1$ would diverge.

Batch gradient descent computes the gradient on the whole dataset. Its direction is exact but expensive. **Mini-batch** descent uses a random batch of rows, which gives a noisy but cheap estimate. **Stochastic** gradient descent uses one row per step. For a linear model with squared error, the single-example gradient is $2(x_i \cdot w - y_i) x_i$. With $x = 2$, $y = 3$, $w = 0$, $\eta = 0.1$, the gradient is $2 \cdot (0 - 3) \cdot 2 = -12$, and the update gives $w = 0 - 0.1 \cdot (-12) = 1.2$.

_Practice:_ [Standard (Batch)](problem:math-gradient-descent)

_Practice:_ [Mini-Batch](problem:math-mini-batch-gradient-descent)

_Practice:_ [Stochastic](problem:math-stochastic-gradient-descent)

## Common mistakes

- **Using a step that is too large.** For $f(x) = x^2$ the rate $\eta = 1$ oscillates forever. Start small and watch the loss.
- **Confusing the gradient with the derivative of a vector.** The gradient is a vector of partial derivatives for a scalar function. Jacobians are needed for vector outputs.
- **Reading a zero gradient as a minimum.** A zero gradient can be a saddle. Check the Hessian's eigenvalues.
- **Dropping the inner derivative in a chain.** For $(3x+1)^2$, forgetting the factor $3$ gives $14$ instead of $42$.
- **Using a one-sided difference when checking code.** The symmetric form is more accurate for the same step.

## Check yourself

1. Compute $\partial f / \partial y$ for $f(x, y) = 3x y^2$ at $(1, 2)$.
2. Find $h'(x)$ for $h(x) = \sin(x^2)$.
3. For $f(x) = x^2$ and $\eta = 0.25$, what is $x_1$ when $x_0 = 2$?
4. Why does a zero gradient not prove you are at a minimum?
5. What is $\sum_{k=1}^{n} \frac{1}{k(k+1)}$ in closed form?

<details class="answers">
<summary>Show answers</summary>

1. $\partial f / \partial y = 6xy = 6 \cdot 1 \cdot 2 = 12$.
2. $h'(x) = \cos(x^2) \cdot 2x$.
3. The gradient is $2x = 4$, so $x_1 = 2 - 0.25 \cdot 4 = 1$.
4. The point could be a saddle or a maximum. The Hessian's eigenvalues tell you which.
5. $1 - \frac{1}{n+1} = \frac{n}{n+1}$. For $n = 9$ this is $0.9$.

</details>
