import pytest

from _load import load_solution

_module = load_solution(__file__)
schedule = _module.schedule
solve = _module.solve
bubble_fraction = _module.bubble_fraction


def test_statement_example():
    assert schedule(3, 2) == [
        [(0, 0)],
        [(0, 1), (1, 0)],
        [(1, 1), (2, 0)],
        [(2, 1)],
    ]
    assert solve(3, 2) == 4
    assert bubble_fraction(3, 2) == pytest.approx(0.5)


def test_one_stage_has_no_bubble():
    assert schedule(1, 3) == [[(0, 0)], [(0, 1)], [(0, 2)]]
    assert bubble_fraction(1, 5) == pytest.approx(0.0)


def test_one_microbatch_walks_through_the_stages():
    assert schedule(4, 1) == [[(0, 0)], [(1, 0)], [(2, 0)], [(3, 0)]]
    assert bubble_fraction(4, 1) == pytest.approx(0.75)


def test_total_steps():
    assert solve(4, 8) == 11
    assert solve(8, 4) == 11
    assert solve(1, 1) == 1
    assert solve(64, 1000) == 1063


def test_every_stage_does_every_microbatch_once():
    p, m = 5, 7
    seen = [pair for step in schedule(p, m) for pair in step]
    assert sorted(seen) == [(s, b) for s in range(p) for b in range(m)]


def test_a_stage_does_one_microbatch_per_step_and_in_order():
    p, m = 5, 7
    steps = schedule(p, m)
    for step in steps:
        stages_now = [s for s, _ in step]
        assert len(stages_now) == len(set(stages_now))
        assert stages_now == sorted(stages_now)
    when = {pair: t for t, step in enumerate(steps) for pair in step}
    for s in range(p):
        for b in range(m):
            if b:
                assert when[(s, b)] > when[(s, b - 1)]
            if s:
                assert when[(s, b)] > when[(s - 1, b)]


def test_it_is_as_fast_as_the_dependencies_allow():
    p, m = 4, 6
    when = {pair: t for t, step in enumerate(schedule(p, m)) for pair in step}
    for (s, b), t in when.items():
        assert t == s + b


def test_bubble_formula():
    for p, m in [(2, 2), (4, 8), (8, 4), (16, 64), (3, 100)]:
        assert bubble_fraction(p, m) == pytest.approx((p - 1) / (p + m - 1))


def test_more_microbatches_shrink_the_bubble():
    values = [bubble_fraction(8, m) for m in (1, 2, 4, 8, 16, 64, 256)]
    assert values == sorted(values, reverse=True)
    assert values[-1] < 0.03


def test_bubble_matches_the_idle_slots_in_the_schedule():
    p, m = 6, 9
    steps = schedule(p, m)
    busy = sum(len(step) for step in steps)
    idle = p * len(steps) - busy
    assert bubble_fraction(p, m) == pytest.approx(idle / (p * len(steps)))


def test_result_types():
    steps = schedule(2, 2)
    assert isinstance(steps, list) and all(isinstance(s, list) for s in steps)
    assert isinstance(solve(2, 2), int)
    assert isinstance(bubble_fraction(2, 2), float)
