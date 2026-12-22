import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
column_parallel = _module.column_parallel
row_parallel = _module.row_parallel
comm_bytes = _module.comm_bytes


def data(seed, batch=3, d_in=7, d_out=5):
    r = np.random.default_rng(seed)
    return r.normal(size=(batch, d_in)), r.normal(size=(d_in, d_out))


def test_statement_example():
    x = np.ones((2, 4))
    W = np.arange(12.0).reshape(4, 3)
    assert np.allclose(column_parallel(x, W, 3), x @ W)
    assert np.allclose(row_parallel(x, W, 2), x @ W)
    assert comm_bytes("row", 8, 1024, 4, 2) == 24576.0


def test_column_parallel_matches_the_full_product():
    for parts in (1, 2, 3, 5):
        x, W = data(parts)
        assert np.allclose(column_parallel(x, W, parts), x @ W)


def test_row_parallel_matches_the_full_product():
    for parts in (1, 2, 3, 7):
        x, W = data(10 + parts)
        assert np.allclose(row_parallel(x, W, parts), x @ W)


def test_uneven_splits():
    x, W = data(0, d_in=10, d_out=11)
    assert np.allclose(column_parallel(x, W, 4), x @ W)
    assert np.allclose(row_parallel(x, W, 4), x @ W)


def test_one_part_per_dimension():
    x, W = data(1, d_in=4, d_out=3)
    assert np.allclose(column_parallel(x, W, 3), x @ W)
    assert np.allclose(row_parallel(x, W, 4), x @ W)


def test_too_many_parts():
    x, W = data(2, d_in=4, d_out=3)
    with pytest.raises(ValueError):
        column_parallel(x, W, 4)
    with pytest.raises(ValueError):
        row_parallel(x, W, 5)


def test_shapes_and_inputs():
    x, W = data(3)
    x0, W0 = x.copy(), W.copy()
    out = column_parallel(x, W, 2)
    assert out.shape == (3, 5)
    assert row_parallel(x, W, 2).shape == (3, 5)
    assert np.array_equal(x, x0) and np.array_equal(W, W0)


def test_a_column_slice_needs_the_whole_input_but_only_part_of_the_weights():
    x, W = data(4)
    left = x @ np.array_split(W, 2, axis=1)[0]
    assert np.allclose(column_parallel(x, W, 2)[:, : left.shape[1]], left)


def test_comm_bytes():
    assert comm_bytes("column", 8, 1024, 4, 2) == 12288.0
    assert comm_bytes("row", 8, 1024, 4, 2) == 24576.0
    assert comm_bytes("row", 1, 10, 1, 4) == 0.0
    assert comm_bytes("column", 1, 10, 2, 4) == 20.0


def test_row_costs_twice_column():
    for parts in (2, 3, 8):
        assert comm_bytes("row", 4, 100, parts, 4) == pytest.approx(2 * comm_bytes("column", 4, 100, parts, 4))


def test_unknown_kind():
    with pytest.raises(ValueError):
        comm_bytes("diagonal", 1, 1, 2, 4)
