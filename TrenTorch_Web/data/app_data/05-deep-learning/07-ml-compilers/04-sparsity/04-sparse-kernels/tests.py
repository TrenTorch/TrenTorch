import time

import numpy as np

from _load import load_solution

_module = load_solution(__file__)
to_csr = _module.to_csr
to_dense = _module.to_dense
spmv = _module.spmv
nnz = _module.nnz


def random_sparse(rng, rows, cols, density):
    m = rng.integers(1, 9, size=(rows, cols)) * (rng.random((rows, cols)) < density)
    return m


def test_statement_example():
    dense = np.array([[5, 0, 0], [0, 0, 0], [1, 0, 2]])
    assert to_csr(dense) == ([5, 1, 2], [0, 0, 2], [0, 1, 1, 3])
    assert list(spmv(to_csr(dense), np.array([1, 2, 3]))) == [5, 0, 7]


def test_all_zero_and_full_matrices():
    assert to_csr(np.zeros((2, 3))) == ([], [], [0, 0, 0])
    full = np.arange(1, 7).reshape(2, 3)
    assert to_csr(full) == ([1, 2, 3, 4, 5, 6], [0, 1, 2, 0, 1, 2], [0, 3, 6])


def test_returns_python_lists():
    data, indices, indptr = to_csr(np.array([[1.5, 0.0], [0.0, 2.5]]))
    assert isinstance(data, list) and isinstance(indices, list) and isinstance(indptr, list)
    assert data == [1.5, 2.5]


def test_indptr_has_rows_plus_one_entries_and_is_non_decreasing():
    rng = np.random.default_rng(0)
    for _ in range(30):
        m = random_sparse(rng, int(rng.integers(1, 12)), int(rng.integers(1, 12)), 0.3)
        data, indices, indptr = to_csr(m)
        assert len(indptr) == m.shape[0] + 1 and indptr[0] == 0 and indptr[-1] == len(data)
        assert all(a <= b for a, b in zip(indptr, indptr[1:]))
        assert len(data) == len(indices) == int((m != 0).sum())


def test_columns_are_in_order_inside_a_row():
    m = np.array([[0, 3, 0, 4, 5]])
    _, indices, _ = to_csr(m)
    assert indices == [1, 3, 4]


def test_roundtrip():
    rng = np.random.default_rng(1)
    for _ in range(50):
        m = random_sparse(rng, int(rng.integers(1, 15)), int(rng.integers(1, 15)), 0.25)
        assert np.array_equal(to_dense(to_csr(m), m.shape[1]), m)


def test_spmv_against_numpy():
    rng = np.random.default_rng(2)
    for _ in range(50):
        rows, cols = int(rng.integers(1, 20)), int(rng.integers(1, 20))
        m = random_sparse(rng, rows, cols, 0.3).astype(float)
        x = rng.normal(size=cols)
        assert np.allclose(spmv(to_csr(m), x), m @ x)


def test_nnz():
    assert nnz(to_csr(np.array([[1, 0], [0, 2]]))) == 2
    assert nnz(to_csr(np.zeros((3, 3)))) == 0


def test_empty_rows_give_zero():
    m = np.array([[0, 0], [1, 1], [0, 0]])
    assert list(spmv(to_csr(m), np.array([3, 4]))) == [0, 7, 0]


def test_spmv_only_visits_the_stored_values():
    class CountingVector:
        dtype = np.dtype(float)

        def __init__(self, values):
            self.values = values
            self.reads = 0

        def __getitem__(self, i):
            self.reads += 1
            return self.values[i]

    m = np.zeros((50, 50))
    m[3, 4] = 2.0
    m[40, 7] = 3.0
    x = CountingVector(np.arange(50.0))
    out = spmv(to_csr(m), x)
    assert x.reads == 2
    assert out[3] == 8.0 and out[40] == 21.0


def test_a_large_very_sparse_matrix_is_fast():
    rng = np.random.default_rng(3)
    m = random_sparse(rng, 2000, 2000, 0.001).astype(float)
    csr = to_csr(m)
    x = rng.normal(size=2000)
    start = time.perf_counter()
    result = spmv(csr, x)
    assert time.perf_counter() - start < 2
    assert np.allclose(result, m @ x)
