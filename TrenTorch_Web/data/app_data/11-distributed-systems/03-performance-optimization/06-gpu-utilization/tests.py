import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
busy_time = _module.busy_time
solve = _module.solve


def test_statement_examples():
    kernels = [(0, 4), (2, 6), (8, 9)]
    assert busy_time(kernels, 0, 10) == pytest.approx(7)
    assert solve(kernels, 0, 10) == pytest.approx(0.7)
    assert busy_time(kernels, 5, 10) == pytest.approx(2)
    assert solve(kernels, 5, 10) == pytest.approx(0.4)


def test_no_kernels():
    assert busy_time([], 0, 10) == 0
    assert solve([], 0, 10) == 0


def test_a_kernel_covering_the_window():
    assert solve([(-5, 50)], 0, 10) == pytest.approx(1.0)


def test_touching_and_nested_kernels():
    assert busy_time([(0, 2), (2, 5)], 0, 10) == pytest.approx(5)
    assert busy_time([(0, 10), (2, 3), (4, 5)], 0, 10) == pytest.approx(10)
    assert busy_time([(1, 2), (1, 2), (1, 2)], 0, 10) == pytest.approx(1)


def test_kernels_outside_the_window_do_not_count():
    assert busy_time([(0, 1), (20, 30)], 5, 10) == 0
    assert busy_time([(0, 5)], 5, 10) == 0
    assert busy_time([(10, 12)], 5, 10) == 0


def test_partly_outside_the_window_is_clipped():
    assert busy_time([(-3, 2), (8, 15)], 0, 10) == pytest.approx(4)


def test_order_does_not_matter():
    kernels = [(8, 9), (0, 4), (2, 6)]
    assert busy_time(kernels, 0, 10) == pytest.approx(7)


def test_float_times():
    assert busy_time([(0.25, 0.75), (0.5, 1.25)], 0.0, 2.0) == pytest.approx(1.0)


def test_the_input_is_not_modified():
    kernels = [(5, 6), (0, 3)]
    busy_time(kernels, 0, 10)
    assert kernels == [(5, 6), (0, 3)]


def test_against_a_grid_of_time_units():
    rng = random.Random(8)
    for _ in range(300):
        kernels = []
        for _ in range(rng.randint(0, 12)):
            a = rng.randint(-5, 25)
            kernels.append((a, a + rng.randint(1, 8)))
        ws = rng.randint(0, 8)
        we = ws + rng.randint(1, 15)
        busy = sum(1 for t in range(ws, we) if any(s <= t < e for s, e in kernels))
        assert busy_time(kernels, ws, we) == pytest.approx(busy)
        assert solve(kernels, ws, we) == pytest.approx(busy / (we - ws))


def test_many_kernels():
    kernels = [(i * 0.5, i * 0.5 + 1.0) for i in range(100000)]
    assert busy_time(kernels, 0, 50000.5) == pytest.approx(50000.5)
    assert solve([(i * 2.0, i * 2.0 + 1.0) for i in range(100000)], 0, 200000.0) == pytest.approx(0.5)
