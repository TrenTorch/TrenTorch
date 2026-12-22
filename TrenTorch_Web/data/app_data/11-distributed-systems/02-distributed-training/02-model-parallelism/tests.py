import itertools
import random
import time

from _load import load_solution

_module = load_solution(__file__)
groups_needed = _module.groups_needed
solve = _module.solve


def brute(costs, devices):
    n = len(costs)
    best = sum(costs)
    for k in range(0, min(devices, n)):
        for cuts in itertools.combinations(range(1, n), k):
            edges = (0,) + cuts + (n,)
            worst = max(sum(costs[a:b]) for a, b in zip(edges, edges[1:]))
            best = min(best, worst)
    return best


def test_statement_example():
    assert solve([7, 2, 5, 10, 8], 2) == 18
    assert groups_needed([7, 2, 5, 10, 8], 18) == 2
    assert groups_needed([7, 2, 5, 10, 8], 14) == 3
    assert groups_needed([7, 2, 5, 10, 8], 9) is None


def test_one_device_takes_everything():
    assert solve([4, 3, 5], 1) == 12


def test_one_device_per_layer_gives_the_largest_layer():
    assert solve([4, 3, 5], 3) == 5
    assert solve([4, 3, 5], 10) == 5


def test_single_layer():
    assert solve([9], 1) == 9
    assert solve([9], 4) == 9


def test_equal_layers():
    assert solve([5] * 12, 4) == 15
    assert solve([5] * 12, 5) == 15
    assert solve([5] * 12, 6) == 10


def test_a_huge_layer_dominates():
    assert solve([1, 1, 100, 1, 1], 3) == 100


def test_greedy_group_count_is_exact():
    assert groups_needed([1, 2, 3, 4, 5], 15) == 1
    assert groups_needed([1, 2, 3, 4, 5], 9) == 2
    assert groups_needed([1, 2, 3, 4, 5], 5) == 4


def test_against_brute_force():
    rng = random.Random(9)
    for _ in range(300):
        costs = [rng.randint(1, 20) for _ in range(rng.randint(1, 9))]
        devices = rng.randint(1, 6)
        assert solve(costs, devices) == brute(costs, devices), (costs, devices)


def test_answer_is_feasible_and_tight():
    rng = random.Random(10)
    for _ in range(100):
        costs = [rng.randint(1, 1000) for _ in range(rng.randint(1, 60))]
        devices = rng.randint(1, 10)
        best = solve(costs, devices)
        assert groups_needed(costs, best) <= devices
        if best - 1 >= max(costs):
            assert groups_needed(costs, best - 1) > devices


def test_large_input_is_fast():
    rng = random.Random(11)
    costs = [rng.randint(1, 10 ** 9) for _ in range(100000)]
    start = time.perf_counter()
    result = solve(costs, 64)
    assert time.perf_counter() - start < 5
    assert groups_needed(costs, result) <= 64
