import math

import pytest

from _load import load_solution

_module = load_solution(__file__)
ring_time = _module.ring_time
tree_time = _module.tree_time
solve = _module.solve

BW, LAT = 10e9, 5e-6


def test_statement_examples():
    assert solve(8, 1_000, BW, LAT) == "tree"
    assert solve(8, 1_000_000_000, BW, LAT) == "ring"
    assert ring_time(2, 1e9, BW, 0.0) == pytest.approx(0.1)


def test_one_worker_costs_nothing():
    assert ring_time(1, 1e9, BW, LAT) == 0
    assert tree_time(1, 1e9, BW, LAT) == 0
    assert solve(1, 1e9, BW, LAT) == "ring"


def test_ring_formula():
    assert ring_time(4, 4e9, BW, 1e-5) == pytest.approx(6 * (1e-5 + 1e9 / BW))
    assert ring_time(8, 0, BW, LAT) == pytest.approx(14 * LAT)


def test_tree_formula():
    assert tree_time(8, 1e9, BW, 1e-5) == pytest.approx(6 * (1e-5 + 1e9 / BW))
    assert tree_time(5, 1e9, BW, 0.0) == pytest.approx(6 * 1e9 / BW)
    assert tree_time(2, 0, BW, LAT) == pytest.approx(2 * LAT)


def test_the_tree_depth_is_exact_for_powers_of_two():
    for k in range(1, 12):
        n = 2 ** k
        assert tree_time(n, 0, BW, 1.0) == 2 * k
        assert tree_time(n + 1, 0, BW, 1.0) == 2 * (k + 1)


def test_the_tree_depth_matches_ceil_log2():
    for n in range(2, 600):
        assert tree_time(n, 0, BW, 1.0) == 2 * math.ceil(math.log2(n)) or n in (2 ** k for k in range(12))


def test_two_workers_always_prefer_the_ring():
    for size in (0, 1e3, 1e9):
        assert solve(2, size, BW, LAT) == "ring"


def test_large_messages_prefer_the_ring_small_prefer_the_tree():
    assert solve(64, 100, BW, LAT) == "tree"
    assert solve(64, 1e9, BW, LAT) == "ring"


def test_the_choice_flips_once_as_the_message_grows():
    sizes = [10 ** k for k in range(0, 11)]
    choices = [solve(32, s, BW, LAT) for s in sizes]
    assert choices[0] == "tree" and choices[-1] == "ring"
    flips = sum(1 for a, b in zip(choices, choices[1:]) if a != b)
    assert flips == 1


def test_solve_picks_the_smaller_time():
    for n in (3, 8, 100, 1000):
        for size in (1e2, 1e5, 1e7, 1e9):
            r, t = ring_time(n, size, BW, LAT), tree_time(n, size, BW, LAT)
            assert solve(n, size, BW, LAT) == ("ring" if r <= t else "tree")


def test_a_tie_goes_to_the_ring():
    assert solve(2, 0.0, BW, 0.0) == "ring"
    assert solve(3, 0.0, BW, 0.0) == "ring"


def test_more_bandwidth_makes_both_faster():
    assert ring_time(8, 1e9, 2 * BW, LAT) < ring_time(8, 1e9, BW, LAT)
    assert tree_time(8, 1e9, 2 * BW, LAT) < tree_time(8, 1e9, BW, LAT)
