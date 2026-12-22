import numpy as np

from _load import load_solution

_module = load_solution(__file__)
GradAccumulator = _module.GradAccumulator
effective_batch = _module.effective_batch


def test_statement_example():
    acc = GradAccumulator(3)
    assert acc.backward(1.0) is None
    assert acc.backward(2.0) is None
    assert acc.backward(6.0) == 3.0
    assert acc.pending == 0


def test_pending_counts_up_and_resets():
    acc = GradAccumulator(4)
    assert acc.pending == 0
    for i in range(1, 4):
        acc.backward(1.0)
        assert acc.pending == i
    acc.backward(1.0)
    assert acc.pending == 0


def test_one_step_returns_the_gradient_at_once():
    acc = GradAccumulator(1)
    assert acc.backward(5.0) == 5.0
    assert acc.backward(7.0) == 7.0


def test_second_cycle_starts_empty():
    acc = GradAccumulator(2)
    acc.backward(100.0)
    assert acc.backward(300.0) == 200.0
    acc.backward(1.0)
    assert acc.backward(3.0) == 2.0


def test_arrays_are_averaged_elementwise():
    acc = GradAccumulator(2)
    acc.backward(np.array([1.0, 2.0]))
    out = acc.backward(np.array([3.0, 6.0]))
    assert np.allclose(out, [2.0, 4.0])


def test_callers_arrays_are_not_modified():
    a, b, c = np.array([1.0, 1.0]), np.array([2.0, 2.0]), np.array([3.0, 3.0])
    acc = GradAccumulator(3)
    acc.backward(a)
    acc.backward(b)
    acc.backward(c)
    assert np.array_equal(a, [1.0, 1.0])
    assert np.array_equal(b, [2.0, 2.0])
    assert np.array_equal(c, [3.0, 3.0])


def test_a_returned_gradient_is_not_changed_later():
    acc = GradAccumulator(2)
    acc.backward(np.array([1.0]))
    out = acc.backward(np.array([3.0]))
    kept = out.copy()
    acc.backward(np.array([50.0]))
    acc.backward(np.array([70.0]))
    assert np.array_equal(out, kept)


def test_equals_the_full_batch_gradient():
    rng = np.random.default_rng(0)
    X, y, w = rng.normal(size=(32, 3)), rng.normal(size=32), rng.normal(size=3)

    def grad(Xb, yb):
        return (2.0 / len(Xb)) * Xb.T @ (Xb @ w - yb)

    acc = GradAccumulator(4)
    result = None
    for k in range(4):
        result = acc.backward(grad(X[k * 8:(k + 1) * 8], y[k * 8:(k + 1) * 8]))
    assert np.allclose(result, grad(X, y))


def test_effective_batch():
    assert effective_batch(32, 8) == 256
    assert effective_batch(32, 8, workers=4) == 1024
    assert effective_batch(1, 1) == 1
    assert effective_batch(16, 1, 8) == 128


def test_two_accumulators_are_independent():
    a, b = GradAccumulator(2), GradAccumulator(2)
    a.backward(1.0)
    assert b.pending == 0
    assert b.backward(4.0) is None
    assert a.pending == 1
