import math
import random

from _load import load_solution

_module = load_solution(__file__)
crossover = _module.crossover
fastest = _module.fastest

cost_a = lambda n: 50 * n * math.log2(n + 1)
cost_b = lambda n: n * n


def brute(a, b, limit):
    answer = None
    for n in range(limit, 0, -1):
        if a(n) < b(n):
            answer = n
        else:
            break
    return answer


def test_statement_example():
    assert crossover(cost_a, cost_b, 10000) == brute(cost_a, cost_b, 10000)
    assert fastest(100, {"a": cost_a, "b": cost_b}) == "b"
    assert fastest(1000, {"a": cost_a, "b": cost_b}) == "a"


def test_the_crossing_is_where_the_order_flips():
    n = crossover(cost_a, cost_b, 10000)
    assert n == 440
    assert cost_a(n) < cost_b(n)
    assert not cost_a(n - 1) < cost_b(n - 1)
    assert all(cost_a(m) < cost_b(m) for m in range(n, 10001))


def test_a_is_never_cheaper():
    assert crossover(lambda n: n * n, lambda n: n, 1000) is None


def test_a_is_always_cheaper():
    assert crossover(lambda n: n, lambda n: n + 1, 500) == 1


def test_a_loses_at_the_limit_only():
    assert crossover(lambda n: 10 if n < 100 else 99999, lambda n: 50, 100) is None


def test_the_last_crossing_counts_when_the_costs_cross_more_than_once():
    a = lambda n: 5 if n < 10 or n >= 40 else 100      # cheap, then expensive, then cheap again
    b = lambda n: 50
    assert crossover(a, b, 100) == 40


def test_equal_costs_are_not_cheaper():
    assert crossover(lambda n: n, lambda n: n, 10) is None
    assert crossover(lambda n: n if n > 5 else 100, lambda n: n + 0.5, 10) == 6


def test_limit_of_one():
    assert crossover(lambda n: 1, lambda n: 2, 1) == 1
    assert crossover(lambda n: 2, lambda n: 1, 1) is None


def test_against_brute_force():
    rng = random.Random(3)
    for _ in range(100):
        k1, k2 = rng.randint(1, 30), rng.randint(1, 5)
        a = lambda n: k1 * n * math.log2(n + 1)
        b = lambda n: k2 * n * n
        limit = rng.randint(1, 800)
        assert crossover(a, b, limit) == brute(a, b, limit)


def test_a_large_limit_is_fast():
    n = crossover(lambda n: 20 * n, lambda n: n * n / 100, 10 ** 6)
    assert n == 2001


def test_fastest_picks_the_smallest_cost():
    costs = {"linear": lambda n: 4 * n, "quad": lambda n: n * n, "const": lambda n: 1000}
    assert fastest(3, costs) == "quad"
    assert fastest(100, costs) == "linear"
    assert fastest(10 ** 4, costs) == "const"


def test_fastest_breaks_ties_alphabetically():
    costs = {"zeta": lambda n: 5, "alpha": lambda n: 5, "mid": lambda n: 6}
    assert fastest(1, costs) == "alpha"


def test_fastest_with_one_algorithm():
    assert fastest(7, {"only": lambda n: n}) == "only"
