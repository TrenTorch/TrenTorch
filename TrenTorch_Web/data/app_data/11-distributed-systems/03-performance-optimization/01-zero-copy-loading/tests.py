import numpy as np

from _load import load_solution

_module = load_solution(__file__)
make_batches = _module.make_batches
is_view_of = _module.is_view_of
bytes_copied_per_epoch = _module.bytes_copied_per_epoch


def test_batch_shapes():
    data = np.arange(12).reshape(6, 2)
    assert [b.shape for b in make_batches(data, 4)] == [(4, 2), (2, 2)]
    assert [b.shape for b in make_batches(data, 2)] == [(2, 2)] * 3
    assert [b.shape for b in make_batches(data, 100)] == [(6, 2)]
    assert [b.shape for b in make_batches(data, 1)] == [(1, 2)] * 6


def test_batches_cover_the_data_in_order():
    data = np.arange(50).reshape(25, 2)
    batches = make_batches(data, 4)
    assert np.array_equal(np.concatenate(batches), data)


def test_batches_are_views():
    data = np.arange(20.0).reshape(10, 2)
    for batch in make_batches(data, 3):
        assert is_view_of(batch, data)
        assert np.shares_memory(batch, data)


def test_writing_to_the_data_shows_in_the_batch():
    data = np.zeros((6, 2))
    batches = make_batches(data, 4)
    data[1, 1] = 99.0
    assert batches[0][1, 1] == 99.0
    batches[1][0, 0] = -5.0
    assert data[4, 0] == -5.0


def test_empty_data_has_no_batches():
    assert make_batches(np.zeros((0, 3)), 4) == []


def test_one_dimensional_data():
    data = np.arange(7)
    batches = make_batches(data, 3)
    assert [list(b) for b in batches] == [[0, 1, 2], [3, 4, 5], [6]]
    assert all(is_view_of(b, data) for b in batches)


def test_is_view_of_tells_copies_from_views():
    data = np.arange(12).reshape(6, 2)
    assert is_view_of(data[1:3], data) is True
    assert is_view_of(data, data) is True
    assert is_view_of(data[[0, 1]], data) is False
    assert is_view_of(data.copy(), data) is False
    assert is_view_of(np.arange(12).reshape(6, 2), data) is False


def test_is_view_of_returns_a_bool():
    data = np.arange(4)
    assert isinstance(is_view_of(data[:2], data), bool)


def test_bytes_copied():
    data = np.zeros((1000, 128), dtype=np.float32)
    assert bytes_copied_per_epoch(data, 32, True) == 0
    assert bytes_copied_per_epoch(data, 32, False) == 1000 * 128 * 4
    assert bytes_copied_per_epoch(np.zeros(10, dtype=np.int64), 5, False) == 80


def test_a_big_array_is_not_copied():
    data = np.zeros((200_000, 16), dtype=np.float32)
    batches = make_batches(data, 256)
    assert len(batches) == 782
    assert all(is_view_of(b, data) for b in batches[:5] + batches[-5:])
