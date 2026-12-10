"""
Regression test: SliceBackward must accumulate gradients for repeated indices.

Bug: grad_input[self.key] = grad_output overwrites duplicate positions, so
x[[0, 0, 2]].sum() gave x.grad == [1, 0, 1] instead of [2, 0, 1].
Fix: np.add.at(grad_input, self.key, grad_output).
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "../.."))

import numpy as np
from trentorch.core.autograd import enable_autograd
from trentorch.core.tensor import Tensor

enable_autograd()


def test_repeated_indices_accumulate_gradient():
    x = Tensor([10.0, 20.0, 30.0], requires_grad=True)
    x[[0, 0, 2]].sum().backward()
    np.testing.assert_allclose(x.grad, [2.0, 0.0, 1.0])


def test_repeated_rows_accumulate_gradient_2d():
    x = Tensor(np.arange(6.0).reshape(3, 2), requires_grad=True)
    x[[1, 1, 1]].sum().backward()
    np.testing.assert_allclose(x.grad, [[0.0, 0.0], [3.0, 3.0], [0.0, 0.0]])


def test_basic_slices_unchanged():
    x = Tensor([1.0, 2.0, 3.0, 4.0], requires_grad=True)
    x[1:3].sum().backward()
    np.testing.assert_allclose(x.grad, [0.0, 1.0, 1.0, 0.0])

    y = Tensor(np.ones((2, 3)), requires_grad=True)
    y[:, 1].sum().backward()
    np.testing.assert_allclose(y.grad, [[0.0, 1.0, 0.0], [0.0, 1.0, 0.0]])
