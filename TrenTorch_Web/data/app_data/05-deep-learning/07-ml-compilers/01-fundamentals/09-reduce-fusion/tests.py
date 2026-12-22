import math
import random

from _load import load_solution

_module = load_solution(__file__)
stage_sizes = _module.stage_sizes
solve = _module.solve
launches = _module.launches


def test_stage_sizes_example():
    assert stage_sizes(1000, 10) == [1000, 100, 10, 1]
    assert launches(1000, 10) == 3


def test_stage_sizes_round_up():
    assert stage_sizes(5, 2) == [5, 3, 2, 1]
    assert stage_sizes(10, 3) == [10, 4, 2, 1]
    assert stage_sizes(7, 100) == [7, 1]


def test_one_value_needs_no_launch():
    assert stage_sizes(1, 4) == [1]
    assert launches(1, 4) == 0


def test_launches_equal_ceil_of_log():
    for block in (2, 3, 10, 32, 1024):
        for n in (2, 3, block, block + 1, block * block, block * block + 1, 100000):
            expected = 0
            size = n
            while size > 1:
                size = -(-size // block)
                expected += 1
            assert launches(n, block) == expected
            assert launches(n, block) == len(stage_sizes(n, block)) - 1


def test_large_input_is_few_launches():
    assert launches(10 ** 6, 1024) == 2
    assert launches(10 ** 6, 2) == 20


def test_solve_example():
    assert solve([1, 2, 3, 4, 5], 2) == 15


def test_solve_edge_cases():
    assert solve([], 4) == 0
    assert solve([7], 4) == 7
    assert solve([-3, 3], 2) == 0


def test_solve_against_sum_for_integers():
    rng = random.Random(4)
    for _ in range(200):
        nums = [rng.randint(-100, 100) for _ in range(rng.randint(0, 300))]
        block = rng.randint(2, 20)
        assert solve(nums, block) == sum(nums)


def test_input_is_not_modified():
    nums = [5, 4, 3, 2, 1]
    solve(nums, 2)
    assert nums == [5, 4, 3, 2, 1]


def test_a_big_input():
    nums = list(range(100000))
    assert solve(nums, 32) == sum(nums)
