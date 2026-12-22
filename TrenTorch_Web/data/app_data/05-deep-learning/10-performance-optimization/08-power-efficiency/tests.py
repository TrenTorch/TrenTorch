import pytest

from _load import load_solution

_module = load_solution(__file__)
energy_joules = _module.energy_joules
inferences_per_joule = _module.inferences_per_joule
best_power_cap = _module.best_power_cap
kwh_cost = _module.kwh_cost


def test_statement_examples():
    assert energy_joules(300, 10) == 3000
    assert inferences_per_joule(900, 300) == 3.0
    assert best_power_cap([(300, 900), (200, 800), (150, 570)]) == (200, 800)
    assert kwh_cost(3_600_000, 0.2) == pytest.approx(0.2)


def test_energy():
    assert energy_joules(0.5, 4) == 2.0
    assert energy_joules(250, 0) == 0.0
    assert isinstance(energy_joules(3, 2), float)


def test_efficiency_values():
    assert inferences_per_joule(800, 200) == 4.0
    assert inferences_per_joule(570, 150) == pytest.approx(3.8)
    assert inferences_per_joule(1, 4) == 0.25


def test_the_fastest_setting_is_not_the_most_efficient():
    options = [(400, 1000), (300, 950), (200, 800)]
    assert max(options, key=lambda o: o[1]) == (400, 1000)
    assert best_power_cap(options) == (200, 800)


def test_too_low_a_cap_is_also_not_efficient():
    options = [(50, 100), (150, 600), (300, 900)]
    assert best_power_cap(options) == (150, 600)


def test_ties_pick_the_lower_power():
    assert best_power_cap([(200, 800), (100, 400)]) == (100, 400)
    assert best_power_cap([(100, 400), (200, 800)]) == (100, 400)


def test_a_single_option():
    assert best_power_cap([(120, 60)]) == (120, 60)


def test_empty_options():
    with pytest.raises(ValueError):
        best_power_cap([])


def test_best_beats_every_other_option():
    options = [(120, 700), (180, 950), (250, 1200), (310, 1350)]
    best = best_power_cap(options)
    assert all(inferences_per_joule(best[1], best[0]) >= inferences_per_joule(t, p) for p, t in options)


def test_money_cost():
    assert kwh_cost(0, 0.3) == 0.0
    assert kwh_cost(7_200_000, 0.25) == pytest.approx(0.5)
    assert kwh_cost(1_800_000, 0.4) == pytest.approx(0.2)


def test_a_full_run_the_same_work_costs_less_energy_at_the_efficient_setting():
    work = 1_000_000
    fast = energy_joules(400, work / 1000)
    efficient = energy_joules(200, work / 800)
    assert efficient < fast
