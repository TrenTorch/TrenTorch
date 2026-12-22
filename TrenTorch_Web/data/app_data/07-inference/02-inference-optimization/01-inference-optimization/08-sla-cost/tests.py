import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve

OPTIONS = {"small": (1.0, 0.01, 0.002, 32), "big": (4.0, 0.01, 0.0005, 128)}


def test_statement_examples():
    assert solve(OPTIONS, 1000, 0.05) == ("small", 20, 3, 3.0)
    assert solve(OPTIONS, 3000, 0.05) == ("big", 80, 2, 8.0)
    assert solve(OPTIONS, 1000, 0.005) is None


def test_the_cheapest_type_changes_with_the_load():
    assert solve(OPTIONS, 100, 0.05) == ("small", 20, 1, 1.0)
    # 1600 req/s: 4 small GPUs or 1 big one, both $4: the tie goes to the name that sorts first
    assert solve(OPTIONS, 1600, 0.05) == ("big", 80, 1, 4.0)
    assert solve(OPTIONS, 1700, 0.05) == ("small", 20, 5, 5.0)


def test_only_one_type_meets_a_tight_slo():
    options = {"slow": (1.0, 0.1, 0.01, 8), "fast": (3.0, 0.01, 0.001, 8)}
    out = solve(options, 50, 0.05)
    assert out[0] == "fast"


def test_a_looser_slo_never_costs_more():
    previous = None
    for slo in (0.02, 0.03, 0.05, 0.1, 0.5):
        out = solve(OPTIONS, 2000, slo)
        if previous is not None and out is not None:
            assert out[3] <= previous + 1e-9
        previous = out[3] if out is not None else previous


def test_the_batch_is_capped_by_max_batch():
    out = solve({"x": (1.0, 0.0, 0.001, 10)}, 100, 10.0)
    assert out[1] == 10


def test_at_least_one_gpu():
    out = solve({"x": (2.0, 0.01, 0.001, 8)}, 0.001, 1.0)
    assert out[2] == 1 and out[3] == 2.0


def test_exactly_enough_throughput_needs_no_extra_gpu():
    # batch 10: latency 0.02, throughput 500 per GPU
    options = {"x": (1.0, 0.01, 0.001, 10)}
    assert solve(options, 1000, 1.0)[2] == 2
    assert solve(options, 1000.0000001, 1.0)[2] == 3 or solve(options, 1000.0000001, 1.0)[2] == 2


def test_ties_pick_the_first_name():
    options = {"zeta": (2.0, 0.0, 0.001, 10), "alpha": (2.0, 0.0, 0.001, 10)}
    assert solve(options, 100, 1.0)[0] == "alpha"


def test_no_feasible_type_returns_none():
    assert solve({"a": (1.0, 0.5, 0.1, 4)}, 10, 0.4) is None


def test_results_have_the_right_types_and_the_load_is_covered():
    for rps in (10, 333, 4000):
        name, batch, gpus, cost = solve(OPTIONS, rps, 0.05)
        hourly, fixed, per_item, _ = OPTIONS[name]
        assert isinstance(batch, int) and isinstance(gpus, int) and isinstance(cost, float)
        assert gpus * batch / (fixed + per_item * batch) >= rps - 1e-6
        assert cost == pytest.approx(gpus * hourly)
