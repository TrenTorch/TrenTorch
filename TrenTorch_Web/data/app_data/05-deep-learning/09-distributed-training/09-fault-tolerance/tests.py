import math
import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
young_daly = _module.young_daly
overhead = _module.overhead
solve = _module.solve


def reference(total, every, fails):
    fails = sorted(set(fails))
    executed = progress = ckpt = 0
    while progress < total:
        executed += 1
        progress += 1
        if progress % every == 0:
            ckpt = progress
        if fails and executed == fails[0]:
            fails.pop(0)
            progress = ckpt
    return executed


def test_statement_examples():
    assert young_daly(60, 6 * 3600) == pytest.approx(1609.97, abs=0.01)
    assert solve(10, 4, []) == 10
    assert solve(10, 4, [6]) == 12
    assert solve(10, 4, [6, 7]) == 13


def test_young_daly_is_the_minimum_of_the_overhead():
    c, m = 120.0, 24 * 3600.0
    best = young_daly(c, m)
    for factor in (0.25, 0.5, 0.8, 1.25, 2, 4):
        assert overhead(best, c, m) < overhead(best * factor, c, m)


def test_at_the_best_interval_the_two_costs_are_equal():
    c, m = 90.0, 10 * 3600.0
    t = young_daly(c, m)
    assert c / t == pytest.approx(t / (2 * m))
    assert overhead(t, c, m) == pytest.approx(2 * c / t)


def test_overhead_values():
    assert overhead(100.0, 5.0, 1000.0) == pytest.approx(0.05 + 0.05)
    assert overhead(10.0, 1.0, 100.0) == pytest.approx(0.1 + 0.05)


def test_a_bigger_cluster_needs_more_frequent_checkpoints():
    machine = 1000 * 3600.0
    assert young_daly(60, machine / 1000) < young_daly(60, machine / 10)


def test_failure_at_a_checkpoint_step_loses_nothing():
    assert solve(10, 4, [4]) == 10
    assert solve(10, 4, [8]) == 10


def test_failure_before_any_checkpoint_restarts_from_zero():
    assert solve(10, 4, [3]) == 13
    assert solve(10, 100, [5]) == 15


def test_failures_beyond_the_run_never_happen():
    assert solve(10, 4, [500]) == 10


def test_each_failure_happens_once():
    assert solve(10, 4, [6, 6, 6]) == 12


def test_failure_counts_refer_to_executed_steps_not_progress():
    # the second failure at executed step 8 hits while redoing the lost steps
    assert solve(10, 4, [6, 8]) == reference(10, 4, [6, 8])


def test_no_checkpointing_means_everything_is_lost():
    assert solve(5, 100, [4]) == 9


def test_checkpointing_every_step_loses_nothing():
    assert solve(50, 1, [7, 20, 33]) == 50


def test_against_the_reference_on_random_runs():
    rng = random.Random(1)
    for _ in range(300):
        total = rng.randint(1, 60)
        every = rng.randint(1, 15)
        fails = [rng.randint(1, 120) for _ in range(rng.randint(0, 8))]
        assert solve(total, every, fails) == reference(total, every, fails)


def test_a_long_run_with_many_failures():
    fails = list(range(1000, 100001, 1000))
    assert solve(100000, 500, fails) == reference(100000, 500, fails)
