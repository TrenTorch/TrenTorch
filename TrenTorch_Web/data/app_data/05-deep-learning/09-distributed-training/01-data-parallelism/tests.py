import pytest

from _load import load_solution

_module = load_solution(__file__)
shard_indices = _module.shard_indices
solve = _module.solve


def test_statement_examples():
    assert shard_indices(10, 4, 0) == [0, 4, 8]
    assert shard_indices(10, 4, 2) == [2, 6, 0]
    assert solve(10, 4, drop_last=True) == [[0, 4], [1, 5], [2, 6], [3, 7]]


def test_all_shards_for_ten_items_on_four_ranks():
    assert solve(10, 4) == [[0, 4, 8], [1, 5, 9], [2, 6, 0], [3, 7, 1]]


def test_even_split_needs_no_padding():
    assert solve(8, 4) == [[0, 4], [1, 5], [2, 6], [3, 7]]
    assert solve(8, 4) == solve(8, 4, drop_last=True)


def test_fewer_items_than_ranks_repeats_the_dataset():
    assert solve(2, 5) == [[0], [1], [0], [1], [0]]
    assert solve(3, 8)[7] == [1]


def test_drop_last_can_leave_nothing():
    assert solve(3, 5, drop_last=True) == [[], [], [], [], []]


def test_empty_dataset():
    assert solve(0, 3) == [[], [], []]
    assert solve(0, 3, drop_last=True) == [[], [], []]


def test_single_rank_sees_everything():
    assert shard_indices(5, 1, 0) == [0, 1, 2, 3, 4]


def test_every_rank_gets_the_same_number_of_items():
    for n in range(0, 40):
        for w in (1, 2, 3, 4, 7, 8):
            for drop in (False, True):
                sizes = {len(s) for s in solve(n, w, drop)}
                assert len(sizes) == 1


def test_every_item_is_used_when_padding():
    for n in range(1, 40):
        for w in (2, 3, 5, 8):
            used = {i for shard in solve(n, w) for i in shard}
            assert used == set(range(n))


def test_no_duplicates_without_padding_or_when_dropping():
    for n in range(1, 40):
        for w in (2, 3, 5):
            flat = [i for shard in solve(n, w, drop_last=True) for i in shard]
            assert len(flat) == len(set(flat))


def test_padding_adds_less_than_one_item_per_rank():
    for n in range(1, 60):
        for w in (2, 4, 7):
            total = sum(len(s) for s in solve(n, w))
            assert 0 <= total - n < w


def test_bad_rank():
    with pytest.raises(ValueError):
        shard_indices(10, 4, 4)
    with pytest.raises(ValueError):
        shard_indices(10, 4, -1)


def test_a_large_dataset():
    shards = solve(1_000_003, 64)
    assert all(len(s) == 15626 for s in shards)
