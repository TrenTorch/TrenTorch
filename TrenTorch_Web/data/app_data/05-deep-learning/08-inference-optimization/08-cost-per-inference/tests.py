import pytest

from _load import load_solution

_module = load_solution(__file__)
cost_per_1k = _module.cost_per_1k
min_gpus = _module.min_gpus
cheapest = _module.cheapest


def test_cost_per_1k_examples():
    assert cost_per_1k(2.0, 100, 1.0) == pytest.approx(2 / 360000 * 1000)
    assert cost_per_1k(2.0, 100, 0.5) == pytest.approx(2 * cost_per_1k(2.0, 100, 1.0))


def test_cost_per_1k_defaults_and_scaling():
    assert cost_per_1k(3.6, 1) == pytest.approx(1.0)
    assert cost_per_1k(3.6, 10) == pytest.approx(0.1)
    assert cost_per_1k(7.2, 10) == pytest.approx(0.2)


def test_min_gpus_examples():
    assert min_gpus(250, 100) == 3
    assert min_gpus(250, 100, headroom=0.2) == 3
    assert min_gpus(250, 100, headroom=0.5) == 4


def test_min_gpus_exact_multiples_do_not_round_up():
    assert min_gpus(300, 100) == 3
    assert min_gpus(100, 100) == 1
    assert min_gpus(0.3 * 10, 1.0) == 3
    assert min_gpus(0.1 * 3 * 100, 10 * 0.1 * 3 * 10) == 1


def test_min_gpus_is_at_least_one():
    assert min_gpus(0.001, 100) == 1
    assert min_gpus(0.0, 100) == 1


def test_min_gpus_float_noise():
    assert min_gpus(3.0000000001, 1.0) == 3
    assert min_gpus(3.01, 1.0) == 4


def test_headroom_never_lowers_the_count():
    for rps in (10, 99, 100, 101, 5000):
        assert min_gpus(rps, 100, 0.3) >= min_gpus(rps, 100, 0.0)


def test_cheapest_example():
    options = {"a10": (1.0, 40), "a100": (3.0, 200)}
    assert cheapest(options, 250) == ("a100", 2, 6.0)


def test_the_best_option_changes_with_the_load():
    options = {"small": (1.0, 40), "big": (3.0, 200)}
    assert cheapest(options, 30) == ("small", 1, 1.0)
    assert cheapest(options, 250) == ("big", 2, 6.0)
    assert cheapest(options, 20000)[0] == "big"


def test_ties_pick_the_first_name():
    options = {"zeta": (2.0, 100), "alpha": (1.0, 50)}
    assert cheapest(options, 100) == ("alpha", 2, 2.0)


def test_headroom_in_cheapest():
    options = {"x": (1.0, 100)}
    assert cheapest(options, 100) == ("x", 1, 1.0)
    assert cheapest(options, 100, headroom=0.5) == ("x", 2, 2.0)


def test_one_option():
    assert cheapest({"only": (5.0, 10)}, 25) == ("only", 3, 15.0)


def test_total_cost_matches_the_returned_gpus():
    options = {"a": (1.7, 33), "b": (4.1, 120), "c": (0.9, 18)}
    for rps in (1, 50, 400, 3333):
        name, gpus, total = cheapest(options, rps, 0.25)
        hourly, per = options[name]
        assert gpus == min_gpus(rps, per, 0.25)
        assert total == pytest.approx(gpus * hourly)
        assert all(total <= min_gpus(rps, p, 0.25) * h + 1e-9 for h, p in options.values())
