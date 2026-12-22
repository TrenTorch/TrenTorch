import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
simd_sum = _module.simd_sum
iterations = _module.iterations
speedup = _module.speedup
padding_waste = _module.padding_waste


def test_statement_examples():
    assert simd_sum([1, 2, 3, 4, 5], 4) == 15
    assert iterations(5, 4) == 2
    assert speedup(5, 4) == 2.5
    assert padding_waste(5, 4) == 0.375


def test_iterations():
    assert iterations(0, 8) == 0
    assert iterations(1, 8) == 1
    assert iterations(8, 8) == 1
    assert iterations(9, 8) == 2
    assert iterations(1000, 8) == 125
    assert iterations(7, 1) == 7


def test_exact_multiple_has_the_full_speedup_and_no_waste():
    assert speedup(64, 8) == 8.0
    assert padding_waste(64, 8) == 0.0


def test_a_tiny_input_gets_no_speedup():
    assert speedup(1, 8) == 1.0
    assert padding_waste(1, 8) == 0.875


def test_zero_elements():
    assert speedup(0, 8) == 1.0
    assert padding_waste(0, 8) == 0.0
    assert simd_sum([], 8) == 0
    assert iterations(0, 3) == 0


def test_one_lane_is_the_scalar_loop():
    assert speedup(10, 1) == 1.0
    assert padding_waste(10, 1) == 0.0
    assert simd_sum([3, 4, 5], 1) == 12


def test_the_speedup_never_exceeds_the_lane_count():
    for n in range(1, 200):
        for lanes in (1, 2, 4, 8, 16):
            assert 1.0 <= speedup(n, lanes) <= lanes


def test_speedup_approaches_the_lane_count_for_long_arrays():
    assert speedup(10 ** 6 + 1, 8) > 7.99


def test_simd_sum_matches_the_plain_sum():
    rng = random.Random(1)
    for _ in range(300):
        values = [rng.randint(-1000, 1000) for _ in range(rng.randint(0, 60))]
        for lanes in (1, 2, 3, 4, 8, 16, 100):
            assert simd_sum(values, lanes) == sum(values)


def test_the_input_is_not_changed():
    values = [1, 2, 3]
    simd_sum(values, 4)
    assert values == [1, 2, 3]


def test_waste_matches_the_padded_lanes():
    for n in range(1, 50):
        for lanes in (2, 4, 8):
            slots = iterations(n, lanes) * lanes
            assert padding_waste(n, lanes) == pytest.approx((slots - n) / slots)
            assert 0 <= padding_waste(n, lanes) < 1
