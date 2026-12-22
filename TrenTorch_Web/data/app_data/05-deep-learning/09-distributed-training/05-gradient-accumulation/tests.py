import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
scale_loss = _module.scale_loss
optimizer_steps = _module.optimizer_steps


def test_statement_examples():
    assert solve([1.0, 4.0], [1, 3]) == 3.25
    assert scale_loss(8.0, 4) == 2.0
    assert optimizer_steps(10, 4) == 3


def test_equal_sizes_are_the_plain_average():
    assert solve([1.0, 2.0, 6.0], [5, 5, 5]) == pytest.approx(3.0)


def test_one_micro_batch():
    assert solve([7.0], [3]) == 7.0


def test_arrays_are_combined_elementwise():
    out = solve([np.array([1.0, 2.0]), np.array([3.0, 6.0])], [1, 3])
    assert np.allclose(out, [2.5, 5.0])


def test_the_result_equals_the_full_batch_gradient():
    rng = np.random.default_rng(0)
    X, y, w = rng.normal(size=(23, 3)), rng.normal(size=23), rng.normal(size=3)

    def grad(Xb, yb):
        return (2.0 / len(Xb)) * Xb.T @ (Xb @ w - yb)

    cuts = [0, 5, 6, 14, 23]
    parts = [(X[a:b], y[a:b]) for a, b in zip(cuts, cuts[1:])]
    got = solve([grad(Xb, yb) for Xb, yb in parts], [len(Xb) for Xb, _ in parts])
    assert np.allclose(got, grad(X, y))
    plain = sum(grad(Xb, yb) for Xb, yb in parts) / len(parts)
    assert not np.allclose(plain, grad(X, y))


def test_the_callers_arrays_are_not_changed():
    a, b = np.array([1.0, 1.0]), np.array([3.0, 3.0])
    out = solve([a, b], [1, 1])
    assert np.array_equal(a, [1.0, 1.0]) and np.array_equal(b, [3.0, 3.0])
    out += 100
    assert np.array_equal(a, [1.0, 1.0])


def test_sizes_can_be_floats():
    assert solve([2.0, 4.0], [0.5, 1.5]) == pytest.approx(3.5)


def test_scale_loss():
    assert scale_loss(1.0, 1) == 1.0
    assert scale_loss(3.0, 3) == 1.0
    assert scale_loss(0.0, 8) == 0.0


def test_optimizer_steps():
    assert optimizer_steps(0, 4) == 0
    assert optimizer_steps(1, 4) == 1
    assert optimizer_steps(4, 4) == 1
    assert optimizer_steps(5, 4) == 2
    assert optimizer_steps(12, 1) == 12
    assert optimizer_steps(1000, 8) == 125
    assert optimizer_steps(1001, 8) == 126
