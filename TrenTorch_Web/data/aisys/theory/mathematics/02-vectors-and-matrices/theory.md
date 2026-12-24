# Vectors, Matrices and Their Products

Almost every ML model is a chain of a few operations on arrays of numbers: multiply, add, sum, compare. This chapter covers the objects those arrays hold and the operations you will meet most often. Learn these first. The later chapters on solving systems and on calculus all build on them.

## Vectors, matrices and tensors

A single number is a **scalar**. A list of numbers is a **vector**. A grid of numbers is a **matrix**. A stack of grids is a **tensor**. The word tensor is used loosely in ML for any array with any number of axes.

The **shape** of an array is the length of each axis, written as a tuple. The **number of dimensions** (`ndim`) is how many axes it has. A scalar has shape `()`. A vector of three numbers has shape `(3,)`. A $2 \times 2$ matrix has shape `(2, 2)`.

A batch of 32 colour images, each $64 \times 64$ pixels with 3 colour channels, is a rank-4 tensor with shape `(32, 3, 64, 64)`. It holds $32 \times 3 \times 64 \times 64 = 393{,}216$ numbers. The same ideas apply, just with more axes.

Two operations can look alike but differ. Element-wise multiplication `A * B` multiplies entries at the same position. Matrix multiplication `A @ B` is a different operation, covered below. Mixing them up is a common source of shape errors.

_Practice:_ [Vectors, Matrices & Tensors](problem:math-vectors-matrices-tensors)

## Dot products and norms

The **dot product** of two vectors of equal length multiplies matching entries and adds the results:

$$a \cdot b = \sum_{i} a_i b_i$$

For $a = [1, 2, 3]$ and $b = [4, 5, 6]$ the answer is $1 \cdot 4 + 2 \cdot 5 + 3 \cdot 6 = 32$. A large positive dot product means the two vectors point roughly the same way. Zero means they are perpendicular. A negative value means they point roughly opposite ways.

A **norm** is one number that measures the size of a vector. The most common is the Euclidean (L2) norm:

$$\lVert x \rVert_2 = \sqrt{\sum_i x_i^2}$$

For $x = [3, 4]$ this is $\sqrt{9 + 16} = 5$. The L2 norm is the square root of the dot product of a vector with itself. The L1 norm adds absolute values, and for $[3, -4]$ it gives $7$. The infinity norm takes the largest absolute value, $4$ here.

Dividing a vector by its norm gives a **unit vector**, one that points the same way and has length 1. $[3, 4] / 5 = [0.6, 0.8]$, and its norm is $1.0$.

_Practice:_ [Dot Product & Vector Norms](problem:math-dot-product-norms)

_Practice:_ [Vector Norms](problem:numpy-vector-norms)

## Matrix multiplication and transpose

Matrix multiplication takes a matrix $A$ of shape $(m, n)$ and a matrix $B$ of shape $(n, p)$. The result $C$ has shape $(m, p)$:

$$C_{ij} = \sum_{k=1}^{n} A_{ik} B_{kj}$$

Each entry of $C$ is one dot product: row $i$ of $A$ against column $j$ of $B$. The inner sizes must match. The $n$ in the middle is the number that has to agree.

Worked example with $A = \begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}$ and $B = \begin{pmatrix} 5 & 6 \\ 7 & 8 \end{pmatrix}$:

- $C_{11} = 1 \cdot 5 + 2 \cdot 7 = 19$
- $C_{12} = 1 \cdot 6 + 2 \cdot 8 = 22$
- $C_{21} = 3 \cdot 5 + 4 \cdot 7 = 43$
- $C_{22} = 3 \cdot 6 + 4 \cdot 8 = 50$

So $AB = \begin{pmatrix} 19 & 22 \\ 43 & 50 \end{pmatrix}$. The element-wise product $A * B$ is $\begin{pmatrix} 5 & 12 \\ 21 & 32 \end{pmatrix}$, a different answer. Also $BA$ is $\begin{pmatrix} 23 & 34 \\ 31 & 46 \end{pmatrix}$, so matrix multiplication is not commutative in general.

The **transpose** $X^\top$ swaps rows and columns: $X^\top_{ji} = X_{ij}$. A layer that stores its weights as `(out_features, in_features)` needs a transpose before it can multiply a batch of inputs shaped `(batch, in_features)`. In NumPy, a transpose does not copy the data. It changes how the array's memory is read.

A common ML pattern is `A @ B.T`. Entry $(i, j)$ is the dot product of row $i$ of $A$ with row $j$ of $B$. For the matrices above, `A @ B.T` gives $\begin{pmatrix} 17 & 23 \\ 39 & 53 \end{pmatrix}$. This is how you compare every query with every key in attention.

_Practice:_ [Matrix Multiplication](problem:math-matrix-multiplication)

_Practice:_ [Transpose of a Matrix](problem:math-transpose)

_Practice:_ [Matrix Multiplication](problem:numpy-matrix-multiplication)

_Practice:_ [Transpose](problem:numpy-transpose-in-linear-algebra)

## Projection and the trace

The **projection** of $a$ onto $b$ is the part of $a$ that points along $b$:

$$\text{proj}_b(a) = \frac{a \cdot b}{b \cdot b}\, b$$

Take $a = [3, 4]$ and $b = [1, 0]$. Then $a \cdot b = 3$ and $b \cdot b = 1$, so the projection is $3 \cdot [1, 0] = [3, 0]$. The rest, $a - \text{proj}_b(a) = [0, 4]$, is perpendicular to $b$. Gram-Schmidt, covered in the next chapter, repeats this step.

The **trace** of a square matrix is the sum of its diagonal entries: $\text{tr}(A) = \sum_i A_{ii}$. For $A$ above, $\text{tr}(A) = 1 + 4 = 5$. Trace has a useful property: $\text{tr}(AB) = \text{tr}(BA)$ even when $A$ and $B$ are not square. For our matrices both sides equal $69$, because $19 + 50 = 69$ and $23 + 46 = 69$.

_Practice:_ [Vector Projection](problem:math-vector-projection)

_Practice:_ [Trace of a Matrix](problem:math-trace-of-a-matrix)

## Cosine similarity

Cosine similarity compares direction and ignores length:

$$\cos\theta = \frac{a \cdot b}{\lVert a \rVert_2 \, \lVert b \rVert_2}$$

The result is between $-1$ and $1$. For $a = [1, 2]$ and $b = [2, 4]$ (same direction, different length) the value is $1$. For $[1, 0]$ and $[0, 1]$ it is $0$.

Floating point can break the exact value. In NumPy, the cosine for $[1, 2]$ and $[2, 4]$ comes out as $0.9999999999999998$, not $1$. Rounding can also push a value a hair above $1$. Then `np.arccos` returns `nan`, so clip the result to $[-1, 1]$ before taking an angle. Also return a safe value when a vector has length zero, instead of dividing by zero.

Embedding search uses this measure because a long document and a short one about the same topic should score as similar.

_Practice:_ [Cosine Similarity](problem:linear-algebra-cosine-similarity)

## Running it in NumPy

```python
import numpy as np

a = np.array([1, 2, 3])
b = np.array([4, 5, 6])
print(np.dot(a, b))              # 32

A = np.array([[1, 2], [3, 4]])
B = np.array([[5, 6], [7, 8]])
print(A @ B)                     # [[19 22] [43 50]]
print(A * B)                     # [[ 5 12] [21 32]]
print(A @ B.T)                   # [[17 23] [39 53]]

print(np.linalg.norm(np.array([3.0, 4.0])))  # 5.0
```

`np.dot` and `@` agree for two matrices. For two 1-D vectors, both return the dot product. Prefer `@` for matrix products, because its meaning does not depend on the input shapes. Use `np.linalg.norm` for norms, since it supports the L1, L2 and infinity cases through `ord`.

_Practice:_ [Dot Product](problem:numpy-np-dot)

## Common mistakes

- **Using `*` where `@` is meant.** `*` pairs entries at the same position and does not sum. `@` computes row-by-column dot products. Check shapes before you multiply.
- **Forgetting the transpose.** A weight matrix stored as `(out, in)` needs `.T` before it can act on `(batch, in)` inputs. A shape error is the usual sign.
- **Assuming $AB = BA$.** Matrix multiplication depends on order. Test with small matrices when in doubt.
- **Dividing by a zero norm.** A zero vector has no direction. Handle it explicitly in cosine similarity and normalization.
- **Trusting exact equality on floats.** Results such as $0.9999999999999998$ are normal. Compare with a tolerance, for example `np.isclose`.

## Check yourself

1. What is the shape of a batch of 8 grayscale images, each $28 \times 28$ pixels?
2. Compute $[1, -2, 3] \cdot [4, 0, -1]$.
3. For $A = \begin{pmatrix} 2 & 0 \\ 1 & 3 \end{pmatrix}$ and $B = \begin{pmatrix} 1 & 4 \\ 2 & 1 \end{pmatrix}$, what is the $(1, 2)$ entry of $AB$?
4. Find the L2 norm and the unit vector for $v = [6, 8]$.
5. A weight matrix has shape `(10, 4)`, and the input batch has shape `(32, 4)`. Which transpose makes `input @ W` legal, and what is the output shape?

<details class="answers">
<summary>Show answers</summary>

1. $(8, 28, 28)$, because the batch axis is first and holds 8 images.
2. $1 \cdot 4 + (-2) \cdot 0 + 3 \cdot (-1) = 4 + 0 - 3 = 1$.
3. Row 1 of $A$ is $[2, 0]$ and column 2 of $B$ is $[4, 1]$. So $2 \cdot 4 + 0 \cdot 1 = 8$.
4. $\sqrt{36 + 64} = 10$. The unit vector is $[0.6, 0.8]$.
5. The input is `(32, 4)` and must multiply a matrix whose first axis is 4. Use `W.T`, which has shape `(4, 10)`. The output shape is `(32, 10)`.

</details>
