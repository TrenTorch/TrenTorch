import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
prune_nm = _module.prune_nm
is_nm_sparse = _module.is_nm_sparse


def brute(w, n, m):
    out = np.zeros_like(w)
    flat_in, flat_out = w.reshape(-1, m), out.reshape(-1, m)
    for g in range(len(flat_in)):
        ranked = sorted(range(m), key=lambda i: (-abs(flat_in[g, i]), i))[:n]
        for i in ranked:
            flat_out[g, i] = flat_in[g, i]
    return out


def test_example():
    w = np.array([[0.1, -0.9, 0.4, 0.2, 5.0, 1.0, -1.0, 0.0]])
    assert np.array_equal(prune_nm(w, 2, 4), [[0.0, -0.9, 0.4, 0.0, 5.0, 1.0, 0.0, 0.0]])


def test_ties_keep_the_lower_index():
    w = np.array([2.0, -2.0, 2.0, 1.0])
    assert np.array_equal(prune_nm(w, 2, 4), [2.0, -2.0, 0.0, 0.0])
    assert np.array_equal(prune_nm(w, 1, 4), [2.0, 0.0, 0.0, 0.0])


def test_n_equals_m_changes_nothing():
    w = np.random.default_rng(0).normal(size=(3, 8))
    assert np.array_equal(prune_nm(w, 4, 4), w)


def test_the_result_has_the_pattern():
    rng = np.random.default_rng(1)
    for n, m in [(2, 4), (1, 2), (4, 8), (1, 4)]:
        w = rng.normal(size=(5, 4 * m))
        out = prune_nm(w, n, m)
        assert is_nm_sparse(out, n, m)
        assert ((out.reshape(-1, m) != 0).sum(axis=1) == n).all()


def test_kept_values_are_unchanged_and_are_the_largest():
    rng = np.random.default_rng(2)
    w = rng.normal(size=(4, 16))
    out = prune_nm(w, 2, 4)
    kept = out != 0
    assert np.array_equal(out[kept], w[kept])
    for g_in, g_out in zip(w.reshape(-1, 4), out.reshape(-1, 4)):
        smallest_kept = np.abs(g_out[g_out != 0]).min()
        dropped = np.abs(g_in[g_out == 0])
        assert (dropped <= smallest_kept).all()


def test_against_brute_force():
    rng = np.random.default_rng(3)
    for _ in range(100):
        m = int(rng.choice([2, 4, 8]))
        n = int(rng.integers(1, m + 1))
        w = rng.integers(-3, 4, size=(int(rng.integers(1, 4)), m * int(rng.integers(1, 4)))).astype(float)
        assert np.array_equal(prune_nm(w, n, m), brute(w, n, m))


def test_shape_dtype_and_input_are_kept():
    w = np.arange(24, dtype=np.float32).reshape(2, 3, 4) - 12
    before = w.copy()
    out = prune_nm(w, 2, 4)
    assert out.shape == w.shape and out.dtype == w.dtype
    assert np.array_equal(w, before)


def test_zeros_already_in_the_input():
    w = np.array([0.0, 0.0, 3.0, 0.0])
    assert np.array_equal(prune_nm(w, 2, 4), w)


def test_is_nm_sparse():
    assert is_nm_sparse(np.array([1.0, 0.0, 0.0, 2.0]), 2, 4) is True
    assert is_nm_sparse(np.array([1.0, 1.0, 1.0, 0.0]), 2, 4) is False
    assert is_nm_sparse(np.array([[1.0, 0.0, 0.0, 0.0], [1.0, 2.0, 3.0, 0.0]]), 2, 4) is False
    assert is_nm_sparse(np.zeros((2, 8)), 1, 4) is True


def test_bad_shape():
    with pytest.raises(ValueError):
        prune_nm(np.zeros((2, 6)), 2, 4)
    with pytest.raises(ValueError):
        is_nm_sparse(np.zeros(6), 2, 4)


def test_a_large_array():
    w = np.random.default_rng(4).normal(size=(1000, 1000))
    assert is_nm_sparse(prune_nm(w, 2, 4), 2, 4)
