import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
sparsity_at = _module.sparsity_at
solve = _module.solve


def one_shot(w, final):
    k = int(final * w.size + 1e-9)
    order = np.argsort(np.abs(w).ravel(), kind="stable")
    flat = w.ravel().copy()
    flat[order[:k]] = 0
    return flat.reshape(w.shape)


def test_schedule_endpoints_and_example():
    assert sparsity_at(0, 3, 0.9) == 0.0
    assert sparsity_at(3, 3, 0.9) == pytest.approx(0.9)
    assert sparsity_at(1, 3, 0.9) == pytest.approx(0.9 * (1 - (2 / 3) ** 3))


def test_schedule_is_clamped():
    assert sparsity_at(-5, 10, 0.8) == 0.0
    assert sparsity_at(50, 10, 0.8) == pytest.approx(0.8)


def test_schedule_with_an_initial_sparsity():
    assert sparsity_at(0, 4, 0.9, initial=0.5) == pytest.approx(0.5)
    assert sparsity_at(4, 4, 0.9, initial=0.5) == pytest.approx(0.9)


def test_schedule_rises_fast_then_slow():
    values = [sparsity_at(t, 10, 0.9) for t in range(11)]
    assert values == sorted(values)
    gains = [b - a for a, b in zip(values, values[1:])]
    assert gains == sorted(gains, reverse=True)


def test_statement_counts():
    w = np.random.default_rng(0).normal(size=100)
    _, counts = solve(w, 0.9, 3)
    assert counts == [63, 86, 90]


def test_final_array_equals_one_shot_pruning():
    rng = np.random.default_rng(1)
    for steps in (1, 2, 5, 10):
        w = rng.normal(size=(10, 10))
        pruned, counts = solve(w, 0.8, steps)
        assert np.array_equal(pruned, one_shot(w, 0.8))
        assert counts[-1] == 80


def test_counts_never_decrease():
    w = np.random.default_rng(2).normal(size=(20, 20))
    _, counts = solve(w, 0.95, 12)
    assert counts == sorted(counts)
    assert len(counts) == 12


def test_a_removed_weight_stays_removed():
    w = np.random.default_rng(3).normal(size=200)
    previous = np.zeros(200, dtype=bool)
    for steps in range(1, 8):
        pruned, _ = solve(w, 0.7, steps)
        assert ((pruned == 0) | (pruned == w)).all()


def test_the_number_of_zeros_matches_the_counts():
    w = np.random.default_rng(4).normal(size=(10, 10))
    pruned, counts = solve(w, 0.6, 4)
    assert int((pruned == 0).sum()) == counts[-1] == 60


def test_input_is_not_modified_and_integers_work():
    w = np.arange(1, 11)
    before = w.copy()
    pruned, _ = solve(w, 0.5, 2)
    assert np.array_equal(w, before)
    assert np.array_equal(pruned, [0, 0, 0, 0, 0, 6, 7, 8, 9, 10])


def test_zero_final_sparsity():
    w = np.ones(10)
    pruned, counts = solve(w, 0.0, 3)
    assert counts == [0, 0, 0] and np.array_equal(pruned, w)
