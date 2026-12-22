import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
percentile = _module.percentile
compliance = _module.compliance
solve = _module.solve

LAT = [10, 12, 11, 13, 200, 12, 11, 10, 12, 14]


def test_statement_examples():
    assert percentile(LAT, 50) == 12
    assert percentile(LAT, 90) == 14
    assert percentile(LAT, 99) == 200
    assert compliance(LAT, 15) == 0.9
    assert solve(LAT, 100, p=90) == {"percentile": 14, "compliance": 0.9, "met": True}


def test_extremes():
    assert percentile(LAT, 100) == 200
    assert percentile(LAT, 0.001) == 10
    assert percentile([5], 1) == 5
    assert percentile([5], 100) == 5


def test_ranks_on_exact_boundaries():
    data = list(range(1, 101))
    for p in (1, 10, 25, 50, 75, 99, 100):
        assert percentile(data, p) == p


def test_float_percentiles_do_not_slip_a_rank():
    data = list(range(1, 101))
    assert percentile(data, 7) == 7
    assert percentile(data, 29) == 29
    assert percentile(data, 57) == 57
    assert percentile(data, 99.9) == 100


def test_unsorted_input_and_input_not_modified():
    data = [5, 1, 4, 2, 3]
    assert percentile(data, 60) == 3
    assert data == [5, 1, 4, 2, 3]


def test_compliance():
    assert compliance([1, 2, 3, 4], 2) == 0.5
    assert compliance([1, 2, 3, 4], 0) == 0.0
    assert compliance([1, 2, 3, 4], 4) == 1.0
    assert compliance([5.0, 5.0], 5.0) == 1.0


def test_met_is_about_the_percentile_not_every_request():
    out = solve(LAT, 15, p=90)
    assert out["met"] is True and out["compliance"] == 0.9
    out = solve(LAT, 15, p=99)
    assert out["met"] is False and out["percentile"] == 200


def test_met_is_inclusive():
    assert solve([1, 2, 3], 3, p=100)["met"] is True
    assert solve([1, 2, 3], 2.9, p=100)["met"] is False


def test_default_percentile_is_99():
    data = list(range(1, 201))
    assert solve(data, 1000)["percentile"] == 198


def test_against_a_brute_force_nearest_rank():
    rng = random.Random(1)
    for _ in range(200):
        data = [rng.randint(1, 50) for _ in range(rng.randint(1, 60))]
        p = rng.choice([1, 5, 25, 50, 75, 90, 95, 99, 100])
        n = len(data)
        rank = -(-p * n // 100)
        assert percentile(data, p) == sorted(data)[max(1, rank) - 1]


def test_a_large_sample():
    rng = random.Random(2)
    data = [rng.random() for _ in range(1_000_000)]
    p99 = percentile(data, 99)
    assert compliance(data, p99) == pytest.approx(0.99, abs=1e-6)
