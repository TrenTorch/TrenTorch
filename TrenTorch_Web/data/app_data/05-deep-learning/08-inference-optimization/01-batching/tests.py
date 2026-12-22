import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
latencies = _module.latencies


def test_statement_example():
    arrivals = [0.0, 0.01, 0.02, 0.5, 0.51]
    out = solve(arrivals, 3, 0.05)
    assert [m for _, m in out] == [[0, 1, 2], [3, 4]]
    assert out[0][0] == pytest.approx(0.02)
    assert out[1][0] == pytest.approx(0.55)


def test_no_requests():
    assert solve([], 4, 1.0) == []
    assert latencies([], [], 0.1) == []


def test_a_lone_request_waits_the_full_time():
    assert solve([2.0], 8, 0.25) == [(2.25, [0])]


def test_zero_wait_means_one_batch_per_instant():
    out = solve([1.0, 1.0, 2.0], 5, 0.0)
    assert [m for _, m in out] == [[0, 1], [2]]
    assert [c for c, _ in out] == [1.0, 2.0]


def test_a_request_exactly_at_the_limit_joins():
    out = solve([0.0, 0.05, 0.1], 10, 0.05)
    assert [m for _, m in out] == [[0, 1], [2]]


def test_full_batches_close_at_the_last_arrival():
    out = solve([0.0, 0.1, 0.2, 0.3, 0.4], 2, 10.0)
    assert [m for _, m in out] == [[0, 1], [2, 3], [4]]
    assert out[0][0] == pytest.approx(0.1) and out[1][0] == pytest.approx(0.3)
    assert out[2][0] == pytest.approx(10.4)


def test_max_batch_of_one_is_no_batching():
    out = solve([0.0, 0.0, 1.0], 1, 5.0)
    assert [m for _, m in out] == [[0], [1], [2]]
    assert [c for c, _ in out] == [0.0, 0.0, 1.0]


def test_every_request_is_in_exactly_one_batch_in_order():
    rng = random.Random(1)
    for _ in range(200):
        arrivals = sorted(rng.uniform(0, 5) for _ in range(rng.randint(0, 40)))
        out = solve(arrivals, rng.randint(1, 6), rng.uniform(0, 1))
        flat = [i for _, members in out for i in members]
        assert flat == list(range(len(arrivals)))


def test_batch_rules_hold_on_random_input():
    rng = random.Random(2)
    for _ in range(200):
        arrivals = sorted(rng.uniform(0, 5) for _ in range(rng.randint(1, 40)))
        mb, mw = rng.randint(1, 6), rng.uniform(0, 1)
        out = solve(arrivals, mb, mw)
        for close, members in out:
            t0 = arrivals[members[0]]
            assert len(members) <= mb
            assert all(arrivals[i] <= t0 + mw + 1e-12 for i in members)
            assert close >= arrivals[members[-1]] - 1e-12
            if len(members) < mb:
                assert close == pytest.approx(t0 + mw)
        closes = [c for c, _ in out]
        assert closes == sorted(closes)


def test_latencies():
    arrivals = [0.0, 0.01, 0.02, 0.5, 0.51]
    batches = solve(arrivals, 3, 0.05)
    got = latencies(arrivals, batches, 0.1)
    assert got == pytest.approx([0.12, 0.11, 0.1, 0.15, 0.14])


def test_the_first_request_of_a_slow_batch_waits_longest():
    arrivals = [0.0, 0.04, 0.05]
    got = latencies(arrivals, solve(arrivals, 10, 0.05), 0.0)
    assert got == pytest.approx([0.05, 0.01, 0.0])


def test_many_requests():
    arrivals = [i * 0.001 for i in range(100000)]
    out = solve(arrivals, 32, 0.1)
    assert len(out) == 3125
