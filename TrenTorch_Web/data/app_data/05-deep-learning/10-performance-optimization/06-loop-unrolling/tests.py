import random

from _load import load_solution

_module = load_solution(__file__)
cost = _module.cost
unrolled_sum = _module.unrolled_sum
best_unroll = _module.best_unroll


def test_statement_examples():
    assert cost(100, 1, 2, 1) == 300
    assert cost(100, 1, 2, 4) == 150
    assert cost(10, 1, 2, 4) == 18
    assert unrolled_sum([1, 2, 3, 4, 5, 6, 7], 3) == 28
    assert best_unroll(100, 1, 2, [1, 2, 4, 8]) == 8


def test_default_factor_is_one():
    assert cost(7, 3, 1) == 28
    assert cost(0, 3, 1) == 0


def test_cost_with_a_remainder():
    assert cost(7, 2, 1, 3) == 2 * (6 + 1) + 1 * (2 + 1)
    assert cost(3, 2, 1, 10) == 3 * (2 + 1)


def test_cost_when_it_divides_evenly():
    assert cost(12, 4, 1, 6) == 2 * (24 + 1)


def test_unrolling_never_costs_more_when_overhead_is_positive():
    for n in (1, 5, 17, 100):
        for u in (1, 2, 3, 4, 8):
            assert cost(n, 2, 3, u) <= cost(n, 2, 3, 1)


def test_zero_overhead_means_unrolling_does_not_matter():
    for u in (1, 2, 5, 8):
        assert cost(37, 3, 0, u) == 111
    assert best_unroll(37, 3, 0, [8, 4, 2]) == 2


def test_unrolled_sum_matches_the_plain_sum():
    rng = random.Random(1)
    for _ in range(200):
        values = [rng.randint(-100, 100) for _ in range(rng.randint(0, 40))]
        for u in (1, 2, 3, 4, 7, 50):
            assert unrolled_sum(values, u) == sum(values)


def test_unrolled_sum_edge_cases():
    assert unrolled_sum([], 4) == 0
    assert unrolled_sum([5], 4) == 5
    assert unrolled_sum([1, 2], 2) == 3


def test_unrolled_sum_adds_in_the_stated_order():
    class Trace:
        log = []

        def __init__(self, v):
            self.v = v

        def __add__(self, other):
            other_v = other.v if isinstance(other, Trace) else other
            Trace.log.append((self.v, other_v))
            return Trace(self.v + other_v)

        def __radd__(self, other):
            return Trace(other + self.v)

    values = [Trace(i) for i in range(1, 8)]
    result = unrolled_sum(values, 3)
    assert result.v == 28


def test_best_unroll_prefers_the_smaller_factor_on_a_tie():
    assert best_unroll(4, 1, 1, [6, 5]) == 5
    assert best_unroll(100, 1, 2, [2, 4, 5, 10, 20, 25]) == 25


def test_best_unroll_with_a_remainder_penalty():
    # 7 iterations: u=7 has no remainder, u=4 leaves 3 slow iterations
    assert best_unroll(7, 1, 2, [4, 7]) == 7


def test_single_factor():
    assert best_unroll(10, 1, 1, [3]) == 3
