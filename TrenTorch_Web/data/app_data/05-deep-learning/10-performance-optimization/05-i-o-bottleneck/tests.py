import pytest

from _load import load_solution

_module = load_solution(__file__)
throughput = _module.throughput
bottleneck = _module.bottleneck
utilization = _module.utilization

STAGES = {"read": (200, 2), "decode": (150, 4), "gpu": (1000, 1)}


def test_statement_example():
    assert throughput(STAGES) == 400
    assert bottleneck(STAGES) == "read"
    out = utilization(STAGES)
    assert out["read"] == 1.0
    assert out["decode"] == pytest.approx(2 / 3)
    assert out["gpu"] == pytest.approx(0.4)


def test_empty_pipeline():
    assert throughput({}) == 0.0
    assert utilization({}) == {}
    with pytest.raises(ValueError):
        bottleneck({})


def test_a_single_stage_is_always_fully_busy():
    stages = {"only": (50, 3)}
    assert throughput(stages) == 150
    assert bottleneck(stages) == "only"
    assert utilization(stages) == {"only": 1.0}


def test_more_workers_move_the_bottleneck():
    more = {"read": (200, 4), "decode": (150, 4), "gpu": (1000, 1)}
    assert bottleneck(more) == "decode"
    assert throughput(more) == 600


def test_adding_workers_to_the_bottleneck_never_hurts_and_gains_at_most_until_the_next_one():
    base = throughput(STAGES)
    better = throughput({**STAGES, "read": (200, 3)})
    assert better == 600 and better > base
    best = throughput({**STAGES, "read": (200, 50)})
    assert best == 600


def test_a_faster_gpu_changes_nothing_when_io_bound():
    faster = {**STAGES, "gpu": (10_000, 1)}
    assert throughput(faster) == throughput(STAGES)
    assert bottleneck(faster) == "read"


def test_ties_pick_the_first_name():
    stages = {"zeta": (10, 1), "alpha": (5, 2), "mid": (20, 1)}
    assert bottleneck(stages) == "alpha"
    assert utilization(stages)["mid"] == 0.5


def test_the_bottleneck_has_utilization_one_and_the_others_at_most_one():
    stages = {"a": (7, 3), "b": (4, 4), "c": (9, 1), "d": (2, 20)}
    util = utilization(stages)
    assert util[bottleneck(stages)] == 1.0
    assert all(0 < u <= 1.0 for u in util.values())


def test_return_types():
    assert isinstance(throughput({"x": (3, 2)}), float)
    assert isinstance(utilization({"x": (3, 2)})["x"], float)


def test_fractional_rates():
    stages = {"a": (0.5, 3), "b": (1.25, 2)}
    assert throughput(stages) == pytest.approx(1.5)
    assert bottleneck(stages) == "a"
