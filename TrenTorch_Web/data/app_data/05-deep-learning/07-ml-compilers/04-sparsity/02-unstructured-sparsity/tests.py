import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
sparsity = _module.sparsity
magnitude_mask = _module.magnitude_mask
solve = _module.solve


def test_sparsity():
    assert sparsity(np.array([0.0, 1.0, 0.0, 2.0])) == 0.5
    assert sparsity(np.ones((3, 3))) == 0.0
    assert sparsity(np.zeros(7)) == 1.0
    assert sparsity(np.array([[0, 1], [0, 0]])) == 0.75


def test_statement_example():
    w = np.array([[0.5, -0.1, 2.0], [0.05, -3.0, 0.2]])
    assert np.array_equal(solve(w, 0.5), [[0.5, 0.0, 2.0], [0.0, -3.0, 0.0]])
    assert list(magnitude_mask(w, 0.5).ravel()) == [True, False, True, False, True, False]


def test_edges():
    w = np.arange(1.0, 11.0)
    assert np.array_equal(solve(w, 0.0), w)
    assert np.array_equal(solve(w, 1.0), np.zeros(10))
    assert magnitude_mask(w, 0.0).all()
    assert not magnitude_mask(w, 1.0).any()


def test_the_exact_number_removed():
    w = np.random.default_rng(0).normal(size=(10, 10))
    for target in (0.1, 0.3, 0.7, 0.9, 0.99):
        mask = magnitude_mask(w, target)
        assert (~mask).sum() == int(round(target * 100))
        assert sparsity(solve(w, target)) == pytest.approx(target)


def test_float_rounding_does_not_remove_one_too_few():
    w = np.arange(1.0, 11.0)
    assert (~magnitude_mask(w, 0.7)).sum() == 7
    assert (~magnitude_mask(w, 0.3)).sum() == 3


def test_the_smallest_magnitudes_go_first():
    w = np.array([5.0, -1.0, 3.0, -2.0, 4.0])
    assert np.array_equal(solve(w, 0.4), [5.0, 0.0, 3.0, 0.0, 4.0])


def test_ties_remove_the_lower_flat_index_first():
    w = np.array([2.0, -2.0, 2.0, -2.0])
    assert list(magnitude_mask(w, 0.25)) == [False, True, True, True]
    assert list(magnitude_mask(w, 0.5)) == [False, False, True, True]


def test_the_threshold_separates_kept_from_removed():
    w = np.random.default_rng(1).normal(size=(30, 30))
    mask = magnitude_mask(w, 0.6)
    assert np.abs(w[~mask]).max() <= np.abs(w[mask]).min()


def test_shapes_and_inputs():
    w = np.random.default_rng(2).normal(size=(2, 3, 4))
    before = w.copy()
    out = solve(w, 0.5)
    assert out.shape == w.shape and magnitude_mask(w, 0.5).shape == w.shape
    assert np.array_equal(w, before)


def test_existing_zeros_are_removed_first():
    w = np.array([0.0, 5.0, 0.0, 1.0])
    assert np.array_equal(solve(w, 0.5), [0.0, 5.0, 0.0, 1.0])
    assert np.array_equal(solve(w, 0.75), [0.0, 5.0, 0.0, 0.0])


def test_a_large_array():
    w = np.random.default_rng(3).normal(size=(1000, 1000))
    assert sparsity(solve(w, 0.9)) == pytest.approx(0.9)
