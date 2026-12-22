import math
import time

import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
best_k = _module.best_k
slowdown = _module.slowdown


def test_statement_example():
    assert solve(100, 10) == {"checkpoints": 10, "peak_memory": 20, "recomputed": 90}
    assert best_k(100) == 10


def test_every_layer_a_checkpoint_is_normal_training():
    r = solve(50, 1)
    assert r == {"checkpoints": 50, "peak_memory": 51, "recomputed": 0}
    assert slowdown(50, 1) == 1.0


def test_one_segment():
    assert solve(50, 50) == {"checkpoints": 1, "peak_memory": 51, "recomputed": 49}


def test_rounding_up():
    assert solve(10, 3) == {"checkpoints": 4, "peak_memory": 7, "recomputed": 6}
    assert solve(7, 100) == {"checkpoints": 1, "peak_memory": 8, "recomputed": 6}


def test_best_k_small_cases():
    assert best_k(1) == 1
    assert best_k(2) == 1
    assert best_k(4) == 2
    assert best_k(9) == 3


def test_best_k_against_the_definition():
    for n in range(1, 120):
        peaks = [solve(n, k)["peak_memory"] for k in range(1, n + 1)]
        assert solve(n, best_k(n))["peak_memory"] == min(peaks)
        assert best_k(n) == peaks.index(min(peaks)) + 1


def test_best_k_is_near_the_square_root():
    for n in (100, 400, 10_000, 250_000):
        assert abs(best_k(n) - math.sqrt(n)) <= 2


def test_memory_is_much_smaller_than_storing_everything():
    n = 10_000
    assert solve(n, best_k(n))["peak_memory"] < n / 40


def test_slowdown():
    assert slowdown(100, 10) == pytest.approx((100 + 90 + 200) / 300)
    assert slowdown(100, 100) == pytest.approx((100 + 99 + 200) / 300)
    assert 1.0 <= slowdown(1000, best_k(1000)) < 1.34


def test_slowdown_grows_with_longer_segments():
    values = [slowdown(120, k) for k in (1, 2, 5, 20, 60, 120)]
    assert values == sorted(values)


def test_best_k_for_a_large_chain_is_fast():
    start = time.perf_counter()
    k = best_k(10 ** 6)
    assert time.perf_counter() - start < 5
    assert abs(k - 1000) <= 2
