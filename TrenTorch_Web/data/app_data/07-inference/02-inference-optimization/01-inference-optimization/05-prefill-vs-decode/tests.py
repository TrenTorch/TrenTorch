import pytest

from _load import load_solution

_module = load_solution(__file__)
step_time = _module.step_time
bound = _module.bound
crossover_tokens = _module.crossover_tokens
solve = _module.solve

P, PEAK, BW = 7e9, 312e12, 2e12


def test_statement_examples():
    out = solve(P, 1000, 1, PEAK, BW, 2)
    assert out["prefill"][1] == "compute" and out["decode_step"][1] == "memory"
    assert out["prefill"][0] == pytest.approx(2 * P * 1000 / PEAK)
    assert out["decode_step"][0] == pytest.approx(0.007)
    assert crossover_tokens(PEAK, BW, 2) == 156


def test_decode_time_is_flat_below_the_crossover():
    times = [step_time(P, b, PEAK, BW, 2) for b in (1, 8, 32, 128, 156)]
    assert max(times) - min(times) < 1e-12


def test_decode_time_grows_above_the_crossover():
    assert step_time(P, 312, PEAK, BW, 2) == pytest.approx(2 * step_time(P, 156, PEAK, BW, 2))


def test_bound_flips_exactly_at_the_crossover():
    c = crossover_tokens(PEAK, BW, 2)
    assert bound(P, c - 1, PEAK, BW, 2) == "memory"
    assert bound(P, c, PEAK, BW, 2) == "compute"


def test_crossover_with_other_numbers():
    assert crossover_tokens(100.0, 10.0, 2) == 10
    assert crossover_tokens(101.0, 10.0, 2) == 11
    assert crossover_tokens(1.0, 100.0, 1) == 1


def test_the_crossover_does_not_depend_on_the_model_size():
    for p in (1e9, 7e9, 70e9):
        c = crossover_tokens(PEAK, BW, 2)
        assert bound(p, c, PEAK, BW, 2) == "compute"
        assert bound(p, c - 1, PEAK, BW, 2) == "memory"


def test_lower_precision_lowers_the_decode_step():
    assert step_time(P, 1, PEAK, BW, 1) == pytest.approx(step_time(P, 1, PEAK, BW, 2) / 2)
    assert crossover_tokens(PEAK, BW, 1) == 78


def test_a_big_decode_batch_makes_decode_compute_bound():
    out = solve(P, 100, 512, PEAK, BW, 2)
    assert out["decode_step"][1] == "compute"
    assert out["decode_step"][0] == pytest.approx(2 * P * 512 / PEAK)


def test_a_short_prompt_is_still_memory_bound():
    assert solve(P, 16, 1, PEAK, BW, 2)["prefill"][1] == "memory"
