"""
Regression test: MatmulBackward must give correct gradients for 1-D @ 1-D.

Bug: the 1-D branch used np.outer(a, grad_output), shape (k, 1), so after
reduction every element of b.grad became sum(a): [1,2,3] @ [4,5,6] gave
b.grad == [6, 6, 6] instead of [1, 2, 3].
Fix: handle the dot-product case explicitly (grad_a = g * b, grad_b = g * a).
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "../.."))

import numpy as np
from trentorch.core.autograd import enable_autograd
from trentorch.core.tensor import Tensor

enable_autograd()


def test_dot_product_gradients():
    a = Tensor([1.0, 2.0, 3.0], requires_grad=True)
    b = Tensor([4.0, 5.0, 6.0], requires_grad=True)
    (a @ b).backward()
    np.testing.assert_allclose(a.grad, [4.0, 5.0, 6.0])
    np.testing.assert_allclose(b.grad, [1.0, 2.0, 3.0])


def test_dot_product_scaled_upstream_gradient():
    a = Tensor([1.0, -2.0], requires_grad=True)
    b = Tensor([3.0, 0.5], requires_grad=True)
    ((a @ b) * 3.0).backward()
    np.testing.assert_allclose(a.grad, [9.0, 1.5])
    np.testing.assert_allclose(b.grad, [3.0, -6.0])


def test_matrix_vector_unchanged():
    A = Tensor(np.ones((2, 3)), requires_grad=True)
    v = Tensor([1.0, 2.0, 3.0], requires_grad=True)
    (A @ v).sum().backward()
    np.testing.assert_allclose(A.grad, [[1.0, 2.0, 3.0], [1.0, 2.0, 3.0]])
    np.testing.assert_allclose(v.grad, [2.0, 2.0, 2.0])
