import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
local_gradient = _module.local_gradient
solve = _module.solve


def data(seed, n, d):
    r = np.random.default_rng(seed)
    return r.normal(size=d), r.normal(size=(n, d)), r.normal(size=n)


def test_local_gradient_by_hand():
    w = np.array([1.0])
    X = np.array([[1.0], [2.0]])
    y = np.array([0.0, 0.0])
    # errors 1 and 2: (2/2) * (1*1 + 2*2) = 5
    assert np.allclose(local_gradient(w, X, y), [5.0])


def test_local_gradient_matches_finite_differences():
    w, X, y = data(1, 12, 3)
    loss = lambda v: np.mean((X @ v - y) ** 2)
    expected = np.array([(loss(w + 1e-6 * e) - loss(w - 1e-6 * e)) / 2e-6 for e in np.eye(3)])
    assert np.allclose(local_gradient(w, X, y), expected, atol=1e-5)


def test_one_worker_is_the_plain_gradient():
    w, X, y = data(2, 10, 4)
    assert np.allclose(solve(w, X, y, 1), local_gradient(w, X, y))


def test_average_equals_full_batch_gradient():
    for workers in (1, 2, 3, 4, 6, 12):
        w, X, y = data(workers, 12, 5)
        assert np.allclose(solve(w, X, y, workers), local_gradient(w, X, y))


def test_one_row_per_worker():
    w, X, y = data(3, 8, 3)
    assert np.allclose(solve(w, X, y, 8), local_gradient(w, X, y))


def test_shards_are_contiguous_and_equal():
    # The first two rows are small and the last two are large, so each shard's own
    # gradient is different, and the answer must be the mean of the two shard gradients.
    X = np.array([[1.0], [1.0], [10.0], [10.0]])
    y = np.zeros(4)
    w = np.array([1.0])
    shard_a = local_gradient(w, X[:2], y[:2])
    shard_b = local_gradient(w, X[2:], y[2:])
    assert np.allclose(solve(w, X, y, 2), (shard_a + shard_b) / 2)


def test_not_divisible_raises():
    w, X, y = data(4, 10, 2)
    with pytest.raises(ValueError):
        solve(w, X, y, 3)


def test_inputs_are_not_modified():
    w, X, y = data(5, 8, 3)
    copies = (w.copy(), X.copy(), y.copy())
    solve(w, X, y, 4)
    for before, after in zip(copies, (w, X, y)):
        assert np.array_equal(before, after)


def test_result_shape():
    w, X, y = data(6, 8, 7)
    assert solve(w, X, y, 2).shape == (7,)


def test_replicas_stay_in_sync_after_a_step():
    w, X, y = data(7, 16, 4)
    g = solve(w, X, y, 4)
    updated = [w - 0.1 * g for _ in range(4)]
    for u in updated[1:]:
        assert np.array_equal(u, updated[0])
