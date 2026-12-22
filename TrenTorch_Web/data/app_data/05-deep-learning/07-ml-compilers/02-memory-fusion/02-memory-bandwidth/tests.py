import pytest

from _load import load_solution

_module = load_solution(__file__)
level_for = _module.level_for
solve = _module.solve
max_tile = _module.max_tile

LEVELS = [("L1", 32_768, 3e12), ("L2", 1_048_576, 1e12), ("DRAM", 64 * 2 ** 30, 1e11)]


def test_level_for_examples():
    assert level_for(10_000, LEVELS) == "L1"
    assert level_for(500_000, LEVELS) == "L2"
    assert level_for(10 ** 12, LEVELS) == "DRAM"


def test_boundaries_are_inclusive():
    assert level_for(32_768, LEVELS) == "L1"
    assert level_for(32_769, LEVELS) == "L2"
    assert level_for(1_048_576, LEVELS) == "L2"
    assert level_for(0, LEVELS) == "L1"


def test_a_single_level():
    assert level_for(5, [("only", 1, 10.0)]) == "only"


def test_solve_uses_the_chosen_levels_bandwidth():
    assert solve(1e9, 500_000, LEVELS) == pytest.approx(0.001)
    assert solve(1e9, 10_000, LEVELS) == pytest.approx(1e9 / 3e12)
    assert solve(1e9, 10 ** 10, LEVELS) == pytest.approx(0.01)
    assert solve(1e9, 10 ** 15, LEVELS) == pytest.approx(0.01)


def test_zero_bytes():
    assert solve(0, 100, LEVELS) == 0


def test_a_bigger_working_set_is_never_faster():
    times = [solve(1e9, ws, LEVELS) for ws in (1_000, 40_000, 2_000_000, 10 ** 12)]
    assert times == sorted(times)


def test_max_tile_example():
    assert max_tile(32_768, 4) == 52
    assert 3 * 52 * 52 * 4 <= 32_768 < 3 * 53 * 53 * 4


def test_max_tile_is_the_largest_that_fits():
    for cache in (100, 1000, 32_768, 1_048_576, 10 ** 9 + 7):
        for itemsize in (1, 2, 4, 8):
            for arrays in (1, 2, 3):
                t = max_tile(cache, itemsize, arrays)
                assert arrays * t * t * itemsize <= cache
                assert arrays * (t + 1) * (t + 1) * itemsize > cache


def test_nothing_fits():
    assert max_tile(11, 4) == 0
    assert max_tile(12, 4) == 1
    assert max_tile(0, 4) == 0


def test_huge_cache_is_exact():
    assert max_tile(3 * 10 ** 30, 1) == 10 ** 15


def test_default_is_three_arrays():
    assert max_tile(48, 4) == max_tile(48, 4, 3) == 2
    assert max_tile(48, 4, 1) == 3
