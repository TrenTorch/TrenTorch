import numpy as np

from _load import load_solution

_module = load_solution(__file__)
shard_ranges = _module.shard_ranges
shard = _module.shard
solve = _module.solve


def test_statement_example():
    assert shard_ranges(10, 4) == [(0, 3), (3, 6), (6, 8), (8, 10)]
    shards = shard(np.arange(10), 4)
    assert [list(s) for s in shards] == [[0, 1, 2], [3, 4, 5], [6, 7], [8, 9]]
    assert [list(s) for s in solve(shards, 3)] == [[0, 1, 2, 3], [4, 5, 6], [7, 8, 9]]


def test_even_split():
    assert shard_ranges(8, 4) == [(0, 2), (2, 4), (4, 6), (6, 8)]


def test_more_workers_than_items():
    assert shard_ranges(2, 4) == [(0, 1), (1, 2), (2, 2), (2, 2)]
    assert [len(s) for s in shard(np.arange(2), 4)] == [1, 1, 0, 0]


def test_empty_tensor():
    assert shard_ranges(0, 3) == [(0, 0), (0, 0), (0, 0)]
    assert [len(s) for s in shard(np.array([]), 3)] == [0, 0, 0]


def test_one_worker():
    assert shard_ranges(7, 1) == [(0, 7)]


def test_ranges_are_contiguous_and_balanced():
    for n in range(0, 60):
        for world in (1, 2, 3, 5, 8, 13):
            ranges = shard_ranges(n, world)
            assert len(ranges) == world
            assert ranges[0][0] == 0 and ranges[-1][1] == n
            assert all(b[0] == a[1] for a, b in zip(ranges, ranges[1:]))
            sizes = [b - a for a, b in ranges]
            assert max(sizes) - min(sizes) <= 1
            assert sizes == sorted(sizes, reverse=True)


def test_shard_then_concatenate_is_the_identity():
    flat = np.random.default_rng(0).normal(size=101)
    for world in (1, 2, 7, 16):
        assert np.array_equal(np.concatenate(shard(flat, world)), flat)


def test_reshard_round_trips():
    flat = np.random.default_rng(1).normal(size=97)
    for old in (1, 3, 8):
        for new in (1, 2, 5, 16, 200):
            out = solve(shard(flat, old), new)
            assert len(out) == new
            assert np.array_equal(np.concatenate(out), flat)
            assert [len(s) for s in out] == [b - a for a, b in shard_ranges(97, new)]


def test_resharding_to_the_same_size_keeps_the_shards():
    flat = np.arange(20)
    same = solve(shard(flat, 6), 6)
    for a, b in zip(same, shard(flat, 6)):
        assert np.array_equal(a, b)


def test_shards_are_independent_copies():
    flat = np.arange(6)
    shards = shard(flat, 2)
    shards[0][0] = 99
    assert flat[0] == 0


def test_inputs_are_not_modified():
    shards = shard(np.arange(10), 3)
    before = [s.copy() for s in shards]
    solve(shards, 4)
    for a, b in zip(shards, before):
        assert np.array_equal(a, b)


def test_uneven_old_shards_with_empty_ones():
    shards = [np.array([1, 2]), np.array([], dtype=int), np.array([3])]
    assert [list(s) for s in solve(shards, 2)] == [[1, 2], [3]]
