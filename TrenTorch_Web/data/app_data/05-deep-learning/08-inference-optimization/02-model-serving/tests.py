import random
import time

import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
mean_latency = _module.mean_latency


def brute(requests, servers, policy):
    free = [0.0] * servers
    out_s, out_f = [], []
    for i, (a, d) in enumerate(requests):
        s = i % servers if policy == "round_robin" else min(range(servers), key=lambda k: (free[k], k))
        free[s] = max(a, free[s]) + d
        out_s.append(s)
        out_f.append(free[s])
    return out_s, out_f


def test_statement_example():
    requests = [(0, 10), (0, 1), (0, 1), (1, 1)]
    assert solve(requests, 2, "round_robin") == ([0, 1, 0, 1], [10, 1, 11, 2])
    assert solve(requests, 2, "least_loaded") == ([0, 1, 1, 1], [10, 1, 2, 3])


def test_unknown_policy():
    with pytest.raises(ValueError):
        solve([(0, 1)], 2, "random")


def test_no_requests():
    assert solve([], 3, "least_loaded") == ([], [])
    assert mean_latency([], []) == 0.0


def test_one_server_is_a_fifo_queue():
    requests = [(0, 2), (1, 2), (10, 1)]
    for policy in ("round_robin", "least_loaded"):
        assert solve(requests, 1, policy) == ([0, 0, 0], [2, 4, 11])


def test_idle_server_starts_at_the_arrival_time():
    assert solve([(5, 2)], 3, "round_robin") == ([0], [7])


def test_ties_go_to_the_lowest_server():
    assignments, _ = solve([(0, 1), (0, 1), (0, 1)], 3, "least_loaded")
    assert assignments == [0, 1, 2]
    assignments, _ = solve([(10, 1), (10, 1)], 2, "least_loaded")
    assert assignments == [0, 1]


def test_least_loaded_beats_round_robin_on_uneven_requests():
    requests = [(0, 10), (0, 1), (0, 1), (1, 1)]
    rr = mean_latency(requests, solve(requests, 2, "round_robin")[1])
    ll = mean_latency(requests, solve(requests, 2, "least_loaded")[1])
    assert rr == pytest.approx(5.75) and ll == pytest.approx(3.75)


def test_against_brute_force():
    rng = random.Random(1)
    for _ in range(200):
        n = rng.randint(0, 30)
        arrivals = sorted(rng.randint(0, 20) for _ in range(n))
        requests = [(a, rng.randint(0, 9)) for a in arrivals]
        servers = rng.randint(1, 5)
        for policy in ("round_robin", "least_loaded"):
            assert solve(requests, servers, policy) == brute(requests, servers, policy)


def test_mean_latency():
    requests = [(0, 10), (0, 1)]
    assert mean_latency(requests, [10, 1]) == 5.5
    assert mean_latency([(1.0, 1.0)], [3.0]) == pytest.approx(2.0)


def test_a_server_never_runs_two_requests_at_once():
    rng = random.Random(2)
    requests = [(a, rng.randint(1, 5)) for a in sorted(rng.randint(0, 50) for _ in range(100))]
    assignments, finishes = solve(requests, 4, "least_loaded")
    for s in range(4):
        spans = sorted((f - requests[i][1], f) for i, (srv, f) in enumerate(zip(assignments, finishes)) if srv == s)
        for (a0, b0), (a1, b1) in zip(spans, spans[1:]):
            assert b0 <= a1


def test_many_requests_with_many_servers_are_fast():
    rng = random.Random(3)
    requests = [(i * 0.001, rng.random()) for i in range(100000)]
    start = time.perf_counter()
    solve(requests, 1000, "least_loaded")
    assert time.perf_counter() - start < 5
