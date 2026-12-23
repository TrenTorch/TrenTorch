# Linear Systems and Matrix Structure

Many ML problems reduce to finding $x$ with $Ax = b$, including least squares. This chapter covers solving that equation and the structure inside a matrix.

## Why not the inverse

For a single number, $3x = 6$ is solved by $x = 6 / 3$. The matrix version is $x = A^{-1} b$. The inverse exists only when $\det(A) \neq 0$. For $A = \begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}$ the inverse is $\begin{pmatrix} -2 & 1 \\ 1.5 & -0.5 \end{pmatrix}$, and $\det(A) = -2$.

Computing an inverse is slower and less accurate than solving directly. Use `np.linalg.solve(A, b)`. For $2x + y = 5$ and $x - y = 1$, the NumPy call returns $[2, 1]$.

```python
import numpy as np

A = np.array([[2.0, 1.0], [1.0, -1.0]])
b = np.array([5.0, 1.0])
x = np.linalg.solve(A, b)
print(x)                              # [2. 1.]
print(np.linalg.norm(A @ x - b))      # 0.0, the residual
```

Check the residual $\lVert Ax - b \rVert$ after any solve. Near zero means the answer fits.

_Practice:_ [Inverse of a Matrix](problem:math-matrix-inverse)

_Practice:_ [Inverse & Determinant](problem:numpy-inverse-and-determinant)

## Gaussian elimination

Elimination removes one variable at a time. Subtract a multiple of row $j$ from row $i$ so that the entry below the pivot becomes zero. The multiplier is $\ell = A_{ij} / A_{jj}$. Repeat for every column until the matrix is upper-triangular. Then back substitution solves the last row first and works upward.

For $\begin{pmatrix} 2 & 1 \\ 4 & 3 \end{pmatrix} x = \begin{pmatrix} 5 \\ 11 \end{pmatrix}$, the multiplier is $4 / 2 = 2$. Row 2 minus $2 \times$ row 1 gives $\begin{pmatrix} 0 & 1 \end{pmatrix} x = 11 - 10 = 1$, so $x_2 = 1$. Row 1 then gives $2 x_1 + 1 = 5$, so $x_1 = 2$.

Elimination needs about $\tfrac{2}{3} n^3$ operations for an $n \times n$ system. Real solvers swap rows so the largest entry is the pivot, which keeps rounding error small.

_Practice:_ [Gaussian Elimination](problem:math-gaussian-elimination)

_Practice:_ [Solving Linear Systems](problem:numpy-solving-linear-systems)

## LU decomposition

The multipliers from elimination are worth keeping. Store them in a lower-triangular matrix $L$ with ones on the diagonal, and keep the eliminated matrix as the upper-triangular $U$. Then $A = LU$.

For the matrix above, $L = \begin{pmatrix} 1 & 0 \\ 2 & 1 \end{pmatrix}$ and $U = \begin{pmatrix} 2 & 1 \\ 0 & 1 \end{pmatrix}$. Multiplying them gives $A$ back.

The payoff comes when you have many right-hand sides $b$ for one matrix $A$. Factor once, which costs about $O(n^3)$. Each new $b$ then needs only two triangular solves, forward and back, which cost $O(n^2)$ each. That is much cheaper than elimination every time.

_Practice:_ [LU Decomposition](problem:math-lu-decomposition)

## Orthogonal bases: Gram-Schmidt, Householder and QR

An orthonormal basis is a set of unit vectors that are all perpendicular to each other. Gram-Schmidt builds one. Keep the first vector, scaled to length 1. For each next vector, subtract its projections onto the earlier basis vectors, then normalize what is left.

Take $v_1 = [1, 1]$ and $v_2 = [1, 0]$. Then $u_1 = [1, 1]/\sqrt{2}$. The leftover of $v_2$ is $v_2 - (v_2 \cdot u_1) u_1 = [1, 0] - [0.5, 0.5] = [0.5, -0.5]$. Normalizing gives $u_2 = [1, -1]/\sqrt{2}$. The dot product $u_1 \cdot u_2$ is $0$.

Gram-Schmidt loses accuracy for nearly parallel vectors. Householder reflections avoid this. It is a mirror across a plane. For $x = [3, 4]$ the mirror vector is $v = x - \alpha e_1$ with $\alpha = -5$, so $v = [8, 4]$. The reflection $H = I - 2vv^\top / (v^\top v)$ maps $x$ to $[-5, 0]$, the same length. Householder QR uses one mirror per column.

QR factorization writes $A = QR$, with $Q$ orthonormal and $R$ upper-triangular. For $A = \begin{pmatrix} 1 & 1 \\ 1 & 0 \end{pmatrix}$, `np.linalg.qr` returns a $Q$ and an $R$ whose product is $A$ up to rounding. Its diagonal entries of $R$ are negative. That is a sign choice, not an error. Gram-Schmidt gives positive diagonals.

QR solves least squares without forming $A^\top A$, which squares the condition number and loses accuracy.

_Practice:_ [Gram-Schmidt Process](problem:math-gram-schmidt)

_Practice:_ [Householder Reflections](problem:math-householder-reflections)

_Practice:_ [QR Factorization using Reflections](problem:math-householder-qr)

_Practice:_ [QR Decomposition](problem:math-qr-decomposition)

## Rank, nullity and eigenvalues

The rank of a matrix counts its independent rows, or equivalently its independent columns. For $\begin{pmatrix} 1 & 2 \\ 2 & 4 \end{pmatrix}$ the second row is twice the first, so the rank is $1$ and the determinant is $0$. The null space is every $x$ with $Ax = 0$. Here $[2, -1]$ works, since $1 \cdot 2 + 2 \cdot (-1) = 0$. The rank-nullity theorem says rank plus nullity equals the number of columns, here $1 + 1 = 2$.

An eigenvector $v$ of $A$ satisfies $Av = \lambda v$. Only the direction is kept, and $\lambda$ is the stretch. For the symmetric matrix $\begin{pmatrix} 2 & 1 \\ 1 & 2 \end{pmatrix}$ the eigenvalues are $3$ and $1$, with eigenvectors $[1, 1]/\sqrt{2}$ and $[-1, 1]/\sqrt{2}$. Check the first: $A[1,1] = [3, 3] = 3 \cdot [1, 1]$.

_Practice:_ [Rank & Nullity of a Matrix](problem:math-rank-and-nullity)

_Practice:_ [Eigenvalues & Eigenvectors](problem:math-eigenvalues-eigenvectors)

## Singular value decomposition

Eigendecomposition needs a square matrix. The SVD works for any matrix: $A = U \Sigma V^\top$. The singular values in $\Sigma$ are non-negative and sorted from largest to smallest.

For $A = \begin{pmatrix} 3 & 0 \\ 0 & 1 \end{pmatrix}$ the singular values are $3$ and $1$. Keep only the largest one and rebuild the matrix. The error, measured as the Frobenius norm, is exactly $1$, the value you dropped. This is the basis of low-rank compression: keep the top $k$ singular values, and the error is set by the ones you threw away.

_Practice:_ [Singular Value Decomposition](problem:math-svd)

## Definiteness: bowls, saddles and hilltops

A symmetric matrix $A$ defines the quadratic form $x^\top A x$. Its sign pattern tells you the shape of the surface. The Hessian of a loss function is one such matrix, so this matters for optimization.

- **Positive definite**: all eigenvalues are $> 0$. Example $\begin{pmatrix} 2 & 0 \\ 0 & 3 \end{pmatrix}$, a bowl with a single minimum.
- **Positive semi-definite**: all eigenvalues are $\ge 0$, and at least one is $0$. Example $\begin{pmatrix} 1 & 0 \\ 0 & 0 \end{pmatrix}$, a bowl with a flat valley.
- **Negative definite**: all eigenvalues are $< 0$. A hilltop.
- **Indefinite**: eigenvalues of both signs. Example $\begin{pmatrix} 1 & 0 \\ 0 & -1 \end{pmatrix}$, a saddle.

To classify a matrix, compute its eigenvalues. `np.linalg.eigvalsh` is the right call for symmetric matrices. It returns real values in ascending order, so `eigvalsh(A)[0]` tells you the smallest one.

_Practice:_ [Positive-definite Matrices](problem:math-positive-definite-matrices)

_Practice:_ [Positive Semi-Definite Matrices](problem:math-positive-semidefinite-matrices)

_Practice:_ [Negative Definite & Semi-Definite Matrices](problem:math-negative-definite-matrices)

_Practice:_ [Classifying Definiteness](problem:math-definiteness-classification)

## Putting it together

A realistic solve has three steps: check invertibility through the rank or determinant, solve with a stable method, then measure the residual.

_Practice:_ [Assemble: Solve a Linear System end-to-end](problem:numpy-assemble-solve-a-linear-system)

## Common mistakes

- **Calling `inv` to solve a system.** Use `np.linalg.solve`. It is faster and more accurate.
- **Testing a determinant for exact zero.** Floating-point determinants are rarely exactly $0$. Check the rank or the smallest singular value against a tolerance.
- **Reading the sign of a QR factor as a bug.** Libraries may flip signs. Only the product $QR$ and the orthonormality of $Q$ matter.
- **Using `eig` on a symmetric matrix.** Use `eigh` or `eigvalsh`. They guarantee real eigenvalues and are more stable.
- **Forgetting that positive semi-definite allows zeros.** A zero eigenvalue means the matrix is singular, so its inverse does not exist.

## Check yourself

1. Solve $3x + y = 7$ and $x - y = 1$ by elimination.
2. What is the rank of $\begin{pmatrix} 2 & 4 \\ 1 & 2 \end{pmatrix}$, and what does that say about its inverse?
3. Are the eigenvalues of $\begin{pmatrix} 2 & 0 \\ 0 & -3 \end{pmatrix}$ enough to classify it, and into which class does it fall?
4. Why is LU useful when you have many right-hand sides for one matrix?
5. Why does a Householder reflection keep the length of a vector, and why does that matter for QR?

<details class="answers">
<summary>Show answers</summary>

1. Add the equations: $4x = 8$, so $x = 2$. Then $y = x - 1 = 1$. Check: $3 \cdot 2 + 1 = 7$.
2. The second row is half the first, so the rank is $1$. The determinant is $0$, so there is no inverse.
3. Yes. The eigenvalues are $2$ and $-3$, of mixed sign, so the matrix is indefinite. It is a saddle.
4. You factor once, at $O(n^3)$. Each new right-hand side then needs only two triangular solves, at $O(n^2)$ each.
5. A reflection is a mirror, so it preserves lengths and angles. That keeps $Q$ orthogonal, and an orthogonal $Q$ does not amplify rounding error.

</details>
