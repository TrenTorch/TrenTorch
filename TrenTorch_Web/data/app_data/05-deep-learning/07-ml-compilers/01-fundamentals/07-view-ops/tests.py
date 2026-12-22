import itertools
import random

import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
contiguous_strides = _module.contiguous_strides
solve = _module.solve
transpose = _module.transpose
slice_axis = _module.slice_axis


def read(buffer, view):
    """Read a whole view into a NumPy array, using solve for every element."""
    shape, strides, offset = view
    out = np.empty(shape, dtype=buffer.dtype)
    for index in itertools.product(*(range(n) for n in shape)):
        out[index] = buffer[solve(shape, strides, offset, index)]
    return out


def test_contiguous_strides():
    assert contiguous_strides((2, 3, 4)) == (12, 4, 1)
    assert contiguous_strides((5,)) == (1,)
    assert contiguous_strides((1, 7)) == (7, 1)
    assert contiguous_strides((4, 1, 3)) == (3, 3, 1)


def test_contiguous_strides_match_numpy():
    rng = random.Random(1)
    for _ in range(50):
        shape = tuple(rng.randint(1, 6) for _ in range(rng.randint(1, 4)))
        expected = tuple(s // 8 for s in np.zeros(shape).strides)
        assert contiguous_strides(shape) == expected


def test_solve_basic():
    assert solve((2, 3, 4), (12, 4, 1), 0, (1, 2, 3)) == 23
    assert solve((2, 3, 4), (12, 4, 1), 0, (0, 0, 0)) == 0
    assert solve((2, 3), (3, 1), 10, (1, 1)) == 14


def test_solve_rejects_out_of_range_indices():
    with pytest.raises(IndexError):
        solve((2, 3), (3, 1), 0, (2, 0))
    with pytest.raises(IndexError):
        solve((2, 3), (3, 1), 0, (0, 3))
    with pytest.raises(IndexError):
        solve((2, 3), (3, 1), 0, (-1, 0))


def test_transpose_example():
    assert transpose((2, 3), (3, 1), 0, (1, 0)) == ((3, 2), (1, 3), 0)


def test_transpose_keeps_the_offset_and_returns_tuples():
    shape, strides, offset = transpose((2, 3, 4), (12, 4, 1), 5, (2, 0, 1))
    assert (shape, strides, offset) == ((4, 2, 3), (1, 12, 4), 5)


def test_transpose_reads_like_numpy():
    base = np.arange(24)
    for perm in itertools.permutations(range(3)):
        view = transpose((2, 3, 4), contiguous_strides((2, 3, 4)), 0, perm)
        assert np.array_equal(read(base, view), base.reshape(2, 3, 4).transpose(perm))


def test_slice_example():
    assert slice_axis((6,), (1,), 0, 0, 1, 6, 2) == ((3,), (2,), 1)


def test_slice_lengths_round_up():
    assert slice_axis((10,), (1,), 0, 0, 0, 10, 3)[0] == (4,)
    assert slice_axis((10,), (1,), 0, 0, 2, 9, 7)[0] == (1,)
    assert slice_axis((10,), (1,), 0, 0, 4, 4, 1)[0] == (0,)


def test_slice_reads_like_numpy():
    base = np.arange(60)
    full = base.reshape(3, 4, 5)
    strides = contiguous_strides((3, 4, 5))
    rng = random.Random(2)
    for _ in range(100):
        axis = rng.randrange(3)
        n = full.shape[axis]
        start = rng.randint(0, n)
        stop = rng.randint(start, n)
        step = rng.randint(1, 3)
        view = slice_axis((3, 4, 5), strides, 0, axis, start, stop, step)
        index = [slice(None)] * 3
        index[axis] = slice(start, stop, step)
        assert np.array_equal(read(base, view), full[tuple(index)])


def test_slice_then_transpose_then_slice():
    base = np.arange(120)
    full = base.reshape(4, 5, 6)
    view = (full.shape, contiguous_strides(full.shape), 0)
    view = slice_axis(*view, 0, 1, 4, 2)
    view = transpose(*view, (2, 0, 1))
    view = slice_axis(*view, 2, 1, 5, 2)
    expected = full[1:4:2].transpose(2, 0, 1)[:, :, 1:5:2]
    assert np.array_equal(read(base, view), expected)


def test_slice_does_not_change_other_axes():
    shape, strides, offset = slice_axis((4, 5), (5, 1), 0, 1, 1, 4, 1)
    assert shape == (4, 3) and strides == (5, 1) and offset == 1
