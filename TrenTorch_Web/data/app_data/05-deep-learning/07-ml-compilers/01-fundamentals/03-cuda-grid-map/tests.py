import itertools
import math
import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
thread_index = _module.thread_index
in_bounds = _module.in_bounds


def test_statement_example():
    assert solve((100, 50), (32, 8)) == {"grid": (4, 7), "threads": 7168, "idle": 2168}


def test_exact_multiple_has_no_idle_threads():
    assert solve((64, 64), (32, 8)) == {"grid": (2, 8), "threads": 4096, "idle": 0}


def test_one_axis():
    assert solve((1000,), (256,)) == {"grid": (4,), "threads": 1024, "idle": 24}
    assert solve((1,), (256,)) == {"grid": (1,), "threads": 256, "idle": 255}


def test_three_axes():
    result = solve((10, 10, 10), (4, 4, 4))
    assert result["grid"] == (3, 3, 3)
    assert result["threads"] == 12 ** 3
    assert result["idle"] == 12 ** 3 - 1000


def test_grid_is_a_tuple_of_ints():
    grid = solve((100, 50), (32, 8))["grid"]
    assert isinstance(grid, tuple)
    assert all(isinstance(g, int) for g in grid)


def test_no_float_rounding_for_large_sizes():
    big = 10 ** 17 + 1
    assert solve((big,), (1,))["grid"] == (big,)
    assert solve((big,), (10,))["grid"] == ((big + 9) // 10,)


def test_thread_index():
    assert thread_index((2, 1), (5, 3), (32, 8)) == (69, 11)
    assert thread_index((0,), (0,), (128,)) == (0,)
    assert thread_index((3, 0, 2), (1, 2, 3), (4, 4, 4)) == (13, 2, 11)


def test_in_bounds():
    assert in_bounds((99, 49), (100, 50)) is True
    assert in_bounds((0, 0), (100, 50)) is True
    assert in_bounds((100, 0), (100, 50)) is False
    assert in_bounds((0, 50), (100, 50)) is False
    assert in_bounds((-1, 0), (100, 50)) is False


def test_every_element_is_covered_exactly_once():
    shape, block = (7, 5), (3, 2)
    result = solve(shape, block)
    covered = []
    for bidx in itertools.product(*(range(g) for g in result["grid"])):
        for tidx in itertools.product(*(range(b) for b in block)):
            idx = thread_index(bidx, tidx, block)
            if in_bounds(idx, shape):
                covered.append(idx)
    assert sorted(covered) == sorted(itertools.product(range(7), range(5)))


def test_random_launches_against_ceil():
    rng = random.Random(5)
    for _ in range(300):
        axes = rng.randint(1, 3)
        shape = tuple(rng.randint(1, 500) for _ in range(axes))
        block = tuple(rng.choice([1, 2, 4, 8, 16, 32]) for _ in range(axes))
        r = solve(shape, block)
        assert r["grid"] == tuple(math.ceil(n / b) for n, b in zip(shape, block))
        assert r["threads"] == math.prod(g * b for g, b in zip(r["grid"], block))
        assert r["idle"] == r["threads"] - math.prod(shape)
        assert r["idle"] >= 0
