import pytest

from _load import load_solution

_module = load_solution(__file__)
latency = _module.latency
throughput = _module.throughput
best_batch = _module.best_batch
solve = _module.solve


def test_statement_examples():
    assert latency(8, 0.01, 0.002) == pytest.approx(0.026)
    assert throughput(8, 0.01, 0.002) == pytest.approx(8 / 0.026)
    assert best_batch(0.01, 0.002, 0.05, 64) == 20
    out = solve(0.01, 0.002, 0.05, 16)
    assert out["batch"] == 16
    assert out["latency"] == pytest.approx(0.042) and out["throughput"] == pytest.approx(380.95, abs=0.01)
    assert best_batch(0.01, 0.002, 0.011, 64) == 0


def test_exactly_at_the_limit_is_accepted():
    assert best_batch(10, 2, 20, 100) == 5
    assert best_batch(0, 1, 7, 100) == 7


def test_just_below_the_limit_gives_one_less():
    assert best_batch(10, 2, 19.99, 100) == 4


def test_the_cap_wins_when_the_slo_is_loose():
    assert best_batch(0.01, 0.002, 100.0, 32) == 32


def test_a_batch_of_one_is_the_minimum_answer():
    assert best_batch(1, 1, 2, 10) == 1
    assert best_batch(1, 1, 1.99, 10) == 0


def test_infeasible():
    assert solve(0.5, 0.1, 0.4, 10) == {"batch": 0, "latency": None, "throughput": 0.0}
    assert best_batch(0.5, 0.1, 0.5, 10) == 0


def test_throughput_increases_with_the_batch_but_stays_below_the_limit():
    values = [throughput(b, 0.01, 0.002) for b in (1, 2, 4, 8, 32, 128, 1024)]
    assert values == sorted(values)
    assert values[-1] < 1 / 0.002


def test_the_returned_batch_meets_the_slo_and_one_more_does_not():
    for fixed, per_item, slo in [(0.01, 0.002, 0.05), (0.2, 0.013, 1.0), (0.0, 0.5, 3.3)]:
        b = best_batch(fixed, per_item, slo, 10 ** 6)
        assert latency(b, fixed, per_item) <= slo + 1e-9
        assert latency(b + 1, fixed, per_item) > slo


def test_solve_matches_the_formulas():
    out = solve(0.2, 0.013, 1.0, 100)
    assert out["latency"] == pytest.approx(latency(out["batch"], 0.2, 0.013))
    assert out["throughput"] == pytest.approx(throughput(out["batch"], 0.2, 0.013))
