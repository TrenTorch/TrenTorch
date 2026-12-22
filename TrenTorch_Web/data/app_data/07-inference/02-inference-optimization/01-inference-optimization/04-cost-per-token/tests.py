import pytest

from _load import load_solution

_module = load_solution(__file__)
tokens_per_hour = _module.tokens_per_hour
cost_per_million = _module.cost_per_million
solve = _module.solve


def test_statement_examples():
    assert cost_per_million(3.6, 1000) == pytest.approx(1.0)
    assert cost_per_million(3.6, 1000, 0.5) == pytest.approx(2.0)
    assert solve(3.6, 10000, 50, 1000, 500) == pytest.approx(0.0101)
    assert solve(3.6, 10000, 50, 1000, 500, 0.5) == pytest.approx(0.0202)


def test_tokens_per_hour():
    assert tokens_per_hour(1000) == 3_600_000
    assert tokens_per_hour(1000, 0.5) == 1_800_000
    assert tokens_per_hour(0.5, 1.0) == 1800


def test_a_faster_gpu_lowers_the_cost_per_token():
    assert cost_per_million(3.6, 2000) == pytest.approx(cost_per_million(3.6, 1000) / 2)


def test_a_pricier_gpu_raises_it_in_proportion():
    assert cost_per_million(7.2, 1000) == pytest.approx(2 * cost_per_million(3.6, 1000))


def test_idle_time_is_paid_for():
    for u in (1.0, 0.8, 0.5, 0.25):
        assert cost_per_million(2.0, 500, u) == pytest.approx(cost_per_million(2.0, 500, 1.0) / u)


def test_a_request_with_no_output_costs_only_the_prefill():
    assert solve(3.6, 10000, 50, 1000, 0) == pytest.approx(0.0001)


def test_a_request_with_no_input_costs_only_the_decode():
    assert solve(3.6, 10000, 50, 0, 500) == pytest.approx(0.01)


def test_decode_dominates_a_typical_request():
    total = solve(3.6, 10000, 50, 1000, 500)
    prefill_only = solve(3.6, 10000, 50, 1000, 0)
    assert prefill_only < 0.02 * total


def test_a_request_costs_more_than_zero_and_scales_with_the_price():
    a = solve(2.0, 5000, 40, 300, 200)
    assert a > 0
    assert solve(4.0, 5000, 40, 300, 200) == pytest.approx(2 * a)
