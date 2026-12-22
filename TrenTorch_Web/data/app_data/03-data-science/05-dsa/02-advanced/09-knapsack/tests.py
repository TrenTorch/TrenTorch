import random
from itertools import combinations

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def brute(weights, values, capacity):
    n = len(weights)
    best = 0
    for r in range(n + 1):
        for idx in combinations(range(n), r):
            if sum(weights[i] for i in idx) <= capacity:
                best = max(best, sum(values[i] for i in idx))
    return best


def test_classic_example():
    assert solve([1, 3, 4, 5], [1, 4, 5, 7], 7) == 9


def test_nothing_fits():
    assert solve([2, 3], [10, 10], 1) == 0


def test_item_that_exactly_fills_the_bag():
    assert solve([5], [7], 5) == 7


def test_no_items_and_zero_capacity():
    assert solve([], [], 10) == 0
    assert solve([1, 2], [5, 6], 0) == 0


def test_zero_value_items_are_never_needed():
    assert solve([1, 1], [0, 0], 5) == 0
    assert solve([1, 2], [0, 3], 2) == 3


def test_everything_fits():
    assert solve([1, 2, 3], [10, 20, 30], 100) == 60


def test_greedy_by_ratio_is_wrong():
    # ratio order takes (6, 7) first and then nothing fits: 7. The best is 5 + 5.
    assert solve([6, 5, 5], [7, 5, 5], 10) == 10
    # ratio order takes (4, 5) first and then no 3 fits: 5. The best is 3 + 3.
    assert solve([4, 3, 3], [5, 3, 3], 6) == 6


def test_each_item_is_used_at_most_once():
    assert solve([2], [10], 10) == 10  # not 50
    assert solve([1, 1], [5, 5], 10) == 10


def test_heavy_item_better_than_many_light_ones():
    assert solve([10, 3, 3, 3], [100, 20, 20, 20], 10) == 100
    assert solve([10, 3, 3, 3], [50, 20, 20, 20], 10) == 60


def test_random_against_trying_every_subset():
    rng = random.Random(37)
    for _ in range(400):
        n = rng.randint(0, 10)
        weights = [rng.randint(1, 12) for _ in range(n)]
        values = [rng.randint(0, 30) for _ in range(n)]
        capacity = rng.randint(0, 40)
        assert solve(weights, values, capacity) == brute(weights, values, capacity), (
            weights, values, capacity)


def test_large_input():
    rng = random.Random(1)
    n = 200
    weights = [rng.randint(1, 100) for _ in range(n)]
    values = [rng.randint(0, 10 ** 6) for _ in range(n)]
    result = solve(weights, values, 5000)
    assert result > 0
    assert result <= sum(values)
    # a bag big enough for everything takes every value
    assert solve(weights, values, sum(weights)) == sum(values)
