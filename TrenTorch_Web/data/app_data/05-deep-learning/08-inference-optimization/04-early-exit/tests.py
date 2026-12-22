import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
exit_points = _module.exit_points
expected_cost = _module.expected_cost
solve = _module.solve

CONF = [[0.9, 0.95, 0.99], [0.4, 0.8, 0.9], [0.3, 0.4, 0.5]]
COSTS = [1.0, 3.0, 10.0]


def test_statement_example():
    assert exit_points(CONF, 0.8) == [0, 1, 2]
    assert expected_cost([0, 1, 2], COSTS) == pytest.approx(14 / 3)
    out = solve(CONF, 0.8, COSTS)
    assert out["exits"] == [0, 1, 2]
    assert out["speedup"] == pytest.approx(10 / (14 / 3))


def test_the_threshold_is_inclusive():
    assert exit_points([[0.8, 0.9]], 0.8) == [0]
    assert exit_points([[0.79, 0.9]], 0.8) == [1]


def test_an_unconfident_sample_uses_the_last_exit():
    assert exit_points([[0.1, 0.1, 0.1]], 0.99) == [2]


def test_the_first_confident_exit_wins_even_if_later_ones_are_better():
    assert exit_points([[0.85, 0.99, 0.999]], 0.8) == [0]


def test_a_lower_threshold_exits_no_later():
    rng = random.Random(1)
    conf = [[rng.random() for _ in range(4)] for _ in range(200)]
    low, high = exit_points(conf, 0.3), exit_points(conf, 0.9)
    assert all(a <= b for a, b in zip(low, high))


def test_threshold_extremes():
    conf = [[0.1, 0.2, 0.3], [0.5, 0.6, 0.7]]
    assert exit_points(conf, 0.0) == [0, 0]
    assert exit_points(conf, 1.1) == [2, 2]


def test_single_exit():
    assert exit_points([[0.2], [0.9]], 0.5) == [0, 0]
    out = solve([[0.2], [0.9]], 0.5, [4.0])
    assert out["speedup"] == pytest.approx(1.0)


def test_expected_cost():
    assert expected_cost([0, 0, 2], [1.0, 3.0, 10.0]) == pytest.approx(4.0)
    assert expected_cost([1], [1.0, 3.0]) == 3.0


def test_all_samples_exit_at_the_end_gives_no_speedup():
    out = solve([[0.1, 0.1]] * 5, 0.9, [2.0, 5.0])
    assert out["speedup"] == pytest.approx(1.0)
    assert out["mean_cost"] == pytest.approx(5.0)


def test_no_samples():
    assert solve([], 0.5, [1.0, 2.0]) == {"exits": [], "mean_cost": 0.0, "speedup": 1.0}
    assert exit_points([], 0.5) == []


def test_speedup_is_above_one_when_some_exit_early():
    rng = random.Random(2)
    conf = [[rng.random() for _ in range(3)] for _ in range(500)]
    assert solve(conf, 0.5, [1.0, 2.0, 4.0])["speedup"] > 1.0


def test_many_samples():
    conf = [[0.2, 0.9, 0.95]] * 100000
    out = solve(conf, 0.8, [1.0, 2.0, 3.0])
    assert out["mean_cost"] == pytest.approx(2.0)
